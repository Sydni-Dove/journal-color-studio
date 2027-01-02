# HANDOFF — Journal Color Studio + Product Studio

Read this first when picking up the work (any assistant or developer). Keep it current: update it in the same
commit as any change to state, branches, rules or open decisions.

_Last updated: 2026-12-18 — Meetings with God planner fixes from Sydni's iPhone (palette after a background change, deeper watercolor recolor, phone bar in every direction) on `claude/mwg-planner-color-studio` (preview). 2026-12-13 — Meetings with God Planner 2027 in Journal Color Studio on `claude/mwg-planner-color-studio` (preview). 2026-12-12 — Even header band + Notes title + typed numbers live with Sydni's approval (Dec 12). 2026-12-11 — Editor simplified into three tabs (Pages, Design, Export), merged to `main` and live with Sydni's approval (Dec 12). 2026-12-11 — BSB translation + NIV permission denied, live with Sydni's approval (Dec 11). 2026-12-08 — Day label look + typed underscores fit, live with Sydni's approval (Dec 8). Date and day write-in line settings live with Sydni's approval (Dec 8). Cover font fix live (720b3e6); font menus in order and the Nov 30 playful bubble lettering + spacing fixes live with Sydni's approval (Dec 8). 2026-12-04 — The Feeler Journal (plum colors, pack kept out of the repo) on `claude/feeler-journal-plum`. 2026-11-27 — My Prompts merged to `main` and live with Sydni's approval (Nov 30). 2026-11-25 — Quick book from an idea merged to `main` and live with Sydni's approval (Nov 25).  Bubble Lettering and Fit Art to Page merged to `main` and live with Sydni's approval (Nov 25).  Devotional Spread merged to `main` (fea7fe4) and live, with Sydni's approval (Nov 25). 2026-11-17 — Online saving for Cover Studio and Coloring Book on `claude/online-cover-studio` (new Supabase table + bucket created, with approval; app code not merged). Toolbar feedback on `claude/toolbar-feedback-six` (not merged). Earlier: Coloring Book on `claude/coloring-book-studio`; Phase 8 merged to `main` (89f054b) and live._



