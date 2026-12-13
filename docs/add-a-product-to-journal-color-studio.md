# How to add a product to Journal Color Studio (with full recoloring)

Paste this whole guide into ChatGPT, then tell it which product to add and attach or describe the files. It is written
for the Journal Color Studio app in the `journal-color-studio` repository (the files `index.html` and `color-core.js` at
the top of the repository). The Meetings with God Planner 2027 was added exactly this way (December 2026); search
`index.html` for `PLANNER` to see the finished example.

---

## What you are building

Journal Color Studio lets a customer pick a journal, pick a color palette, and export print-ready PDFs. "Full
recoloring" means **everything colored on every page changes with the palette**: covers, watercolor or marble artwork,
header bands, rules, calendar grids, checkboxes and any gold. Black text, gray writing lines and the white paper stay
as they are.

There are two ways a product can be added:

1. **From a finished PDF (fastest, used for the planner).** The product is designed and exported once (for example from
   Product Studio). The studio reads each page from the PDF and recolors the whole page with the color engine.
2. **Drawn page by page in code (used for the older journals).** Each page type is a drawing function in `TEMPLATES`.
   Only do this when customers must be able to change the page wording or layout inside the studio.

Use way 1 unless Sydni asks for editable pages.

---

## Step 1. Prepare the PDF (keep it private)

- Export the finished product as one PDF at its final print size **with 1/8 in bleed** on every side
  (8.5 × 11 in pages are 630 × 810 pt with bleed).
- Page 1 is the front cover, the last real page is the back cover. Leave out any blank page at the end (you can keep it
  in the file and simply not use it).
- Check every page in a PDF viewer first: spelling, dates, page order.
- Save it at `journals/<short-name>.pdf` (for example `journals/mwg-planner-2027.pdf`) and add that path to `.gitignore`, so it is never committed.

**Privacy check (ask Sydni before pushing):** the repository is public. Anything committed there, including the PDF, can
be downloaded by anyone, and it stays in the history even if it is deleted later. Confirm with Sydni that she is fine
with the product being public before you push.

## Step 2. Decide: a new journal, or an edition of an existing one

- If the product shares its covers, colors and artwork with an existing journal (as the planner shares Meetings with
  God's watercolor covers), make it an **edition**: one more option in the "Which journal" menu with a value like
  `mwg:planner2027`. Everything else (palettes, covers, saved look) is shared automatically.
- If it is a brand-new design, add a new journal key everywhere the existing keys appear (search `index.html` for
  `'mwg'` and `mwg:` to find every table: palettes, covers, backs, title boxes, art roles, fonts, the valid-journal list).

## Step 3. Add the menu option

In `index.html`, inside `<select id="journal">`, add:

```html
<option value="mwg:planner2027">Meetings with God Planner 2027</option>
```

For an edition, the `journal` change handler splits the value at the colon: the part before is the journal, the part
after is `state.edition`. Add `edition: 'journal'` to `DEFAULTS`, and in the state check, reset `state.edition` to
`'journal'` unless it is a known edition of the current journal.

## Step 4. Register the pages

Create one object for the product (copy the `PLANNER` block in `index.html`):

- `url`: the PDF path from step 1.
- `bleedPt`: 9 (1/8 in). The studio draws only the trim area and adds its own bleed.
- `labels`: one short name per inside page, in order (page 2 to the last inside page). Get them from each page's title,
  and name right-hand pages of a spread "(right page)".
- `inside`: the page types, `mwgp:2` … `mwgp:73` (use your own prefix). The front cover uses the type `cover` and the
  back cover uses `back`, so the existing cover drawing and recoloring are reused.

Then:

- In `pageList(s)` and `pageTypes(s)`, return the product's list when it is selected (cover, inside pages, back).
- Add each label to `PAGE_LABELS` so the pager and the page strip show real names.
- In `coverSpec`, use the product's own inside page count for the spine.
- Disable the "Interior pages" number (`#pageCount`) for a fixed-length product.

## Step 5. Draw and recolor each page

In `renderDesign`, before the normal template lookup, send the product's page types to a drawing function
(`drawPlannerPage` in the example). That function:

1. Loads the PDF with pdf.js (`vendor/pdf.min.js`, worker `vendor/pdf.worker.min.js`). Add
   `<script src="vendor/pdf.min.js"></script>` to the page head.
2. Renders the page's **trim area** (shift by the bleed) into a canvas at the needed width, caches it, and keeps a pixel
   budget so memory stays small. While a page loads, it draws "Loading page…" and redraws when ready.
3. Recolors the whole page with `toneTransfer` from `color-core.js`, using a preset that splits pixels into components:

```js
const MWGP_INK = { id: 'mwgpInk', comps: ['keep', 'deep', 'warm'], weights: (L, a, b, C, H) => {
  const col = ramp01(C, 4, 10), warm = col * hueBand(H, 50, 105, 10);
  return [1 - col, col - warm, warm];      // neutral stays, colored → deep, gold/orange → warm
} };
toneTransfer(pageCanvas, W, H, MWGP_INK, { deep: palette.vein, warm: palette.trim }, false, { noCache: true, lut: true });
```

- `keep` = black text, gray lines and white paper: unchanged.
- `deep` = the product's main color (bands, rules, grids, checkboxes) → the palette's deep color (`vein`).
- `warm` = gold or orange accents → the palette's gold (`trim`).
- Each pixel keeps its own shading and soft edges, so lines stay crisp and tints stay tints.

If the product's main color is not red/burgundy, the same preset still works: it separates by colorfulness, not by hue.
Add another component only if a page has two different accent colors that must follow two different palette roles.

**Artwork (covers, watercolor, marble):** reuse an existing journal's cover and back cover when the artwork is the same.
New artwork goes in `journals/` and is recolored with a watercolor preset (see `MWG_WASH`: `deep`, `warm`, `blush`
components mapped to the palette's `vein`, `accent` and `highlight`). Never leave artwork un-recolored: every colored
pixel must belong to a component that maps to a palette color.

## Step 6. Make exports wait for pages and pictures

PDF and PNG exports draw pages one after another. Before each page:

```js
await preparePage(type, pxWidth());          // loads the PDF page at print size
renderPage(c, pxWidth(), ps, type, side);
if (loading.size) { await Promise.allSettled([...loading.values()]); renderPage(c, pxWidth(), ps, type, side); }
```

`loading` holds pictures still on their way, so a cover never comes out without its artwork.

## Step 7. Test before anything goes live

Serve the folder (`python3 -m http.server 8765`) and open `http://127.0.0.1:8765/index.html?debug`. Then:

1. Choose the product in "Which journal". The page count shows the fixed number of pages and the strip shows every
   page with its name.
2. Step through several pages: calendar, weekly, daily, notes, covers. Nothing says "Loading page…" for long.
3. Pick at least three very different palettes (for example Navy + Gold, Plum + Rose, Sage + Terracotta). On each:
   the front and back cover artwork changes completely, the header band, rules and grids change, text stays black and
   the paper stays white.
4. Export the whole journal PDF in one palette. Open it: the page count is right, the page size is the print size with
   bleed, the covers have their artwork, and there is no blank page at the end.
5. Check the other journals still open and export normally.
6. Push to a branch (never straight to `main`), share the preview link with Sydni, and go live only after she approves.

## Step 8. Write it down

Add a short entry at the top of `HANDOFF.md`: what was added, the PDF file, the page types, the recolor preset and the
tests you ran.
