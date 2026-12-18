"""Render only owner-installed snapshots and the two bundled applications."""

import json
import os
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit

import fitz
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = "https://studio.invalid/"
BRIDGE = """
window.agentPalette = async ({palette,arrangement}) => {
  if(palette){
    const pl = palettesFor(state.journal).find(p=>p.name===palette);
    if(!pl || arrangement>paletteVariations(pl,designType(state)).length)
      throw Error('Unknown palette or arrangement');
    state.paletteVar=null;
    for(let i=0;i<arrangement;i++) applyPaletteClick(pl);
  }
  state.quality='print';
  await Promise.all([state.coverFont,state.headingFont,state.bodyFont].map(ensureFont));
  await document.fonts.ready;
  await Promise.all([...loading.values()]);
  return pageList(state);
};
"""


async def render(snapshot, spec, output, stage):
    files = snapshot.pop("_agentFiles", [])
    product = "productType" in snapshot
    base = ROOT / "product-studio/dist" if product else ROOT
    missing = set()

    async def route(r):
        url = r.request.url
        u = urlsplit(url)
        if u.scheme == "https" and u.netloc in (
            "fonts.googleapis.com",
            "fonts.gstatic.com",
        ):
            try:
                import httpx

                async with httpx.AsyncClient(timeout=20) as client:
                    response = await client.get(
                        url, headers={"User-Agent": r.request.headers["user-agent"]}
                    )
                    if response.status_code == 200:
                        return await r.fulfill(
                            body=response.content,
                            content_type=response.headers["content-type"],
                            headers={"access-control-allow-origin": "*"},
                        )
            except httpx.HTTPError:
                missing.add("font")
            missing.add("font")
            return await r.abort()
        if url == ORIGIN + "seed.html":
            return await r.fulfill(body="<html></html>", content_type="text/html")
        path = (base / (unquote(u.path).lstrip("/") or "index.html")).resolve()
        if (
            not url.startswith(ORIGIN)
            or not path.is_relative_to(base)
            or not path.is_file()
            or path.suffix.lower()
            not in {
                ".png",
                ".jpg",
                ".jpeg",
                ".webp",
                ".svg",
                ".woff2",
                ".ttf",
                ".css",
                ".js",
                ".html",
                ".json",
                ".pdf",
                ".ico",
                ".woff",
                ".otf",
            }
            or any(p.startswith(".") for p in path.relative_to(base).parts)
        ):
            if r.request.resource_type in ("image", "font"):
                missing.add("asset")
            return await r.abort()
        if not product and path == ROOT / "index.html":
            return await r.fulfill(
                content_type="text/html; charset=utf-8",
                body=path.read_text().replace(
                    "  function applyPaletteClick(pl)",
                    BRIDGE + "  function applyPaletteClick(pl)",
                ),
            )
        await r.fulfill(path=path)

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"),
            args=["--no-proxy-server"],
        )
        try:
            page = await browser.new_page(service_workers="block")
            await page.route("**/*", route)
            if files:
                await page.goto(ORIGIN + "seed.html")
                await page.evaluate(
                    """async ([product,files])=>{
                  const db=await new Promise((ok,bad)=>{
                    const req=indexedDB.open(product?'dove-product-studio-artwork':'dove-studio-uploads',1);
                    req.onupgradeneeded=()=>req.result.createObjectStore('files',product?{}:{keyPath:'id'});
                    req.onsuccess=()=>ok(req.result);
                    req.onerror=bad;
                  });
                  for(const {id,name,data} of files){
                    if(!data.startsWith('data:image/')) throw Error('Invalid image');
                    const blob=await (await fetch(data)).blob();
                    await createImageBitmap(blob);
                    await new Promise((ok,bad)=>{
                      const tx=db.transaction('files','readwrite'),store=tx.objectStore('files');
                      if(product) store.put(blob,id); else store.put({id,name,blob});
                      tx.oncomplete=ok;
                      tx.onabort=bad;
                    });
                  }
                  db.close();
                }""",
                    [product, files],
                )
            await page.add_init_script(
                f"""const project = {json.dumps(snapshot)};
            if(project.productType){{
              const k='dove-product-studio:v1:';
              localStorage.setItem(k+'project:'+project.id,JSON.stringify(project));
              localStorage.setItem(k+'index',JSON.stringify([{{...project,sizePresetId:project.dimensions.sizePresetId,variantCount:0}}]));
            }}else localStorage.setItem('dove-marble-studio',JSON.stringify(project));"""
            )
            await page.goto(ORIGIN, wait_until="domcontentloaded")
            stage("preparing")
            if product:
                await (
                    page.locator(".card")
                    .first.get_by_role("button", name="Open", exact=True)
                    .click()
                )
                await page.locator('.editor-tab[data-tab="export"]').click()
                await page.get_by_role("button", name="Print / Save PDF…").first.click()
                count = int(
                    re.search(
                        r"(\d+) page\(s\)",
                        await page.get_by_test_id("export-output").inner_text(),
                    )[1]
                )
                await page.evaluate("() => window.print=()=>{window.agentReady=true}")
                await (
                    page.get_by_role("dialog", name="Export")
                    .get_by_role("button", name="Print / Save PDF", exact=True)
                    .click()
                )
                await page.wait_for_function("window.agentReady===true", timeout=120000)
                stage("printing")
                await page.pdf(
                    path=output, prefer_css_page_size=True, print_background=True
                )
            else:
                await page.wait_for_selector("#loading.hidden", state="attached")
                await page.select_option("#journal", spec["journal"])
                pages = await page.evaluate("s=>window.agentPalette(s)", spec)
                covers = sum(t in ("cover", "back") for t in pages)
                part = spec["part"]
                count = {
                    "whole": len(pages),
                    "cover": covers,
                    "interior": len(pages) - covers,
                }[part]
                if not count:
                    raise ValueError("Empty selection")
                stage("printing")
                button = {
                    "whole": "exportBookPdf",
                    "cover": "exportCoverPdf",
                    "interior": "exportPdf",
                }[part]
                async with page.expect_download(timeout=120000) as dl:
                    await page.evaluate("b=>document.getElementById(b).click()", button)
                await (await dl.value).save_as(output)
            if missing:
                raise ValueError("Missing assets or fonts")
        finally:
            await browser.close()
    stage("validating")
    with fitz.open(output) as doc:
        if not doc.is_pdf or len(doc) != count or not count:
            raise ValueError("Page count mismatch")
        for p in doc:
            if not product and not p.get_images():
                raise ValueError("Missing page image")
            for font in p.get_fonts() if product else []:
                if not (
                    doc.xref_get_key(font[0], "CharProcs")[0] in ("dict", "xref")
                    if font[2] == "Type3"
                    else doc.extract_font(font[0])[3]
                ):
                    raise ValueError("Unembedded font")
        return {
            "pages": count,
            "widthPt": doc[0].rect.width,
            "heightPt": doc[0].rect.height,
        }