## Simplification stage 3 (first pass): editor in five tabs, one palette, interior together (2027-01-02, branch `claude/ux-simplify`; preview only, NOT merged or live)
- Sydni: "The color palette should affect the entire product" (one palette, no cover palette) and "interior stuff should all be together".
- Tabs (`Areas.tsx`): Pages (Page list, This page, Writing space, What's on this page, Size and printing) · Content (Your content) · Design (Colors and looks, **Interior** = fonts + background + decorations + Lettering and art links, **Cover**) · Assets (Your artwork) · Check (Check and print, Advanced). Old tab "export" is now "check"; a remembered old view falls back to Pages.
- A cover design picked from the library now starts in the product palette (`surfaceColors: "palette"`); "Its own colors" stays one tap away. Saved covers keep their stored choice. The cheetah print keeps "As designed" as its default (her Dec 30 choice), with "tinted" available.
- Top bar: Preview button (page alone, panel hidden) beside Export. Editor gets `onLettering` / `onFitArt` from App.
- Not yet: three-column layout (selected page settings on the right), stage 4 (Check with Fix buttons, Export cards), stage 5 (safety).
- Tests: unit 1,968 pass; browser all pass except the known 6 cover-divider font downloads.

## Simplification stages 1–2: new Home, New product screen, AI and prompts, Create in 4 steps (2027-01-02, branch `claude/ux-simplify`; preview only, NOT merged or live)
Follows the approved map `product-studio/docs/ux-simplification-map.md` (branch `claude/ux-simplify-map`).
- Home (`ProjectList`): Continue working (products, coloring books and cover sets), one **New product** button, one **AI and prompts** button, **My products** with search, type filter, sort, Show archived, and a "…" menu (Duplicate, Duplicate as a new look, Archive/Unarchive, Delete with a confirm) for every kind, coloring books and cover sets included. **Recent exports** (this device). Account menu holds online saving and "About this version". Removed from Home: Quick start, welcome-when-projects, teasers (Children's Storybook, Workbook "Coming next"), "Prototype 3", version stamp.
- Archive and recent exports are kept in their own localStorage keys (`dove-product-studio:v1:archived`, `:recent-exports`); no saved project, book or cover set changes shape. `ExportDialog` logs each print or PDF.
- `CreateStart` = step 1 "What are you making?" (finished products, more product types, Lettering and art). `AiPromptsHub` = Make pages from my document / Cover and illustration prompts / My saved prompts. Cover Studio takes `openCollectionId` to open a set from Home.
- `NewProductWizard`: 1 What are you making · 2 Template (Recommended tag; year, week start, pages, sheets under "Options for this template", collapsed) · 3 Size and printer (orientation, binding, printer under "Details", collapsed) · 4 Name (first-page preview, recommended look). Look step removed: palette, heading font and spacing are the same defaults as before. Full planners & books below; Starter templates collapsed.
- Tests: browser tests now go through New product / AI and prompts. Unit 1,968 pass; browser 213 of 221, the 8 failures being the known 6 cover-divider font downloads plus 2 fixed and re-run (40 of 40).
- Next: stage 3 editor shell, 4 Check and Export cards, 5 safety (version history, restore points, bulk scope, view-only, deep links).

## Cheetah print in the palette: inside-page design + cover circles (2026-12-30, branch claude/palette-recolors-pages; preview only, NOT merged or live)

Sydni: "Recolor the print" / "and add insides".
- Inside pages: new background design **Animal print → Cheetah** (`dove-pattern-cheetah`, a `pattern` asset with `tones: 3`). `assets/pattern-cheetah.jpg` (1856 × 2560, seamless) is built from her leopard print by `product-studio/tools/build_cheetah_pattern.py` (seeded; rebuilds byte-identical): her own spots, lifted from inside the print's circle, turned/flipped and scattered on a wrapping sheet. Grey 0 = ground, ~128 = rims, 255 = spots. `paintTonePixels` paints ground (colorA, default patternGround) → rim (palette title color via `cheetahRim`, which falls back to a spot/ground mix when the title color equals the spot color) → spot (colorB, default patternInk). Works as header band, full background, etc. like the stripes. Provenance + SHA-1s in SNAPSHOT.md.
- Cover/divider cheetah circles (and cheetah tab): new `cover.cheetahColors?: "palette"`, switch "Cheetah print colors: As designed / My palette" in the Cheetah Luxe cover controls. Default As designed = byte-for-byte the old drawing (no flag on old projects). My palette draws her ORIGINAL circle art through two luminance masks (rim-or-darker, spot) over ground/rim/spot fills from `cheetahTones(colors)` (StructureLayer now receives `colors`).
- Tests: tests/cheetah-palette.test.tsx; design-library.browser.ts group list now includes "Animal print".

## Choosing the Neutral Cheetah Luxe cover brings its palette to the whole book (2026-12-30, branch claude/palette-recolors-pages; preview only, NOT merged or live)

Sydni: "there's a pallet for cheetah delux cover so it should follow it every where". Before, picking the Cheetah Luxe cover design changed that page only; its palette reached the inside pages only if "Use matching palette & script title" was pressed.
- Picking the Cheetah Luxe card in Cover design now applies the Cheetah Luxe palette (with `decor: "follow"`) and its script title to the whole book, in ONE edit with the cover change (two separate `update` calls from the same snapshot overwrote each other; see `withLuxe` / `pickLuxe` in BookPanels.tsx).
- Inside-page banners, watercolor/marble/stripes and titles then follow its arrangements: burgundy #5b0610, terracotta #c5674a, slate #718496. Grid lines stay the palette's near-black #121212 (its own border color, by design). White paper is kept if chosen.
- Only when switching TO Cheetah Luxe from another cover design; reopening a book or re-clicking the selected card changes nothing. Existing projects are untouched.
- The cheetah PRINT itself (Sydni's artwork in the cover circles) still keeps its own colors and appears only on covers/dividers: open question to Sydni.
- Test: tests/browser/cover-divider.browser.ts "choosing the Neutral Cheetah Luxe cover brings its palette to the whole book". The 8.5x11…filofax parity tests in that file fail here on the known font-download issue (same without this change).

## Palette now recolors the inside pages: banners, watercolor, boxes and grids (2026-12-30, branch `claude/palette-recolors-pages`; preview only, NOT merged or live)

Sydni: picking a palette changed only fonts and covers, and a watercolor design should follow the chosen palette too. Cause: banners, watercolor, marble, stripes and boxes and grids use the palette's decoration color (`decorBase`, `patternInk`, `border`). In the Dove palettes that color is burgundy, and the color arrangements never moved it, so it stayed burgundy.
- New `colors.decor: "follow"` (ColorLook): when a palette's decoration color is its title color (Dove palettes, Sage, Purple, Blue), those colors move with the arrangement's title color. A palette with its own decoration color (Journal Color Studio palettes) keeps it. Hand-set colors still win.
- It is set when a palette, arrangement or paper is picked (`pickPalette`/`pickArrangement`/`pickPaper`, saved looks too) and on new products. Projects saved before it have no flag and render exactly as before. Checked: her saved Jan 2027 planner's page 10 is pixel-identical to the Etsy PDF.
- Each palette's first arrangement (as designed) looks the same as before. Signature, Blush and Warmth start burgundy; their other arrangements now give charcoal, coral or gold banners, matching the titles.
- Tests: 1,951 unit tests pass (new `tests/palette-decor-follow.test.ts`). Browser suite 36 of 37 files pass. `cover-divider.browser.ts` fails on "fonts Lato / The Nautigal did not load", the same failure without this change (network fonts in this environment).

## All page titles one size + no trailing blank page, rebuilt on current main (2026-12-29, branch `claude/planner-title-fix-iphone-export`; preview only, NOT merged or live)

Sydni asked for a fresh preview: the Dec 12 fix from `claude/title-sizes-backcover` (306ffd4) on current `main` (9f3c63e), so it also has main's iPhone export fixes (export never stays on "Preparing", Download PDF without the print window). One cherry-pick, no conflicts, no other changes; the old branch's HANDOFF commit was not copied (this note replaces it).
- Checks: 1,945 unit tests and the build pass; all 37 browser test files pass (two need `CHROMIUM_PATH` set off a Mac: ai-document, cover-studio), including `whole-book-pdf` and `print-now`.
- Her saved planner was only read, never changed. A private, signed-out copy (online saving blocked) with "All page titles" at 22 pt exported on the Vercel preview: 74 pages, 630 × 810 pt (8.5 × 11 with bleed), end cover last, nothing after it, covers at full resolution, same layout as her Dec 12 export. To get the same in the app she sets Design → Colors and fonts → Typography → All page titles (22 pt matches her notes and month titles).

## Journal Color Studio: one palette library for every journal (2026-12-18, preview only)

- SHARED_TO and sharedPalettes are gone. `builtinPalettes()` is every built-in palette, each name once: the Dream Journal's, every journal's own (JOURNAL_PALETTES) and the color families. A palette added to any of those lists joins every journal automatically.
- `palettesFor(j)` = the journal's own palettes first (Dream: PALETTES; others: the marble background's palette and then JOURNAL_PALETTES[j]), then every other built-in palette, then **every** saved custom palette, whichever journal it was saved in.
- The panel groups them as follows: Recommended; More for this journal (its own); From the other journals; Color families; Your palettes.
- Verified in a real browser for Dream, Prayer, Prayer Warrior, Warring Woman, Meetings with God, the MWG Planner 2027 and Jesus Girl:
  - each lists 66 built-in palettes plus the custom one, with no duplicates;
  - a custom palette saved in Dream appears in all of them;
  - a palette from a different journal recolors each cover, keeping artwork and gold, and repeat clicks step through arrangements (x/4);
  - cover PDFs (2 pages) and 102-page interior PDFs export at 8.75×11.25 in.
- Not yet verified: the planner's interior PDF, because its source PDF waits for the repo to be private. Arrangements were checked on the palettes tried, not on all 66 in every journal.

## Planner fixes from Sydni's iPhone (2026-12-18, branch `claude/mwg-planner-color-studio`; preview only, awaiting Sydni's approval)

Sydni (Dec 18): "1. When I changed the cover, then changed the palette the colors didn't change . 2. I still don't like the color grading for this cover. The coloring is not deep or vibrant. It's reflective. Also app needs to be congruent with the iPhone Duo which I just bought. The sticky bar isn't sticking when I change to a particular direction".

- **Palette after a background change.** The abstract watercolor ("Burgundy, blush + gold") and the violet + peach cloud keep their own colors until a palette tells them to recolor. That rule (`artFollowsPalette` / `artFollowsColor`) only ran for the Dream Journal, so in Meetings with God (and the other prayer journals) Navy + Gold left the burgundy art as it was. It now runs for every journal; only the background's own recommended palette brings its original colors back.
- **Deeper, more vibrant recolor.** Navy + Gold puts very pale blues (#DDE4EE, #C9D6E8) in the roles where the painting has deep burgundy and blush, so the recolor came out washed out. `deepTarget()` now keeps the painting's own depth: each layer takes the new palette's hue at the original's darkness (never lighter than the painted color, +8 L room for golds) and at least 90% of its richness, borrowing hue and chroma from the palette's own deep color of the same family (Navy + Gold's navy), so it reads as that palette and not as a bright, different blue. Neutral picks stay neutral. "Background artwork colors" gains **Recolor to palette, soft (exact palette colors)**, the previous look. This also applies to the Dream Journal's abstract and cloud backgrounds when a non-recommended palette is chosen (saved looks re-render deeper; "soft" restores the old rendering).
- **Phone bar in every direction (foldable iPhone).** The fixed header and bottom rail only existed under 700 px wide, so turning the phone sideways (or opening a foldable's inner screen) dropped into the desktop page, where the header scrolled away and the rail disappeared. The phone layout now also applies to touch screens up to 920 px wide, and to touch screens up to 1180 × 600 held sideways (CSS and the script's `PHONE_MQ` share one rule). Sideways, the settings open as a panel on the right beside the page, the bar is shorter, and the notch's safe areas are respected (`viewport-fit=cover`). Desktop browsers are unchanged.
- **Round 2, same day.** Sydni: "As a whole the colors just fall short" (cloud cover in Plum, Navy + Gold, Terracotta Sage, Berry Pink) and "Also in export it can sometimes lag on “preparing”".
  - **Cover clouds deep in every palette:** `toneTransfer` (color-core.js) has a new `opts.deep` (`deepenLab`): each component keeps the painting's own measured darkness (never lighter, +8 L) and at least 95% of its richness, hue and richness borrowed from the palette's own color of the same family, plus `vibrance` (1.25 for the planner/journal clouds and back art: richer, pale washes a little deeper). Used for `mwg-cover-1…9` and `mwg-back-art`.
  - **No frame photo:** `mwg-cover-base` (a photo of a framed print: beige frame edge, shadow, glossy sheen; the grey strips and the "reflective" look) is no longer drawn; the cover is on clean paper. The edge clouds were 4–9 px inside the page (the frame hid it) and now run past the trim, so the mirrored bleed has no white line.
  - **Export speed:** the exact recolor is now computed once per distinct color (identical pixels, verified 0 difference): the back painting 6.5 s → under 1 s, each cloud about 3× faster. Front cover PNG 5.1 s → 2.0 s, cover PDF 3.8 s → 1.2 s (headless desktop). Every export now lets the screen show "Preparing…" before drawing, and the PDF builder yields after each page. The 64³ LUT path was tested and rejected for this art (up to 59 levels off on the back painting).
  - **Found, not changed:** the planner's inside pages come from `journals/mwg-planner-2027.pdf`, which is git-ignored (private; the repo is public), so the Vercel preview returns 404 for it: on the preview the inside pages are blank and the interior / whole-planner PDF stops with "Export stopped". Needs Sydni's decision on where that file may live.
- **Round 3.** Sydni: "Just make sure you fix the diff options of those same pallets. Also make sure all the pallets are there that are available for the other journals".
  - **Arrangements:** the "Secondary wash" / "Deep wash" arrangements put gold in the vein role, which colors the darkest clouds, and gold that deep turned brown. `mwgDeep()` now gives those clouds the arrangement's first non-gold color (vein, stone, plate, title, highlight); gold stays in the gold clouds. Checked every arrangement of Plum + Rose, Navy + Gold, Terracotta Sage and Berry Pink (Terracotta's deep arrangements are rust, which is terracotta at that depth).
  - **All palettes:** Meetings with God (journal and planner) now lists all 66 palettes (its own 15 first, then the Dream Journal's and the other prayer journals', each name once) via `SHARED_TO` / `sharedPalettes()` in `palettesFor`. The other journals are unchanged.
  - **Planner PDF:** a copy was found in Sydni's Google Drive ("Meetings with God Planner Print Shop 8.5.pdf", 74 pages, 630 × 810 pt) and placed at `journals/mwg-planner-2027.pdf` locally only (still git-ignored). Sydni asked for the repository to be made private; this session's GitHub access cannot change repository settings, so she flips it herself. The PDF is committed only once the repository is confirmed private.
- **Checked (Playwright, local):** Navy + Gold after the abstract and cloud backgrounds now recolors them (before: no change); screenshots show deep navy + rich gold. Header and rail stay fixed at 402×874, 874×402, 956×440, 720×830 and 830×720 (touch), including a live rotate from portrait to sideways and back; the page strip moves with the layout; a mouse-driven 874×402 window keeps the desktop layout; no page errors.

## Meetings with God Planner 2027 in Journal Color Studio (2026-12-13, branch `claude/mwg-planner-color-studio`; preview only, awaiting Sydni's approval)

Sydni (Dec 12): add the burgundy Meetings with God planner to Journal Color Studio so customers can switch its colors, with the graphics recoloring fully, and write a guide ChatGPT can follow to do the same. She chose the original Journal Color Studio (root `index.html`), next to the existing Meetings with God journal.
- **Private PDF, not in the repository:** `journals/mwg-planner-2027.pdf` is gitignored (Sydni, Dec 13: the repository is public; she keeps the PDF on her Mac). Put her Product Studio export there under that exact name; without it the planner pages show "Loading page…".
- **"Meetings with God Planner 2027"** in "Which journal" (value `mwg:planner2027`): an edition of Meetings with God (`state.edition = 'planner2027'`, `isPlanner`), so it shares its palettes, its watercolor front and back covers (drawn and recolored as for the journal), the cover wording and the saved look. 74 pages: front cover, 72 inside pages from `journals/mwg-planner-2027.pdf` (her Dec 12 Product Studio export, 630 × 810 pt; its blank page 75 is never used), back cover. "Interior pages" is locked for it; the spine uses 72.
- **Inside pages** (`PLANNER`, `drawPlannerPage`): pdf.js renders each page's trim area (bleed cut off; the studio adds its own), cached under a 60-megapixel budget, then `toneTransfer` with `MWGP_INK` recolors the whole page: colored pixels (band, rules, grids, checkboxes) → palette `vein`, gold/orange → `trim`; text, gray lines and paper unchanged. Page names come from each page's title (`PLANNER.labels`).
- **Exports wait** for each planner page (`preparePage`) and for any picture still loading (`loading`), then redraw the page: before this, an export started right after opening could leave a cover without its artwork (any journal).
- **Guide for ChatGPT:** `docs/add-a-product-to-journal-color-studio.md`.
- **Checked:** the planner opens with 74 named pages; Plum + Rose and Navy + Gold recolor the front and back watercolor, the gold rule, the band, rules and calendar grids; a whole-journal PDF export gives 74 pages at 630 × 810 pt with both covers' artwork; Dream, Meetings with God, Jesus Girl and Prayer still open with no errors.
- **Note:** her Dec 12 export still has the uneven title sizes (fixed later in Product Studio on `claude/title-sizes-backcover`); swap in a new export when she has one.
## 2026-12-18 · Mobile export recovery · Preview only

On `codex/agent-export-preview`, use the latest successful Product Studio deployment for this branch. The original fixed preview URL below predates this change. A new hostname has separate local storage. Preserve existing project files before switching.

- If Print opens nothing and afterprint never fires, Download PDF now stays available once Print now appears. Switching to PDF reuses the prepared pages and repeats readiness checks. A blocked export shows its reason beside the controls. Retry loading fonts reloads the stylesheet without closing the editor.
- The mobile Chromium regression blocked the font stylesheet, restored it, tapped retry, simulated an ignored print call, and downloaded a PDF. A separate mobile Chromium run verified 92 pages at 630 × 810 points after ignored print. Real iPhone Safari and embedded browser behavior remain unverified. The user's exact cause is unknown. Do not bypass font or artwork validation.

## 2026-12-18 · Claude and Codex handoff · Preview only

Continue from [codex/agent-export-preview](https://github.com/Sydni-Dove/journal-color-studio/tree/codex/agent-export-preview), implementation `dae49a5`. This combines Claude’s Product Studio print work and Color Studio shared palettes. Earlier Claude branches do not contain the agent API. Preserve both sets of changes. Keep this section current with each change. Production and paid services still require Sydni’s approval.

- [Product Studio preview](https://dove-product-studio-9fuhz5gju-sydni-doves-projects.vercel.app) and [Color Studio preview](https://journal-color-studio-75xt00p6n-sydni-doves-projects.vercel.app) both built successfully. Vercel hosts the interfaces only.
- **Local API tested. Remote agent access pending.** See [setup and test instructions](product-studio/agent/README.md) and [OpenAPI](product-studio/agent/openapi.json). The single-owner Python worker uses SQLite and private disk storage. No Supabase migrations, hosted worker, live agent connections or Drive integration were deployed.
- Browser storage is specific to each origin and device. Use **Save private project file** where the design is available and import the snapshot on the worker. Later edits require another snapshot. Never commit private project files, commercial PDFs, agent keys or download links.
- Local authenticated batch with fictional data passed. Chromium rendered a 92-page planner with embedded fonts and a two-page Berry Pink Prayer Journal cover using Color Studio’s raster engine. Both measured 8.75 × 11.25 inches with images on every page. Checksums, cross-agent denial, expiration and revocation passed. The 66-item batch limit is not a full 66-palette test.
- **Next:** verify isolated hosting and persistent private storage before exposing an endpoint. Follow the README security checklist. Test the actual agent connection, a private project transfer with uploaded art, iPhone saving and the full palette batch. The MWG planner interior still needs its private source. Keep original files outside public web roots.

_Previous production update: 2026-12-12 — Even header band + Notes title + typed numbers live with Sydni's approval (Dec 12). 2026-12-11 — Editor simplified into three tabs (Pages, Design, Export), merged to `main` and live with Sydni's approval (Dec 12). 2026-12-11 — BSB translation + NIV permission denied, live with Sydni's approval (Dec 11). 2026-12-08 — Day label look + typed underscores fit, live with Sydni's approval (Dec 8). Date and day write-in line settings live with Sydni's approval (Dec 8). Cover font fix live (720b3e6); font menus in order and the Nov 30 playful bubble lettering + spacing fixes live with Sydni's approval (Dec 8). 2026-12-04 — The Feeler Journal (plum colors, pack kept out of the repo) on `claude/feeler-journal-plum`. 2026-11-27 — My Prompts merged to `main` and live with Sydni's approval (Nov 30). 2026-11-25 — Quick book from an idea merged to `main` and live with Sydni's approval (Nov 25).  Bubble Lettering and Fit Art to Page merged to `main` and live with Sydni's approval (Nov 25).  Devotional Spread merged to `main` (fea7fe4) and live, with Sydni's approval (Nov 25). 2026-11-17 — Online saving for Cover Studio and Coloring Book on `claude/online-cover-studio` (new Supabase table + bucket created, with approval; app code not merged). Toolbar feedback on `claude/toolbar-feedback-six` (not merged). Earlier: Coloring Book on `claude/coloring-book-studio`; Phase 8 merged to `main` (89f054b) and live._



## Product Studio: Download PDF, time limits, real-PDF tests (2026-12-18, preview only)

- **Download PDF** (Export dialog, next to Print / Save PDF): makes the PDF in the page itself, with no print window, which works for iPhone and automated browsers such as Muse. Each printed sheet is drawn to a JPEG (150 dpi Standard or 300 dpi Print shop, capped at iPhone's 16 MP canvas), and a built-in writer (`src/engines/print/directPdf.ts`, no library) assembles them at the exact sheet size. Text is part of the picture. The download starts automatically; a **Save PDF** button remains for phones.
- **Why print can't serve bots:** in headless Chromium, real `window.print()` returns in about 2 ms, fires beforeprint/afterprint at once, and produces no file.
- **Time limits and one retry** (`src/engines/print/guard.ts`):
  - 45 s per artwork recolor, then a fresh retry, then a message naming the artwork;
  - 20 s for reading uploaded artwork;
  - 15 s for fonts;
  - 30 s for the pages to finish drawing (unfinished art stops the export instead of printing a hole);
  - 30 s per page drawn into the PDF.

  Every failure resets both buttons. Tests can shorten the limits with `window.__psExportLimits`.
- **Real tests** (`tests/browser/export-real-pdf.browser.ts`, fictional 92-page 2027 daily planner with full-page watercolor, nothing stubbed):
  - Download PDF: 92 pages at 8.75×11.25 in, one picture per page, artwork colored. 19.4 MB in 13.6 s.
  - Real print with Chromium's print engine: 92 pages, text found, 3 fonts embedded. 4.2 MB in 2.8 s.
  - Artwork that never arrives fails in under 20 s with a clear message, and the retry succeeds.
- **Open (needs Sydni's approval):** an authenticated export API for AI agents. This means a server running headless Chromium (vector PDF, embedded fonts) that reads the owner's online-saved product. It needs agent keys, an export-jobs table and a private PDF bucket with expiring links, which are database and storage changes.

## Product Studio export never stays on "Preparing…" (2026-12-18, branch `claude/product-studio-print-ready` from `main`; preview only, awaiting Sydni's approval)

Sydni (Dec 18): "Fix the preparing in the product studio." Meta's Muse AI also tried to export and stalled.

- **Cause:** after preparing the artwork, the export dialog opened the print window itself (`window.print()` after several async waits) and only cleared "Preparing…" on the browser's `afterprint` event. iPhone Safari can block a print window a tap didn't open directly and does not reliably send `afterprint`; an automated browser (Muse) has nobody to answer a print window. Either way the button stayed on "Preparing…".
- **Fix (`ExportDialog.tsx`):** once the print pages are laid out and their artwork decoded, the button becomes **Print now** (a direct tap opens the print window on any device) with a hint, including how to save a PDF on iPhone. `afterprint` still resets the dialog. While artwork is prepared the button counts it ("Preparing artwork 12 of 40…", `prepareRasters` gained an optional progress callback).
- **Checked:** `tests/browser/print-now.browser.ts` (iPhone-sized, print stubbed so it opens nothing and never reports back): Print now appears, a tap prints again, `afterprint` resets; only the expected labels ever show. Existing print tests (artwork workflow, editor tabs) and all 1,937 unit tests pass; typecheck clean.
## Editor in three tabs: Pages, Design, Export (2026-12-11, branch `claude/editor-simplify`; preview only, NOT merged or live)

Requested by Sydni (Dec 11): "I don't know where things are and it's not intuitive." Plus, the same day: the cover and its artwork must be edited in one place. Full before/after map of every control: `product-studio/docs/editor-inventory.md`. Nothing was removed and the saved project JSON is unchanged (no new fields).
- **Tabs replace the four-step wizard** (`components/editor/Areas.tsx`, `TABS`): **Pages** (Page list, Your content, Page layout, Writing space, Add to page, Size, binding and printer), **Design** (Colors and fonts, Cover and artwork), **Export** (Check and print, Advanced). Always visible, any order, no Next button; on a phone (≤900 px) they are a bar fixed along the bottom. The tab and area in view are remembered per project in this browser (`dove-product-studio:v1:editor-view:<id>`; the old `…:workflow:<id>` step memory is no longer read).
- **Cover and artwork together:** Design → Cover and artwork holds the cover design and wording (`CoverDesignPanel` in `BookPanels.tsx`, with a front/end cover picker and "Show the cover in the preview"), uploaded artwork, Background and Decorations. Page layout on a cover shows **Edit the cover** instead of the cover controls. Divider design stays in Page layout.
- **Scope labels** beside every section heading (`ScopeTag` / `Section scope` in `ui.tsx`): Whole product, All pages, All pages of each kind, Every table, This page (or "This page, all N copies"), Cover only, End cover only, This saved look, This list, Original design, Where you place it.
- **Saved looks fix** (`engines/document/lookColors.ts`): with a saved look showing, a banner at the top of Design says so. In Colors, a new palette applies to **This saved look** (default; replaces only that look's `overrides.colors`) or **Original design** (changes the base palette and switches the preview to the Original design). Arrangement, Paper and Reset follow the look shown; "Use its own colors" on a marble or watercolor does too. No look is deleted.
- **Save status** (`components/editor/saveStatus.ts`): "Saving…", "Saved online 2:41 pm", "Saved on this device 2:41 pm", "Saved on this device. Saving online…", "Not saved online: offline. Retrying when you're back online." and "Not saved online. Kept on this device." (a **Try again** button). App passes `cloudStatus` and `onRetrySave`.
- **Page check** renamed: "No problems on this page" / "N to fix on this page" / "N to check on this page", with a tooltip saying what is checked (`PAGE_CHECK_HELP` in `Editor.tsx`).
- Copy that named old places ("Artwork and style → Artwork", "in Style", "Page setup") now names the new ones.
- **Tests:** `tests/editor-simplify.test.ts` (tabs cover every area, look palette fix incl. the original bug, save wording, no JSON changes), `tests/browser/editor-tabs.browser.ts` (Mini Planner, Franklin Compact: open, palette with and without a saved look, cover + artwork in one area, Day label look "Same as Date", Export, iPhone 390 tab bar). `tests/browser/areas.ts` now opens tabs; this also fixes the ~50 browser tests that timed out since `054e27a` (the helper still expected the old step order). `npm run build` and all 1,933 unit tests pass. Browser suite: everything passes except the tests that click **Print / Save PDF** (cover-divider print parity ×7, daily-planner PDF ×2, header-repeat, artwork full cover, Gracious Kids) and one AI-document export; those fail the same way on `main` in this sandbox because the Google fonts can't load here, so printing stays disabled.
- **To review with Sydni on the preview:** (1) whether size/binding/printer belongs in Pages (current) or Export; (2) the default for a new palette while a look shows (now "This saved look"); (3) dividers still edited in Page layout, not with the cover; (4) phone bottom bar feel; (5) Design presets still change only the Original design (a note says so while a look shows).

## Even header band; Notes title rule matches; typed numbers apply (2026-12-12, branch `claude/mwg-band-notes`; live with Sydni's approval, Dec 12)

From Sydni's Meetings With God Planner (Print Shop 8.5 export, Dec 12): the burgundy header band was 48–51 pt deep on most pages but 60 pt on the calendars, 65 pt on Goals and 68–82 pt on the Notes pages, because a header band ran down to just above each page's own first text. Now `resolveDocument` measures one page of each layout and sets a derived `headerBandBottomIn` on the header-band layer (decorative or background; never saved), and `planDecoration` never draws the band deeper than that: every page's band matches the shallowest page's (the weekly and daily pages keep theirs). Single-layout products are unchanged; goldens unchanged. Tests: `tests/even-header-band.test.tsx`.
- Number boxes in the editor apply a typed number ~0.6 s after typing stops (only a complete, valid, in-range value; Enter, Tab and leaving the box commit as before). Sydni typed a Notes title size and it "isn't changing" because it only applied on leaving the box. Test: `tests/browser/notes-title-live.browser.ts`.
- The Page title panel's Font now says "notes and lined pages only" and points to Design → Colors and fonts → Heading font, which every page title in a product uses (Sydni: "the fonts dont change on all the other pages").
- Notes pages: the existing **Page title** panel (on a Notes page: Style "Page title", "Line under the title") gives them the same serif title at the same height as Mission and the other pages. The line under a writing-page title now uses the same colour as every other page's title rule (`border`, was `goldInk`).

## BSB translation; NIV permission denied (2026-12-11, branch `claude/bsb-translation`; live with Sydni's approval, Dec 11)

Sydni's decision, Dec 11, 2026: HarperCollins denied NIV permission and confirmed there are no blanket Scripture licenses, so NIV export stays blocked (denied, not pending). The BSB (Berean Standard Bible, public domain since April 30, 2023, commercial print allowed) is the modern translation. Verses must be exact BSB text, never invented or paraphrased; pictures stay clean (no Scripture baked in; Syd adds verses with Canva Bulk Create).
- **Text source:** the official `bereanbible.com/bsb.txt`, unchanged, at `product-studio/public/bible/bsb.txt` (sha256 `2ac3af1d…ca96`, 31,102 verses; checked by `tests/bsb.test.ts`). `engines/coloringBook/bsb.ts` loads it once (4 MB, only when needed) and looks up references (ranges, lists; "Psalms"→"Psalm", "Song of Songs"→"Song of Solomon"). No outside service.
- **Psalm titles:** the file puts a psalm's title inside verse 1; printed BSB Bibles show it as a heading. It is left out of verse 1 only when the verse starts with that psalm's exact title (`bsbPsalmTitles.json`, 116 titles from the BSB on bible.helloao.org, each checked against the file by tests).
- **Translations:** BSB added (public domain, before KJV/WEB). NIV is marked `denied`: any book printing NIV wording is blocked in What's Missing, and the permission tick no longer unlocks it. Book Setup shows "permission denied" with **Switch this book to BSB** (`switchTranslation` in `spreadImport.ts`): refills every verse and exact Read the Word quote from the BSB, clears every verse approval (proofread again), removes wording that can't be refilled, never touches pictures.
- **Letter-for-letter check:** in a BSB book, What's Missing compares every full verse with the official text (and every exact quote as the verse's own words, in order); a mismatch blocks export. The page editor shows "Matches the official BSB… letter for letter" or a warning. Export waits ("Checking every verse…") until the text has loaded.
- **Defaults:** new briefs and new Mommy & Me books start in the BSB; the Cover Studio translation list puts BSB first. KJV excerpts unchanged (KJV only).
- **Saved books (read-only check, Dec 11):** one saved coloring book is NIV with verse text (untitled, 1 page, Nov 18); one NIV coloring book is empty (Nov 17); two Cover Studio drafts are NIV with no pages. Gracious Ballerinas and Mommy & Me are KJV. Nothing was changed in the database.
- **Note (Dec 11):** 50 browser tests (studio-ux, page-composer and others) time out since `054e27a` (Artwork and style moved to step 2); they fail on `main` without the BSB change and pass on `aadbccc`. The tests likely still expect the old step order; not fixed here.
- **Open:** Cover Studio still has the opt-in "draw the verse into the artwork" Scripture mode; ask Sydni whether to remove it given "pictures stay clean".

## Date and day write-in lines on undated daily pages (2026-12-08, branch `claude/daily-date-lines`; live with Sydni's approval, Dec 8)

Requested by Sydni (Dec 8, about her undated Mini Planner: "Add those settings", "and no lines too"). **Add to page → Date and day write-in lines** (`DailyDateLineControl` in `components/editor/DesignPanels.tsx`, shown when `usage.dailyDateLine`: an undated planner's daily page or the undated daily planner sheet). It sets `layoutOptions.dailyDateLine` (`types/project.ts`):
- **Line style:** typed `____` (the original; absent = typed, so saved books are unchanged and the goldens did not move), solid, dashed or dotted drawn lines, or **no lines** (labels only).
- **Line length** (0.3–4 in, default 1.5) and **thickness** (0.25–3 pt, default the writing-line 0.5 pt). On a narrow page the Date and Day lines shorten together so the Date line never runs into the Day label.
- **Date label** and **Day label** (absent = the Wording's "Date" and "Day").
Drawing: `layouts/planner/dailyConfigurable.ts` (`dailyDateLineOf`, `fillInTitle`, `rightFillIn`), drawn lines are `lines` nodes (`dy-header-line`, `dy-day-line`, `dy-date-line`) in the writing-line color. Tests: `tests/daily-date-line.test.ts`, `tests/browser/daily-date-line.browser.ts`. Live with Sydni's approval ("yes", Dec 8).

## Day label look + typed underscores fit (2026-12-08, branch `claude/day-label-style`; live with Sydni's approval, Dec 8)

Sydni (Dec 8, screenshot of her Mini Planner copy): "Day is a diff color and font size as Date". **Add to page → Date and day write-in lines → Day label look**: "Small (like the year)" (absent, unchanged) or "Same as Date" (`dailyDateLine.dayStyle: "date"`): "Day" in the Date's font, size and color, on the Date's line, its drawn line level with the Date's. Also fixed: on narrow pages (4 × 6, Franklin Compact 4.25 × 6.75) the typed "Date ____" ran into "Day ____" (a text-collision error on every daily page); the typed underscores now shorten until both fit. Tests in `tests/daily-date-line.test.ts` and the browser test (now at Franklin Compact). Live with Sydni's approval ("yes put it live", Dec 8).

## The Feeler Journal (2026-12-04, branch `claude/feeler-journal-plum`; on `main` 5bd2bc9 and live at Sydni's request, Dec 4)

Requested by Sydni (via other chats, with her Allow, Dec 3 and Dec 4). A home card, “The Feeler Journal”, opens `components/feeler/FeelerJournalStudio.tsx`. The layout is ported from the Dec 3 build (`claude/feeler-journal`, 190c61d); this branch is the one to review and merge, and the older branch is superseded.
- **Verse looked tiny on bubble-lettering pages (Dec 8, branch `claude/verse-approval-note`, preview):** Sydni saw the verse very small and the page reset to "Verse not approved" after typing the verse. By design, editing the wording (or the reference) clears its approval, and a page never prints unapproved words: it shows only the reference, which is small (13–22 pt), so it looked like a tiny verse. Approving brings the verse back at full size (Auto up to 54 pt, never under 18 pt), with the wording kept as typed. The verse panel now says this while the wording waits (`verse-waiting`); checked in `tests/browser/coloring-book-product.browser.ts`.
- **Artwork and style is step 2 (Dec 11; live with Sydni's approval, Dec 11):** Sydni asked for colors and artwork to come earlier, with the cover. `STEPS` in `components/editor/Areas.tsx` now runs Product setup, Artwork and style, Pages and content, Preview and export. Controls unchanged. Next request from her: simpler navigation (a "Find a setting" search and one plain section list), not started.
- **Font stopped updating (Dec 8; live with Sydni's approval, Dec 8):** reported by Sydni in a Vercel comment on page 1 of the live editor. A book with any Neutral Cheetah Luxe page (the default design for covers, back covers and dividers, so almost every book) swapped the cover-title font for the Luxe script book-wide whenever the Cover font wasn't a script. A solid or artwork front cover therefore followed script picks, then ignored every serif, sans-serif or display font. The script substitution now lives on the Luxe pages only (`withLuxeTitle` in `layouts/book/coverDivider.ts`, `luxeTitleFont` in `presets/coverLuxe.ts`): those pages measure and draw their title in it, and every other cover follows the Cover font. Luxe pages look exactly as before; the only node change is `family` on their title node, hence the 16 updated golden fingerprints. Regression test in `tests/cover-divider.test.tsx`.
- **Font menus in order (Dec 8; live with Sydni's approval, Dec 8):** every font menu groups fonts by kind, in the order Serif (classic, professional), Sans Serif (clean, modern), Script (flowing, elegant cursive), Handwritten (casual, playful) and Display (bold titles, decorative), alphabetical within each. It's one list (`fontGroups` in `presets/typography/typography.ts`, `components/FontOptions.tsx`), used by Style → Typography, per-heading fonts, cover title fonts (the design's suggested scripts first), the new-product wizard, and the Coloring Book and Cover Studio page fonts. The editor `Select` takes an optional `group`. Test: `tests/font-menu-order.test.ts`.
- **Nothing private in the repo (it is public):** the journal's words, the cover and the watercolor corners are not committed. They travel in Sydni's **pack** file (`feeler-journal-pack.json`: the content plus the three images as data URLs; types and checks in `presets/feelerJournal/pack.ts`). The studio asks for it once per device and keeps it in IndexedDB (`dove-product-studio-feeler`); “Replace the pack” and “Remove the pack from this device” are on the studio screen. Pages read it through `FeelerPackContext`. Every printed word, labels included, comes from the pack (`LABELS`). Tests use `tests/fixtures/feelerPlaceholderPack.json`: the same shape and lengths, placeholder words, 1 px images. Note: 190c61d on `claude/feeler-journal` did commit the cover, corners and `content.ts`; deleting that branch from GitHub is Sydni's call.
- **Colors (Dec 4):** titles, labels, headings, ribbons and table headers deep plum #2E1335 (replacing wine #6D1226 and ribbon #701E32); shaded field boxes and alternate tracker rows #E1DDE2, a 30% wash of #9C8E9F (replacing blush #F6E6E5). The corner art in the pack is recolored from wine to the cover's purple (gold veins kept). Gold #DF971D, charcoal #1B1717, line plum #3B292A at 45%, page #FDFDFD, cover band #34163C / #E6A742 unchanged. `FEELER_COLORS` in plan.ts, `--deep` / `--wash` in feeler.css.
- **Original colors kept (Dec 4, Sydni's request):** the studio has **Colors** (deep plum and lavender, or the original wine #6D1226 / ribbon #701E32 / blush #F6E6E5, as `.fj-page--original`) and **Corner art** (the cover's purple, or the original wine watercolor) as two separate choices, saved with the other settings (`colors`, `corners`; defaults plum). The pack carries both corner sets (`cornerTopOriginal` / `cornerBottomOriginal`, optional so older packs still open with the choice turned off) and the Interior Guide's color line for each (`INTERIOR_GUIDE.colorText`).
- **Plum and orange (Dec 5, branch `claude/feeler-journal-orange`; approved by Sydni and live, Dec 5):** a third Colors choice from the Dec 5 spec (journal app repo, `docs/feeler-journal-spec` 928aa0c): deep plum #4A183A titles, labels, page numbers and checklist borders; ribbon plum #5E2554 ribbons and tracker headers; orange #E07B39 wherever gold was; lavender wash #E1DDE2 boxes, alternate rows at 60%; writing lines #5E2554 at 55% and 0.65 pt (`--lw`), tracker row lines at 50% (`.fj-page--orange`). Its violet and orange corner art is used as supplied (pack `cornerTopOrange` / `cornerBottomOrange`, optional). The Interior Guide's color and writing-line lines come from the pack per version (`specsByColors`). "How it came" is now two rows of four on every version. The studio opens on Plum and orange (Sydni, Dec 5): it is the default, and settings saved before that switch to it once (`FEELER_DEFAULTS_VERSION`, saved as `defaults`); later choices are kept.
- **Sizes and layout** as in the Dec 3 build: interior and cover each 7 × 10, 8 × 10 or 8.5 × 11 in (default 8 × 10 interior, 8.5 × 11 cover); binding 0.75, outer 0.5, top/bottom 0.55 in, mirrored; 0.98 in prompt column; college rule 9/32 in; guided entries 1/10/15/20/25.
- **Margins checked:** the browser test measures every shaded box, writing line, dot grid, table and field line on every page at all three sizes against the margin box (the Record page's top box included); none crosses it.
- **Verified:** 1,875 unit tests (5 in tests/feeler-journal.test.ts) and 210 browser tests pass.


## My Prompts (2026-11-27, branch `claude/my-prompts`; merged to `main` and live with Sydni's approval, Nov 30)

The “My Prompts” button on the home page (top bar) opens `components/prompts/MyPrompts.tsx`, backed by `engines/prompts/library.ts`:
- **From your books:** every prompt is rebuilt from every saved coloring book and Cover Studio collection, plus the unsaved Cover Studio draft. That covers the lessons prompt, cover artwork, character design sheet, every scene's artwork instructions, both Art Prompts of every Devotional Spread, and Cover Studio design prompts. You can download all (.txt), one book's prompts (.txt), or copy them.
- **Used before:** every prompt sent to ChatGPT (`launchChatGpt` records it) or copied (the Coloring Book and Cover Studio `copy`, prompts of 150+ characters; the Fit Art border prompt) is kept word for word, newest first. They are kept on this device in localStorage (`dove-product-studio:v1:prompt-history`, last 500, duplicates moved to the top), not synced online. The list starts from this release; earlier uses are covered by “From your books”.
- **Verified:** 1,870 unit tests (8 new in tests/my-prompts.test.ts) and 209 browser tests (tests/browser/my-prompts.browser.ts) pass.


## Quick book from an idea (2026-11-25, branch `claude/quick-spread-book`; merged to `main` and live with Sydni's approval)

Sydni: “the point of this app is to be able to press a few buttons with a simple idea and it make it.” For Devotional Spread books, the Pages step now opens with **Make the whole book from your idea** (`components/coloringBook/QuickSpreadBook.tsx`):
- **1 · Idea:** a lessons count and **Write my lessons with ChatGPT** (`lessonsPrompt`, opened and copied).
- **2 · Paste the answer:** **Make my book** runs `parseLessons` (lenient labels, bullets, `|` or `—`, LESSON/Spread/Day/Week headings), then `spreadsFromLessons` (one spread per lesson, Girl 1), then `fillScripture`. Every daughter verse and exact quote is fetched from the public-domain text (bible-api; KJV/WEB only). A ChatGPT excerpt is kept only if `excerptFromVerse` says it's the verse's own words. A blank whose answer is missing from a kept excerpt gets the full verse. Nothing is approved automatically; the report lists replaced and not-found references.
- **3 · Finish:** **approve all verses**, **approve all pictures**, **Copy all Art Prompts** / download .txt (`allArtPrompts`, print order), and **Upload all pictures** (`assignPictures`: named files such as “3-mommy” or “spread 3 left” go to that page, the rest fill empty pages in print order).
- The Mommy & Me starter now begins with no pages (and `spread` set), so this panel is the first thing seen. Its idea is filled in (`MOMMY_ME_IDEA` as the book's theme, editable) at Sydni's request (Nov 25, live).
- Writing the lessons inside Product Studio itself would need the live AI Edge Function changed (and Sydni's AI allowance). That was not done; it needs her approval.
- **Verified:** 1,862 unit tests (9 new in tests/spread-import.test.ts) and 208 browser tests (the idea-to-book run in devotional-spread.browser.ts) pass.


## Bubble Lettering line art and Fit Art to Page (2026-11-25, branch `claude/bubble-lettering`; merged to `main` and live with Sydni's approval)

Requested by Sydni (via another chat, with her Allow). A home card, “Bubble Lettering”, opens `components/lettering/LetteringStudio.tsx`.
- **Drawing** (`engines/lettering/bubble.ts`): the words are set in Fredoka Bold (bundled: `@fontsource/fredoka` woff, parsed by `opentype.js`). They become vector paths, puffed by the roundness and outlined. The black layer is stroked at 2 × (puff + outline), with a white layer of 2 × puff on top, so overlapping letters share one outer outline, with round joins. Openings too small to stay open are filled in (`openCounters`), so they never print as solid black dots. Lines stack outline to outline. A sample's canvas size can be kept. The SVG has no text or font, only paths. The PNG is drawn from the same paths at 300 DPI (`browser.ts`), with a transparent background or white.
- **Copying a sample:**
  - The sample is uploaded or picked from pictures already in Product Studio (project artwork, coloring-book pages and covers).
  - `measureLettering` reads the size, lines, separate shapes, outline thickness (the most common black run), letter height and width, gaps, line gap and body thickness. Images over 2400 px are measured scaled down, with the DPI scaled to match.
  - `styleFrom` solves capital height and roundness from line height and body thickness, using the font's own typical stroke (`typicalStroke`, scanline runs over the glyph outlines), then fits spacing (negative = overlap) and letter width to each line's width. It needs the sample's words for overlapping letters.
  - Round-trip accuracy: the browser test reads back known settings within about 0.04 in and 0.25 pt.
- **Styles** (`styles.ts`): saved on this device (localStorage `dove-product-studio:v1:lettering-styles`) and normalized. Classic bubble is built in. They are not synced online yet.
- **Placing** (`place.ts`): always on a **copy** of the project (“… (with lettering)”): the PNG becomes an artwork asset, placed as a top or bottom band (`illustration`, area) or centred in the safe area (`background`, safe). The original project is byte-for-byte unchanged (tested).
- **Playful bubble (Nov 30, branch `claude/playful-bubble`; live with Sydni's approval, Dec 8):** Sydni asked for fuller, chunkier, wider and a little curly letters. The default style is now “Playful bubble” (width 1.2×, puff 0.08 in, spacing +0.28 in, bounce 0.6). Each letter tips and hops (`bounce`, `letterBounce`). Letter openings (o, a, e, d…) are drawn as their own outlined white holes at the outline's thickness, never puffed shut (`splitCounters`, `LetteringLayout.holes`), so the words stay readable; only openings too small for their outline are left out. Copied styles (`styleFrom`) stay straight (bounce 0). Saved styles keep their own settings.
- **Spacing fixes (Nov 30, same branch; live with Sydni's approval, Dec 8):** from Sydni's live test. Generate mode: the defaults never let letters touch; a word space is a clear gap (`WORD_GAP` × letter height, plus the outline room); ligatures are off (`glyphsOf`, so “ll” is two letters); a line too long for “Fit within width” (default 7.5 in) wraps between words, and a single word still too wide shrinks the whole lettering evenly (outline kept). `lineBands` now splits lines on any empty row (thin bands such as punctuation merge into a neighbour). Respace mode: gaps between words are found (typed spaces when every letter is its own piece, otherwise gaps clearly wider than the letter gap) and kept as word spaces with their own slider (`respace-word-gap`); a note on the card says it keeps the art as drawn and doesn't clean it. Nothing about how projects or saved styles are stored changed (`bounce` is optional; the width limit isn't stored). Acceptance: “PRACTICE MAKES PROGRESS / And let us not be weary… / Galatians 6:9” at defaults, 300 DPI, 0 touching letters.
- **Fix the spacing** (`engines/lettering/respace.ts`, added Nov 25): it lifts each letter of an uploaded lettering image out pixel for pixel (`letterPieces`: shape components per line; an i's dot or an accent joins the letter under it; specks are dropped). It keeps the soft edge pixels just outside the outline, then re-sets the letters with an even gap (slider), each line centred where it was. Letters that touch can't be split cleanly, so they move together and the report lists those lines (`joined`); the screen then offers “Redraw the words in the measured style instead”. Images are read at up to 4000 px.
- **Fit Art to Page** (`engines/artfit/fit.ts`, `components/lettering/ArtFitStudio.tsx`, a home card): any art is scaled and centred inside the page margins (one margin for all sides, or each side), with bleed (none or ⅛ in) and screen-only bleed, trim and safe-area guides. It is never stretched, and the empty space around the art is left out first (`contentBox`). Art that touches the file's edges is warned about (`cutEdges`): shrinking can't restore what was cut. A border of plain lines (`detectFrame`: the same runs from all four sides at 30/50/70%, plus corner roundness) can be redrawn whole inside the margins (`redrawFrame`, `frameSvg`) at its own line thickness and spacing. Ornamental borders get an Art Prompt (`borderPrompt`) instead. It exports a page PNG at 300 DPI, or places it on a copy of a project (`placeOnCopy(..., "full")`, named “(with fitted art)”).
- Tests for these: tests/art-fit.test.ts (8) and tests/browser/art-fit.browser.ts (2). The home screen now has 14 create cards.
- **Verified:** 1,853 unit tests and 207 browser tests pass. Golden snapshots are unchanged.


## Devotional Spread (2026-11-25, branch `claude/devotional-spread`; merged to `main` fea7fe4 and live with Sydni's approval)

A new Coloring Book page type, started for Sydni's “Mommy & Me: Growing With God Together” (KJV, per Sydni, Nov 25). Her book wasn't in her saved items, so it was built and checked on a sample (`tests/fixtures/mommyAndMe.ts`: KJV lines word for word, placeholder devotional wording). Her saved books and projects were not read for changes or touched.
- **Model:** `Scene.pageType = "devotional-spread"` + `Scene.mommy` (`MommyPage`: declaration, art, `readWord` lines with `kind` exact/paraphrase/reflection, `blanks` with answers never printed, `reflect`, `heart`, `layout` column/band, `qr`, `textOff`, `letterStyle`). Per-page `letterStyle` and `textOff` work on every page (`sceneBrief` in cover/assemble.ts); absent = the book's setting. Book: `spread` (split 0.65, label 10.5 pt, text 9.5 pt, lines 0.3 in), `artCharacters` (Girl 1 by default), `digitalProjectId`. All normalized in coverStore/coloringBookStore; older books open unchanged.
- **Assembly** (assembleBook.ts): the daughter page (`scene-<id>`) is always an even, left-hand page and the Mommy page (`mommy-<id>`) faces it. A truly blank `pad-<id>` page is added first when needed, and there are no blank backs inside a spread. The daughter page puts its words across the top: bubble (`coloring-lettering` with the `place-top` block, Auto capped near the top quarter) or elegant (guided-page, top). The Mommy page uses the `devotional-mommy` layout (layouts/book/devotionalMommy.ts). Its art sits on the inner side by page side, so it mirrors with the gutter, and the activity column sits outside it, with soft outlined panels, `sprig` glyph separators (primitives/nodes.tsx) and the QR placeholder box. The band option is also there. A whole-page image (8.5:11) fills the page; any other is fitted to `dm-art` (pictureAreaOf honours `dm-art` as laid out).
- **Checks** (missing.ts): blank answers missing from that page's printed excerpts, or no answer recorded (warnings); images under 2550 × 3300 on either page (warnings); Mommy art missing (blocking); column/band overflow (blocking); refs missing or unrecognised; a word-for-word suggestion for exact quotes; the QR placeholder reminder. NIV with spreads is blocking until `scripturePermission` (Setup shows the box). Exact quotes count toward `printedReferences`/`bookWords`; paraphrases and reflections don't. Reference labels: exact = “Ref (TRANSLATION)” (KJV = ref alone), paraphrase = “Ref · paraphrase”, reflection = ref alone.
- **UI:** Pages has “Add a Devotional Spread”, spread cards showing both pages, and SpreadEditor.tsx (both pages side by side in print order, the daughter and Mommy fields, KJV/WEB “Fill in the wording” for exact lines, an inline answer check, uploads with the size check, approve, and an **Art Prompt** per page via `spreadArtPrompt`: style lock, page rules, Jesus rules, the character pasted word for word, ending “Spell every word exactly as written.”). There is also a Devotional Spread settings panel (split, sizes, line spacing, saved characters). Setup has the binding margin (inner gutter) select. Preview has the facing-pages view and “Export printable digital PDF” (the same pages on the digital format). The library has a “Start Mommy & Me” starter (KJV, one empty spread, Girl 1).
- **Verified:** 1,832 unit tests (30 new in tests/devotional-spread.test.ts) and 204 browser tests (1 new: tests/browser/devotional-spread.browser.ts) pass. Golden snapshots are unchanged. Both PDFs export at 8.5 × 11 in.
- **Open, for Sydni:** ordinary blank backs (`blank()`) draw faint writing lines (guided-page with no blocks), in her other books too. Left as is pending her OK; the new spread pad page is truly blank.


## Table styling and the Stationery table look (2026-11-23, branch `claude/table-styling` from main 7519da0 — review pending, not merged)

- **Style → Tables** (`layoutOptions.tableStyle`, `TablesPanel`, shown in the Writing area when a product has a table): border weight, border color (custom via `RuleNode.hex` / `BoxNode.strokeHex`, tints via `opacity` / `strokeOpacity`), grid, header and padding. Lines only (`tableLines` in layouts/stationery/surfaces.ts): rows, row height and writing space never change; padding only changes the heading row. Absent style = the original look, and golden snapshots are unchanged.
- **Per-table "Look"** (`PromptTable.look: "stationery"`, `outerBorder`): `stationeryTableStyle` gives 0.25 pt rules under each row, a light outer border (or none), a subtle column line (45% tint), headings at 88% size, no shading, in the product's border color. It keeps its own look over the product style. The look is saved through the document model (`tableLook` / `tableOuterBorder`).
- **Hope Planner check** (working copy built from the template with Sydni's saved settings; her project p_mwpi3k8q_qpa7vbdp was read, not changed):
  - 66 pages: title, Notes, How to Use, 30 spreads, 2 index pages, a blank last page. All 8.5 × 11 in; only page 66 (the blank last page) has no text.
  - Margins alternate: inside 0.75" (coil side) and outside, top and bottom 0.5".
  - 180 margin notes: all at 11 pt, none shrunk; at least 0.08" room around each, panels at most 35% full. No panel overlaps writing or enters the binding side, and there are no diagnostics.
  - **Unresolved:** her saved PDF has 65 pages, but the template gives 66. It wasn't changed; it needs her PDF to compare.
- Sydni approved the Stationery look (Nov 24). The Hope Planner template now makes its Prayers I Have Prayed table in it (`look: "stationery"`); only the book-hope-journal golden snapshots changed, and the rows are identical. Her saved project and the page count are unchanged.


## The two apps

| App | Where | Role | Deploys (Vercel) |
| --- | --- | --- | --- |
| **Journal Color Studio** (JCS) | repo root: `index.html`, `color-core.js`, `print-prep.html`, artwork files | Design laboratory: palettes, recolor, covers, artwork; approves visual assets | `journal-color-studio` |
| **Product Studio** (PS) | `product-studio/` (Vite + React + TS) | Product builder: geometry, books, pages, pagination, print/export | `dove-product-studio` (builds only when `product-studio/` changes) |

**Shared design assets:** approved JCS artwork, palettes and covers reach PS through a **versioned
design-library snapshot** (`product-studio/src/design-library/library.ts`, `SNAPSHOT.md`, `coverSurfaces.ts`;
docs `product-studio/docs/design-library-architecture.md`, `cover-divider-pages.md`). No live link: a new JCS
design appears in PS only after a deliberate snapshot refresh (steps in `SNAPSHOT.md` "To refresh"). Never build
a second cover library or copy artwork outside that snapshot. A shared versioned package is an open alternative
that needs its own review.

## Branches (2026-10-15)

| Branch | State |
| --- | --- |
| `claude/online-cover-studio` | `claude/coloring-book-studio` + online saving for Cover Studio drafts/collections, coloring books and their pictures; full carry-over from Cover Studio (2026-11-17). **Not merged; needs approval.** |
| `claude/toolbar-feedback-six` | From `main`: palette list reachable, color swaps, list pages + Checklist layout, yearly calendars, months at the front, Browse pages reordering, time dividers (2026-11-17). **Not merged; needs approval.** |
| `claude/cover-studio-scripture-clarity` | Local only (not pushed): Cover Studio coloring pages — one Scripture choice, "Printed on this page", line art only. Two browser tests to update. |
| `claude/coloring-book-studio` | Stacked on the three branches below it + `main`; Coloring Book product workflow (2026-11-14). **Not merged; needs approval.** |
| `claude/guided-steps-artwork` | Four-step editor + uploaded artwork (2026-11-14). **Not merged; needs approval.** |
| `main` | Phases 0–8 (Phase 8 merged 2026-10-15, 89f054b), paper-gold print fixes, Rose Marble gold. Production for both apps. |
| `claude/phase8-ai-generation` | Phase 8 as reviewed; merged into `main`. Keep for reference; don't build on it. |
| `claude/phase8.1-develop-content` | Phase 8.1 (Develop original content): planning, then development. **Not to be merged or deployed without approval.** |
| `preview/product-studio-builder-design-lab` | Older preview branch; everything on it is in `main`. |
| `claude/roadmap-guided-design-builder` | First draft of the Phase 9 roadmap entry; superseded (now in `main`). Safe to delete. |
| `backup/*` | Safety copies; do not build on them. |

## Rules (from Sydni)

- Never push to `main` or promote production without Sydni's explicit approval for that change.
- Report review results before merging a phase. Do not begin the next phase until the previous one is merged and stable.
- `product-studio/tests/golden-templates.test.ts` must stay unchanged by refactors; a deliberate print change
  updates it in the same commit and says why.
- Commits end with the Co-Authored-By / Claude-Session lines; no model ids in commits or code.
- JCS stays the design lab, PS the product builder (see above).

## Phases (details: `product-studio/docs/roadmap.md`)

0–8 done (foundation, measurement, pagination, data layer, devotional, inventory, layout assistant, AI-generated
documents). **8.1 Develop original content** — approved, planning on its own branch (no external research).
**9 Guided Design Builder & Custom Cover Artwork** — after 8.1 (4 stages; reuses the shared cover snapshot; adds
image upload; "design styles", not "recipes"). **10 Research and develop content** — future, paid tier.
**11 Requirements Assistant** — reserved. Technical improvements (any time, not blocking a phase): self-hosted
fonts (see Testing).

## Saving checks per the Nov 19 Supabase review (branch `claude/review-toolbar-and-coloring`)

- **Timers that read `product_studio_items`:** only `useItemsSync` (src/app/useItemsSync.ts), mounted once in App, so there is one shared check per tab. Its schedule:
  - `SAVE_CHECK_INTERVAL_MS = 180000` while the tab is visible and in use.
  - None while hidden. On visibilitychange to visible, one check right away.
  - Stops after 15 minutes with no pointer, keyboard, touch or wheel activity; the next interaction checks and resumes.
  - Failures back off 3, 6, 12, then 15 minutes, and reset after a success.
  - Routine lists `select=kind,id,name,updated_at,deleted_at`. A book's `data` is fetched only when it is new here, changed online, or deleted online while kept here.
- **Other timers:** `useUpdateCheck` (a new-version check against Vercel, not Supabase), App autosave (local), and the save debounce (1.5 s).
- **Saving is unchanged:** a save starts its own sync and never waits for the routine check. The compare-and-swap on kind, id and the last known updated_at is kept, and pictures stay in `product-studio-artwork`.
- **Echo fix:** a sync's own writes on this device (`browserItems.put`/`remove`) no longer announce "changed", so they don't start a second sync (`quietly` in itemBases.ts).
- **Browser test** (online-cover-studio, Playwright clock): one light list per 3 min; none hidden for 20 min; one on return; none while idle; one on the next interaction; book data fetched once.
- **Logs, Nov 18 22:30 to Nov 19 22:30 UTC:** 13 item GETs in total, all from the nf29vmktu build. The overnight every-24-second polling came from the old preview tabs, now closed.

## Bubble letters to color (2026-11-18, branch `claude/review-toolbar-and-coloring`)

- Coloring Book → Interior Pages → "Title and verse style" offers "Elegant fonts" (as before) or "Bubble letters to color", stored in `pageTypography.letterStyle: "bubble"`. Bubble pages use the layout `coloring-lettering` (layouts/book/coloringLettering.ts), built to match Sydni's Brave Ballerinas sample:
  - Everything sits at the bottom under the picture: the title, then the verse, then the reference.
  - Title: Fredoka 700 at 64 pt, made smaller only if it doesn't fit, with an outlined heart each side.
  - Verse: the same outlined letters, 28 pt by default (`bubbleVersePt`, 22–36), centred on 2–4 lines. If it would run past four lines it drops in steps to 18 pt, then shows a note to use a short excerpt.
  - Reference: alone, with no dash and no "(KJV)", with a short line each side ending in a small outlined heart.
  - Burst strokes sit beside the verse, three short lines each side.
  - The picture area ends 0.18" below the top of the title, so the art tucks slightly behind it.
  - Black outlines only. Outlined text is `TextNode.outline` (white letters, black stroke via `-webkit-text-stroke` + `paint-order`). Hearts are `TextNode.glyph: "heart"`, drawn as an SVG path.
- Feedback round 1 (Gracious Ballerinas, Psalm 56:3):
  - **Auto sizes by default:** the title is the largest that fits, up to 110 pt within ~11% of the page; a long title wraps onto two balanced lines rather than shrinking below the verse. The verse is the largest up to 54 pt, on at most 4 lines within ~15%. Together the lettering takes about the bottom quarter.
  - **Size and position controls:** "Title letter size" and "Verse letter size" (Auto or a fixed size), and "Move the words up, closer to the picture" (0–2 in, `bubbleRaiseIn`, sent to the layout as a `raise` block's weight).
  - **No gap above the words:** a fitted picture now sits at the bottom of its area (crop.y = 1).
  - **"Doesn't fit" bug fixed:** What's Missing reported the 11.7 pt outlined hearts as shrunk text. It now skips drawn shapes, checks bubble pages for spill-over only, passes on the layout's own notes, and rounds sizes.
  - **Reference box fixed:** it now resets per scene (`key={scene.id}` on PageEditor and ScriptureEditor).
  - Fredoka `avgCharEm` corrected to 0.5 from a measured title, which puts the title hearts close to the letters.
- Words on the page, per scene: "Full verse" or "Short excerpt" (`verseUse`, `verseExcerpt`), KJV only.
  - The excerpt must be the verse's own words in order (`excerptFromVerse`); otherwise What's Missing blocks printing.
  - A book in another translation prints its full approved wording and shows a warning saying so.
  - Excerpts work in the elegant style too.
- The Editor loads Fredoka for these pages, and the coloring studios always load it.

## Online saving outage (2026-11-18) and the fix (branch `claude/review-toolbar-and-coloring`)

- **What happened:** from about 13:07 UTC, the Supabase API (PostgREST) killed a request about once a minute for running too long ("Thread killed by timeout manager"). By about 13:15 UTC (8:15 AM Eastern) the database stopped answering. Every table returned 504 or 522, the Dove journal app's tables too, and sign-ins failed. `select 1` from the Supabase tools also timed out.
- **Cause, corrected after the restart:** the saved data is tiny (1 coloring book of about 2 KB, 29 projects of about 104 KB in total, no pictures), so Product Studio's downloads were not what overloaded the database. Postgres logged no error: it went silent after 13:17 UTC until the restart at 15:47. The cause isn't visible in the logs; it may have been on Supabase's side. The Supabase dashboard's Reports (CPU, memory) for 13:00–13:20 UTC are the place to look. The app changes below still stand, since they make routine checks smaller and the error messages plainer.
- **First reading (superseded):** `useItemsSync` ran a full sync every minute in every open tab, including background tabs. Each sync downloaded every Cover Studio and Coloring Book item with its whole `data` (`select kind,id,name,updated_at,data,deleted_at`). Three preview tabs (4od3is4gx, m7kq263c4, m9yc0axz8) did this every minute. Timeouts started the evening online saving went live and grew as books grew.
- **Fix in the app:**
  - `ItemsBackend.list()` now reads names and versions only. `syncItems` fetches an item's data (`get`) only when it changed online, is new on this device, or was deleted online while kept here.
  - Routine checks run every 5 minutes, only in a visible tab, and back off to 10, 20, then 30 minutes after failures (`nextWaitMs`). Coming back to a tab checks at most once a minute.
  - Every Supabase request gives up after 45 s (`timedFetch` in persistence/cloud.ts).
  - Plain messages (persistence/saveErrors.ts): a server that can't be reached is never called a wrong password. Sign-in shows "Couldn't reach the sign-in server, so your password wasn't checked…"; a save shows "Couldn't reach the saving server, so your work isn't saved online yet…".
  - No saved data was deleted or changed.
- **Still needed:** the old preview tabs still run the old every-minute sync, so close them. The database itself needs a restart from the Supabase dashboard (waiting on Sydni's go-ahead).
- **Coloring Book review fixes** (from a test of the review build):
  - Page words print in black (`COLORING_INK` overrides on the interior and Cover Studio coloring pages).
  - The reference goes on its own line under the verse, with no dash.
  - New books start at 18 pt Cormorant Garamond (`NEW_BOOK_TEXT_PT`). Saved books keep their own choice; one without a size stays 13 pt.
  - One print-sharpness number everywhere (`illustrationPpi`, measured where the page draws the picture).
  - A picture placed "Between the title and verse" now follows the words as laid out (`pictureAreaOf`), so it updates with the verse size and never overlaps it.

## Combined review build (2026-11-17, branch `claude/review-toolbar-and-coloring` — review pending, not merged)

- `claude/online-cover-studio` (38f8759, includes `claude/coloring-book-studio`) with `claude/toolbar-feedback-six` (903e35b) merged in. The only conflict was `app.css`, where both branches added styles at the end; both sets were kept.
- 38f8759 fixes the toolbar note "not updating with typography changes". Coloring book title and verse lines no longer pin their own font and size: they use the product's typography (headings = title font, body = Scripture font), so Style → Typography reaches the pages.
- Combined suites: 1,749 unit and 202 browser tests, all passing. Golden snapshots: only the checklist entries were added.
- a8335e7 (from `claude/online-cover-studio`): the artwork panel has a new "Covers" option, "Between the title and verse", for a page background on any page with a picture area (a coloring page). The whole picture is fitted between the words. The area comes from the solved `-art` group, inside the side margins. A new background on such a page starts there, and a hint shows when a picture runs under the words. This answers Sydni's screenshot of a page-size illustration drawn under the Joshua 1:9 verse. Coloring Book Studio still places page-canvas-size illustrations over the whole page, as before.
- Two designs per sheet (built on this branch): Print / Save PDF now has these choices:
  - "Single design per sheet" or "Two designs per sheet — actual size".
  - Automatic orientation: `twoUpLayout` tries side by side and stacked, on landscape and portrait paper, and picks the arrangement with the most room at the edges. It leaves a 0.25" gap between the designs when there's room.
  - Trim marks for both designs (`TwoUpCutMarks`).
  - A count line, e.g. "50 notepad sheets = 25 printed Letter sheets". A single master design fills both places on the sheet. A page too large for two is refused, not scaled.
  - A note when the art comes within 0.25" of the paper edge (most home printers can't print there).
  - The dialog lists the sizes that print two per sheet, from `twoPerSheetSizes`:
    - Clear of the printer's edge: 5×8, 5×7, 4×8, A6, 4×6, 3×5.
    - Edge to edge: 4.25×11, 5.5×8.5, 4×9.
  - New notepad sizes: 4 × 8 (two side by side on landscape Letter, 0.25" clear) and 4.25 × 11 (two fill portrait Letter).
- Grocery List toolbar notes, done on this branch. All three are `layoutOptions.listPage` settings, set in the "List sections, lines and checkboxes" panel:
  - "Still need line options": `lineStyle` is solid, dashed, dotted, or no lines (checkboxes kept). `LinesNode.dash` renders dashed or dotted lines.
  - Line spacing: `lineSpacing` is compact 0.28", standard 0.35" or roomy 0.42". The Checklist uses it too.
  - "Should have option for no section": `noSections` makes one list with no headings, in two columns on a wide sheet. "Lines" then counts the whole list.
- Verse size: `pageTypography.textSizePt` (default 13 pt) is set under "Verse and text size" in Coloring Book Interior Pages, and under "Verse size (pt)" in Cover Studio's page design. It reaches the product's body size and the What's Missing text-fit check. In the editor, Style → Typography's Body size also changes it.

## Cover Studio and Coloring Book saved online (2026-11-17, branch `claude/online-cover-studio` — review pending)

**Database change, live (approved by Sydni 2026-11-17):** table `public.product_studio_items` (kind `cover-draft` /
`cover-collection` / `coloring-book`, owner-only RLS like `product_studio_projects`, soft delete) and private bucket
`product-studio-artwork` (`<user id>/<picture id>`, owner-only read/add). Migration recorded in
`supabase/migrations/20261117193100_product_studio_items_and_artwork.sql`. Existing tables and the live app are untouched;
the live app doesn't use the new storage until this branch merges.
App: `persistence/itemsSync.ts` (merge like projects: changed one side → copied across; both → keep both; deletions
travel; items open in a screen are never replaced underneath), `persistence/itemBases.ts`, `app/useItemsSync.ts` (sync
at sign-in, after saves, on focus, every minute). Existing local Cover Studio work goes online on the first signed-in
sync. "Continue as a Coloring Book" (Cover Studio header, and Coloring Book's list) carries title, audience,
characters + pictures, scenes, Scripture choice, verified wording (as approved), style, binding, finished cover.
Tests: `tests/items-sync.test.ts`, `tests/browser/online-cover-studio.browser.ts` (two browsers, one account).

## Coloring Book: a finished product (2026-11-14, branch `claude/coloring-book-studio` — review pending, not merged or deployed)

Home now asks **What would you like to create?** (Coloring Book first; Children's Storybook and Workbook "Coming next";
every existing product type still listed; Cover Studio and Generate with AI under **Advanced tools**). Coloring Book is
one project in five steps — Book Setup, Characters, Interior Pages, Cover Design, Preview and Export — with
context-aware settings (coloring-only on the interior, full color on the cover), optional page text (title, verse,
lesson, custom text), Scripture that is detected, suggested (references only), pasted or fetched (public domain),
approved per page and licence-checked, an outline importer with review, character create / import / prompt,
finished-page previews from the print renderer, "What's missing?", and export through the existing print step.
Details: `product-studio/docs/coloring-book.md`. Tests: `tests/coloring-book-product.test.tsx`,
`tests/browser/coloring-book-product.browser.ts` (Gracious Kids: Jenny, Renae, Robby; Scene 1 "The Brave First Step").
Findings worth a decision: ten single-sided scenes are 22 pages (KDP needs 24 — one drawing page or front matter fixes
it); a book of full NIV verses exceeds Biblica's 25%-of-text free-use limit (permission, KJV/WEB, or references only).
Two home-screen browser tests were updated for the new cards (counts; "Other / Custom Product").

## Cover Studio: four screens, coloring books (2026-11-14, branches — review pending, nothing merged or deployed)

Stacked review branches, each containing the one before:
1. `claude/guided-steps-artwork` — product editor in four steps + uploaded artwork (section below).
2. `claude/stationery-cover-generator` — Cover Studio (section below).
3. `claude/cover-studio-steps` — 1 + 2 merged; Cover Studio in four screens with four categories.
4. **`claude/coloring-book-studio`** — 3 + current `main` (document upload, Scripture cards, generate-document v14)
   merged; category tabs with the step title and Back / Next at the top; Coloring Book Cover tab; cast with reference
   images; scene batches; coloring style (black outlines default, Hybrid optional, line thickness, complexity,
   per-scene overrides); five page outputs with a live space estimate; NIV room for the verse; artwork-only vs complete
   concept; compare-and-approve. Details: `product-studio/docs/cover-studio.md`. Merging 4 brings 1–3 with it.
Tested with *She Is Gracious — Ballet Coloring Book* (`tests/browser/coloring-book.browser.ts`).
**Coloring page fixes (2026-11-14, same branch):** clean eight-part scene prompts with no typography, banners or
drawn measurements; a character registry reused in every scene; references copied/downloaded as real image files;
per-scene illustration check, previews, consistency checklist, approval and regeneration; page assembly in Product
Studio (8.5 × 11, 300 DPI, 0.25 in margins, 0.5 in gutter, blank backs); optional Scripture lettered into the
artwork once verified. Details: `product-studio/docs/cover-studio.md`. Regression: `tests/coloring-book.test.tsx`,
`tests/browser/gracious-kids.browser.ts`. Still manual: a
signed-in ChatGPT run; checking real generated covers against the references (the approval is the maker's); the verse
wording and permission (`codex/scripture-permissions-review` is a separate, unmerged review); reference images live on
one device (no online copy yet).

## Cover Studio (2026-11-13, branch `claude/stationery-cover-generator` from `main` 7d7bb23 — review pending)

Native port of the standalone stationery cover generator into Product Studio (home → **Cover Studio**). Docs:
`product-studio/docs/cover-studio.md`. Not merged, not deployed. Journal Color Studio untouched. Decisions: dimensions
from the geometry engine and printer profiles (bleed 0 = no-bleed build; spine never invented, KDP formula only offered);
collections stored locally apart from projects (no online saving); the 18 prayer / warrior / warring-woman palettes are
cover-only (`COVER_PALETTES`), only Violet + Peach Cloud joined `PALETTES`.

## Phase 8 review (2026-10-15)

- Merges cleanly with `main`. TypeScript clean. Unit tests 1519/1519. Print snapshots: every existing template
  prints exactly as before (only 3 obsolete snapshot entries removed); 30 more products the snapshots don't cover
  (inventory, guided, custom, stationery) also print identically.
- Browser tests (now 151/162 with the new ones) in the cloud sandbox: the 11 failures need web fonts, which never load there (export is
  correctly blocked until fonts load); 10 of them fail identically on `main`. Run them on a normal machine.
- Edge Function `generate-document` (Supabase project `jnlvvlkwskidloripvtp`): deployed v7 = branch code;
  sign-in required (signed-out call → 401); OpenAI key server-side only; usage rows insert/read own only (cap can't
  be reset); 19 live proposals ran 2026-10-09. Deployed cap is 30/day for everyone; the branch sets **free 5/day**
  and a paid hook (`app_metadata.plan === "paid"` → `PAID_DAILY_CAP`, default 50) — takes effect when the
  function is redeployed (needs approval).
- Done after review (2026-10-15, on the branch):
  - **Space between paragraphs**: on by default; Page layout → Spacing → "Space between paragraphs" turns it off
    (`layoutOptions.paragraphSpace`). In the page and pagination cache keys, so preview, continued pages and
    print follow it. A blank line at a page break is dropped. Tests: on/off pagination, browser switch + reload.
  - **Free AI allowance 5/day**, enforced in the Edge Function (server), with a paid hook (`app_metadata.plan ===
    "paid"` → `PAID_DAILY_CAP`, default 50). No paid tier, billing or plan-granting yet.
  - **800-page limit**: the outline's fewest pages are counted before anything is built and the real count after
    expansion (review shows a plain message; Create stays off). The Edge Function rejects a proposal past 800
    before returning it.
  - **Signed out**: Generate with AI shows the sign-in card first; no description box until signed in.
  - **iPhone review screen** (Sydni's report: fields clipped left/right, "Page 1" title showing "Re"). Root causes:
    (1) every form field inherited the studio's 15px text; iPhone Safari zooms into any field under 16px and
    stays zoomed, so the page ran past both screen edges; (2) the page-title field had an inline `flex: 1`
    (zero basis) beside menus sized by their longest option, squeezing it to 37px. Fix (UI only): fields use
    16px on phones / touch screens (desktop keeps 15px), the Page / Repeats / Copies row is a grid that becomes one
    column under 600px, fields 44px tall. Tests at 390 and 430px (fail on the old layout).
  - Stray `supabase/.DS_Store` removed (root `.gitignore`).
- **Edge Function changes waiting for approval to deploy** (live v7 still allows 30/day and has no page limit):
  free cap 30 → 5 with the paid hook above; reject proposals past 800 pages (`MAX_DOCUMENT_PAGES`); new error
  wording; `VERSION` `generate-document-2026-10-15-spec-v4-plans`. No schema or prompt change. Deploy =
  redeploy `supabase/functions/generate-document` (index.ts + schema.json) to project `jnlvvlkwskidloripvtp`.
- Remaining refinements (not blocking): the review screen shows `{day}`-style placeholders in page titles (show
  them as friendly chips); whether sign-ups are open (each free account = 5 proposals/day of OpenAI cost);
  home-page "Generate with AI" could say "sign in required" before the click; self-host fonts (see Testing).

## Phase 8 merge and Edge Function deploy (2026-10-15)

- **Merged** `claude/phase8-ai-generation` into `main` (89f054b, a merge commit; the tree is identical to the tested
  branch). Vercel `dove-product-studio` production built it (READY). Verified at the time: unit 1525/1525, build,
  browser 162/162 (with fonts reachable — see Testing).
- **Supabase project verified**: the app's `SUPABASE_URL` is `jnlvvlkwskidloripvtp` = "Dove Expressions App 2",
  the only active project for this app (others listed are inactive or other apps).
- **Deployed** `generate-document` **v8** (was v7) with `verify_jwt` still on: free 5/day + paid hook, 800-page
  limit, new messages, `VERSION generate-document-2026-10-15-spec-v4-plans`; `schema.json` unchanged. The live
  code was read back and matches `main`. **Nothing else changed**: the other 10 functions kept their version and
  fingerprint (ocr-image 23, polly-tts 18, transcribe-audio 13, backfill-audio-transcripts 11, acx-extract 10,
  screenshot-extract 10, hearing-god-video 10, hg-video-diag 5, shared-attachment 3, import-journal 6); no
  database, policy, secret or migration change.
- **Live checks done**: no token → 401; public key only (signed out) → 401 "Sign in to generate a document.";
  forged token → 401; CORS preflight → 204. Production site: signed out, Generate with AI shows the sign-in card,
  no description box, no request sent. Production bundle contains the new wording.
- **Signed-in live checks — all passed (2026-10-15, approved temporary test account
  `ps-livecheck-20261015@example.com`, created by SQL, no email sent):**
  (1) "A 7-day prayer journal…" → 200, gpt-4.1-mini, v8; the proposal ran through `checkProposal` +
  `buildFromOutline` → 15 pages, 0 errors (only the expected "perfect bound needs 24 pages" note).
  (2) "A daily log, 900 copies" → 422 "That proposal would have at least 900 pages; a document can have at most 800…"
  (counted as 1 of the 5: the model was called).
  (3) Requests 3–5 → 200; the 6th → 429 "Free accounts can make 5 document proposals a day, and today's are used."
  `edge_usage_logs` held exactly 5 rows (units 1) — refused requests are not counted. The account's own REST
  DELETE and PATCH on its rows changed 0 rows, and it stayed blocked afterwards (the cap can't be reset by the user).
- **Cleanup still open:** the test account was signed out everywhere (no live refresh tokens), but deleting it
  timed out through the Supabase MCP tool (deletes don't run from the cloud session; reads/inserts do). Delete it in
  the Supabase dashboard → Authentication → Users → `ps-livecheck-20261015@example.com`; its 5 usage rows go with it
  (`edge_usage_logs_user_id_fkey` is ON DELETE CASCADE). Expected afterwards: 11 users, 40 usage rows.

## Four-step editor and uploaded artwork (2026-11-14; branch `claude/guided-steps-artwork`, not merged)

Production Product Studio (`dove-product-studio`, Vercel) deploys from `main` (09c63c9 on 2026-11-14). This branch
starts there and changes Product Studio only (`product-studio/`); Journal Color Studio files are untouched.

**Four steps.** The editor's existing areas are grouped in the order a product is made, with a step title,
"Step N of 4", a progress bar of the four steps (any step can be opened; steps reached are ticked) and the same
Back / Next on every step (`components/editor/Areas.tsx` `STEPS`, `useStep`, `StepHeader`, `StepFooter`):
1. Product setup: Page setup (product type shown, size, orientation, binding, printer).
2. Pages and content: Pages, Your content, Page layout, Writing, Add to page.
3. Artwork and style: **Artwork** (new) and Style (colors, fonts, covers, background, decorations).
4. Preview and export: Print & export (page check, Print / Save PDF), Advanced.
No control was removed. The step in view and the furthest step reached are remembered per project in this
browser (`dove-product-studio:v1:workflow:<id>`); a new product opens on step 1, one already being made on step 2;
a Custom Page still opens on Add to page. The work itself saves with the project as before.

**Uploaded artwork** (`types/artwork.ts`, `engines/artwork/place.ts`, `engines/artwork/store.ts`,
`primitives/ArtLayer.tsx`, `components/editor/ArtworkPanel.tsx`). Upload PNG, JPG or WebP (checked by its bytes,
up to 40 MB / 12,000 px), then use it as:
- **Cover**: on the chosen cover page(s), to the trim plus the printer's bleed; "Finished cover, as is" (only the
  artwork prints) or "Add title over artwork" (the cover's own title and wording, edited as before, in palette,
  light or dark ink).
- **Page background**: this page only, every page of a kind, or any chosen pages; whole page to the edge, or
  inside the margins (clear of trim and the binding gutter); opacity.
- **Page illustration**: *corner* (over the page, inside the print-safe area; size, nudge, mirrored to the outer
  edge on left-hand pages) or *own area* (a band at the top or bottom: the page's content — lesson text,
  calendars, writing space — is laid out in the room left, and flowing content continues on more pages; this goes
  through `geometryFor` and the flow measurement in `resolve.ts`, so measuring and drawing agree).
- **Art made to run off the page.** When a transparent PNG is added, the edges its design is cut along are
  found (`findCutEdges`: opaque pixels along an edge). A new illustration from art cut along the bottom (and a
  side) is anchored there with "Run off the page edge": flush with the media edge, out into the bleed, so it
  prints to the trimmed edge instead of stopping short inside the margin. Mirrored onto a left-hand page it moves
  to the outer edge and is flipped, so its cut sides still face out. Backgrounds can be mirrored the same way.
Fill-and-crop or show-whole, zoom, position, Replace, Remove; print resolution shown per use (300+ ppi sharp).
**One placement function** feeds the preview, thumbnails and print (`artworkFor`), so they always match.

**Where images are kept.** The project stores only the artwork's id (SHA-256 of the file), name, type and size
plus its placements; the file itself is kept byte for byte (a transparent PNG stays transparent) in this browser's
IndexedDB (`dove-product-studio-artwork`). It survives reopening and reloads on that device. **Online saving
copies the placements but not the image files**: on another device the pages show "Artwork not on this device"
and export names the missing image until it is added again (Replace). Making images follow the project online
needs a Supabase Storage bucket and policies — a schema change that needs Sydni's approval. Deleting a project
doesn't yet delete its images from the device.

**Tests (2026-11-14).** Typecheck clean. Unit: all existing tests unchanged and passing, golden print snapshots
unchanged, plus `tests/artwork.test.tsx` (16): placement math, cover to bleed, background on selected pages,
corner art inside the safe area and mirrored, safe backgrounds clear of the gutter, own-area reflow, save and
reload, old projects unchanged, file reading, and identical images and positions in preview and print.
Browser: `tests/browser/artwork-workflow.browser.ts` (3): steps (Back / Next, jump back, reload) on an existing
saved project; a full-cover JPEG, a WebP background on selected pages and a transparent PNG corner
illustration, reopened and printed — the print tree draws the same images at the same places as the preview and
the PNG is still RGBA; iPhone 390 / 430 with no sideways scroll and 44px touch targets. `tests/browser/areas.ts`
`openArea` now opens the area's step first. Full browser suite on this branch: 165/165 after one existing test
(`cover-divider` "cover surface") was changed to scroll the cover picker into view first: its thumbnails load as
they scroll into view, and the step header now places three of them below the fold (it passes on `main` without
the scroll; real use is unaffected).

**Tried with Sydni's To-Do List "Dots and Stripes" artwork (2026-11-14).** 6 × 9 coil journal, bleed on: cover art
as a full cover with the title over it; the calendar art behind the month; the interior art behind every To Do
page, mirrored on left-hand pages; the transparent corner art on the Notes pages (cut edges found as bottom and
right, so it ran off the page at the outer bottom corner automatically, flipped on left-hand pages). Reopened and
exported to PDF with the same placement. Notes for the art: 1800 × 2700 is 6 × 9 at 300 ppi, but with ⅛" bleed the
page is 6.125 × 9.25, so it prints at about 290 ppi (the studio says "may print a little soft"); 1838 × 2775 px
gives a full 300 ppi with bleed. The calendar art is landscape (11 × 8.5); on a portrait page "Fill and crop" shows
only one corner of it, so use it on landscape monthly pages or choose "Show the whole image".

**Stationery Cover Prompt Generator.** Not in this repository on any branch, not in either Vercel project, and
not in claude.ai artifacts as of 2026-11-14; its source is needed before it can be organized into four screens.

## AI content: research and creative development (assessed 2026-10-15, not built)

Sydni's test: "A homeschool reading log for kids: book, pages read, a favourite part, and a parent check-off",
with "Bible scriptures, character building, the Abeka curriculum for subjects". Phase 8 built the log and put
those words into an intro note: it is built to keep the maker's wording and *not* invent content ("Do not invent
content entries unless they ask you to write content"), and it has no way to look anything up.

**Today's architecture:** one Edge Function call → one structured-output answer (`docSpecSchema.json`: sections,
components, entries; every piece `source: "user" | "suggested"`) → `checkSpec` → review → `projectFromSpec` →
existing engines. Content already has a home: `entries` (one record per day / lesson / book) printed by per-entry
sections, and component text. So content generation needs no layout or pagination change.

**Three modes, smallest extension:**
1. *Structure only* — today's behaviour (default).
2. *Develop original content* — same call and schema; a `mode` field selects a system-prompt variant that writes
   entries and prompts (reflections, Scripture connections, character prompts, activities), all
   `source: "suggested"` and shown as such in review; the maker's own wording still verbatim. Needs: mode picker in
   the describe step, prompt variant, higher output allowance, the existing Scripture / citation flags. Small.
3. *Research and develop* — a separate step *before* the outline: ask for context (grade, subject, tradition /
   translation), search grounded sources (provider web search with citations, e.g. OpenAI Responses API
   `web_search`, or a search API), return a **content proposal**: topics / findings each with its source URL
   (*verified*) or marked *AI suggestion*; the maker reviews, removes, edits, then the outline is built from the
   approved proposal with the same schema plus an optional `sources` list and a per-item `basis`
   (`user | suggested | sourced` + source ids) — backward compatible. Rules: never claim official curriculum
   alignment or endorsement without evidence (say "inspired by publicly available descriptions of …"); no
   reproduction of proprietary curriculum text (topics and summaries only, short attributed quotes at most);
   Scripture as references, with text only from public-domain translations (e.g. KJV) or the maker's own;
   research results kept separate from layout. Medium–large: new review screen, sources UI, schema addition,
   multi-step server flow (may need an async job pattern if it runs longer than the function's time limit),
   tests with recorded research answers.

**Cost:** structure ≈ today's per-request tokens; develop content several times more output; research adds search
calls (per-call fees plus the pages read) and usually a second model call — several times a structure request.
Count research as more than one unit of the daily allowance, and treat it as a paid-tier feature.

**Where it belongs (recommendation):** mode 2 as a small **Phase 8.1** right after Phase 8 merges (same pipeline,
no new dependency; about a short focused round of work). Mode 3 as its own phase **after Phase 9**, alongside the
paid tier (research costs money; needs entitlements, a search provider decision, and the sources review UI).
Phase 9 (Guided Design Builder) is unaffected if mode 3 waits; doing mode 3 first would push Phase 9 back by the
whole research phase. Requirements Assistant moves after research.

## Business direction

- AI generation will become a paid feature. Free accounts keep a small allowance (about 5 proposals a day or
  fewer); paid accounts get more. Not built yet: billing, how a paid plan is granted (Stripe or manual), the paid
  daily number, and showing remaining uses in the app. The plan must be server-controlled (`app_metadata`), never
  `user_metadata`.

## Testing

```
cd product-studio
./node_modules/.bin/tsc --noEmit -p .
npx vitest run                                   # unit (golden snapshots included)
npx vite build && npx vitest run -c vitest.browser.config.ts   # browser; needs Chromium + internet fonts
```
In the cloud sandbox set `CHROMIUM_PATH=/opt/pw-browsers/chromium-1194/chrome-linux/chrome`; font-dependent export
tests fail there (see above). Recommendation: self-host the studio fonts so export never depends on Google Fonts
(also protects users who print offline). The cloud sandbox's Chromium also stalls on Google font files through
the proxy; routing font requests through Playwright (`route.fetch`) made all 162 browser tests pass there.

## Printing notes

- Sydni's printer: Epson EcoTank ET-2980. Gold prints true with the paper gold (#AB9230 for the Dove gold #E6A742),
  confirmed 2026-10-15 — no further color adjustment needed. Print settings: Epson driver (not AirPrint), High
  quality, EPSON Color Controls.

## Leopard rosettes + tinted cheetah (2026-12-30, preview branch `claude/palette-recolors-pages`)

Sydni found her Canva cheetah print looked odd once recolored, so the palette option now uses an original leopard
print drawn from scratch (`product-studio/tools/build_leopard_patterns.py`, seeded). She chose three variants (3, 4 and 5):
Background → Animal print → **Leopard** (fewer little dots), **Leopard, large**, **Leopard, small**. Each one has a
**Look** switch: Black + color (the default: black rings with the palette's title color inside), Black + white, or Tonal.
Rings are deepened toward black (`leopardTones`). **Your cheetah print** (her Canva print) shows in its own colors by default,
with a **Colors: As designed / Tinted** switch (`artColors: "palette"`, a soft tint of the title color, `tintedCheetah`), which
she asked to keep. On the Neutral Cheetah Luxe cover, "Cheetah print colors: My palette" now draws the leopard
(`leopardPaletteArt.ts`, the small sheet's top-left 640 px). As designed is unchanged. Preview only: not merged, not live.
