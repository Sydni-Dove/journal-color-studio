# Product Studio simplification: capability map (Phase 1)

Status: **approved by Sydni on 2027-01-02** ("Bubble lettering and fit art relate to fonts" / "Yes to everything else"). Branch `claude/ux-simplify-map` (this document only).
Source read: `main` at d9e73e1 (palette, leopard and cheetah work live). The Dec 31 date write-in setting is on its own
preview branch and is mapped here as well.

Rule for this map: every capability the app has today gets a new home. Nothing is removed. Items marked
**DECIDE** need a choice from Sydni before Phase 2; they are collected in section 9.

Assumptions (correct me if wrong):
- The palette "Burgundy #630000, Charcoal #1B1717, Off-white #FDFDFD, Soft Taupe #E7DFD3, no pink" is for the
  **studio's own screens**. Product palettes stay as they are, including Dove Blush and the pink leopard looks.
- "Projects migrate unchanged" means that no saved project, coloring book, cover collection or prompt changes shape.
  The redesign only moves controls. The same rule held for the Dec 11 editor reorganisation (`docs/editor-inventory.md`).

---

## 1. Home

| Capability today | Where today | New home |
| --- | --- | --- |
| New product | Top bar "New product", welcome card "Start a new product", Quick start "Start a new product", 11 "What would you like to create?" cards, "More product types" cards | **One "New product" button** → Create step 1 (all 11 types listed there) |
| Browse starter templates | Welcome card, Quick start | Create step 2 (templates, recommended first) |
| Daily planner shortcut, "Build a book" shortcut | Quick start | Create step 1 → Planner → step 2 (recommended template first) |
| Continue working (4 most recent) | "Continue working" section | **Continue working** (unchanged) |
| Open the last project | Quick start | Continue working (first card) |
| All projects list with Open, Duplicate, Duplicate as a design option, Delete | "All projects · N" | **My products**, with search, type filter and sort. Open on the card; Duplicate, Duplicate as a new look, Archive and **Delete in a "…" menu** |
| Coloring books list (Open only on home) | "Coloring books" section; delete only inside Coloring Book → My coloring books | **My products**, type "Coloring book", same "…" menu with Archive and Delete |
| Cover Studio saved collections (open, delete) | Inside Cover Studio only | **My products**, type "Cover set" |
| Generate with AI | Top bar button, Advanced tools "Turn a document into pages" | **AI and prompts** → "Make pages from my document" |
| Cover Studio | Top bar button, "Book Cover" card, Advanced tools "Cover art and illustration prompts" | Create step 1 "Book cover"; its prompts also listed in **AI and prompts** |
| My Prompts | Top bar button | **AI and prompts** → "My saved prompts" |
| Online saving: sign in, sign out, status, try again | Account card on home | Account menu (top right of Home), status shown in the editor's top bar as now |
| "Product Studio was updated, Reload" banner | Top of every screen | Unchanged (top of every screen) |
| Notices: changed on another device or tab, kept both, deleted elsewhere | Banner | Unchanged; also listed in the product's version history (section 8) |
| Version number (`Version {build}`) | Under the home title | Account menu → **About this version** (off the home screen) |
| "How the studio works", "Your studio is ready" | Home text | Shown only when My products is empty (first-run help) |
| Children's Storybook "Coming next" teaser | Create card | Removed as a teaser (it is not a capability yet). Shows up in Create step 1 when it ships |
| The Feeler Journal "(Prototype 3)" | Create card | Create step 1 "The Feeler Journal", without "Prototype 3" |
| Recent exports | Does not exist | **New.** A list of this device's last exports (name, kind, date; re-open the export settings). No files are stored; see section 8 |

## 2. Create (today: a 6-step page with two paths; new: 4 steps)

| Capability today | Where today | New step |
| --- | --- | --- |
| Product type (planner, journal, workbook, worksheet / activity book, notepad, custom, stationery, cards…) | Step "1 · Product", home cards | **1 · What are you making** |
| Coloring Book, Book Cover, Feeler Journal, Bubble Lettering, Fit Art to Page | Home cards that open separate studios | **1 · What are you making**. Each opens its own guided flow as today; Bubble Lettering and Fit Art are grouped as "Lettering and art" |
| Starter templates; book templates (`BookTemplates`); "Build your own"; Choose layout; Start with | "Starter templates" and "Build your own" sections | **2 · Template**, recommended first, "Start blank" last |
| Year, week start, how many pages or copies, undated count | Step "4 · …" (changes by type) | **2 · Template**, under "Options for this template" (collapsed, recommended values filled in) |
| Page size, custom width and height, unit, orientation | Step "2 · Page size & orientation" | **3 · Size and print preset**: the size as cards; custom size, orientation, binding, printer and sheets per pad under "Details" (collapsed) |
| Binding, printer, sheets per pad, "Not enough room at this size" warning | Step "3 · Binding & printing" | **3 · Size and print preset**, "Details"; the warning stays beside the size |
| Look: colors and heading font | Step "5 · Look" | Recommended default applied at create; changed any time in **Design**. Create shows the look on the preview only |
| Project name | Step "6 · Name & create" | **4 · Name** |
| Everything above is editable after creating | Editor | Editor (section 3): size and printing under Pages → Size and printing; look under Design |

AI path ("Describe your document" → "Review the outline" → Create): unchanged inside **AI and prompts → Make pages
from my document**. The translation for Scripture the AI writes, page size, binding, orientation, outline edits
(move, remove, repeats, own wording) and document upload all stay. No Scripture or content is invented: the AI
flow keeps today's rules.

## 3. Product editor (today: 3 tabs with 10 areas; new: left Pages · Content · Design · Assets · Check)

Top bar: **save status, Undo, Redo, Preview, Export** (today: back, name, save status, undo/redo, page-check
badge, Export). The page-check badge moves into **Check** and shows as a count on that item.

| Capability today (area → section) | New home | Basics or Advanced |
| --- | --- | --- |
| Page list: pages builder, add or remove page types, dividers, saved page designs, order and repeats, how often, copies, page order | **Pages** | Basics |
| Planner setup: Dated / Undated, undated count, week start, six-row months | **Pages** → "Dates" | Basics (six-row months: Advanced) |
| Size, binding and printer: size, custom size, orientation, binding, bound edge, printer, bleed, both sides, sheets per pad, custom margins | **Pages** → "Size and printing" (bottom) | Size: Basics; the rest: Advanced |
| Page browser: browse, jump to, show, move a spread earlier or later | Center, under the page (as now) | Basics |
| Your content: lists, entries, import, fields, devotional design | **Content** | Basics; fields and import: Advanced |
| Page layout for the page in view (`ThisPagePanel`): page type, layout, Customize this page, how often, copies, side, page title | **Right panel** (selected page) | Basics |
| Page options: date position, schedule times, page numbers, footer, top border, margin shade, facing pages, filler pages, monthly calendar, orientation by section | **Right panel** → "Page options" | Advanced |
| Spacing; Titles and labels (wording) | **Right panel** → "Text and spacing" | Advanced |
| Writing space: line style, writing lines, tables, sections per day, lines per day, Date write-in lines (preview branch) | **Right panel** → "Writing space" | Basics: line style, date lines; rest Advanced |
| Add to page: Page Composer sections, "What's on this page?", list sections, extra sections, sidebar, daily sections | **Right panel** → "On this page" | Basics |
| Card sheets, list pages, stationery recipes | **Right panel** (they are the page in view) | Basics |
| Duplicate page | Right panel header and the page's menu in Pages | Basics |
| Dividers: design of the divider in view | **Right panel** when a divider is selected | Basics |
| Colors: palette, arrangements, swap, paper, fine-tune, line strength, reset; palette follows the book; Cheetah Luxe brings its palette | **Design** → "Colors" | Palette, arrangement, paper: Basics; fine-tune: Advanced |
| Fonts: pairings, fonts, text sizes | **Design** → "Fonts and lettering" | Pairings: Basics; sizes: Advanced |
| Design presets | **Design**, top ("Start from a ready-made design") | Basics |
| Saved looks: show, rename, delete, save current look; the "showing a look" banner | **Design** → "Looks" | Basics |
| Cover design, Cheetah Luxe cover, cheetah print colors, cover wording and fonts | **Design** → "Cover" | Basics; fine-tune: Advanced |
| Background (marble, watercolor, stripes, solid, animal prints, leopard looks, tinted cheetah) | **Design** → "Background" | Basics |
| Decorations (florals, line art, placement, corners, size, strength, colors) | **Design** → "Decorations" | Basics; fine placement: Advanced |
| Your own artwork: upload, use as cover, background or illustration, fit, crop, position, size, opacity, pages, replace, remove | **Assets** | Basics |
| Bubble Lettering and Fit Art to Page | **Design** → "Fonts and lettering" (decided: they relate to fonts) | Basics |
| Coloring-book characters | **Assets** → "Characters" (coloring books) | Basics |
| Page check: issues on this page and elsewhere, explanation of what is checked | **Check** | Basics, in plain English with **Fix** buttons where a fix exists |
| Layout suggestions (`LayoutAssistant`) | **Check**, as Fix buttons | Basics |
| Scripture permissions | **Check** (must be done before export) | Basics |
| Where titles and headings sit; book outline | **Check** → Advanced | Advanced |
| Developer: page guides, exact measurements | **Check** → Advanced ("Show guides" also in Preview) | Advanced |
| Print / Save PDF dialog | **Export** (top bar) → cards (section 5) | Basics |

Bulk edits (new behavior, no capability moves): any change that applies to more than the selected page
(palette, fonts, writing space, page options, date lines, background, decorations) asks **"Apply to: this page /
all N pages of this kind / whole book"**, shows the affected page count, and **skips pages changed by hand**
("Customize this page", composed pages, per-page overrides). It lists what was skipped and offers to include
them. A **restore point** is saved first (section 8).

## 4. AI and prompts (one entry, named by outcome)

| Capability today | Where today | New home (AI and prompts) |
| --- | --- | --- |
| Turn a document or idea into pages (AI document wizard) | Home "Generate with AI", Advanced tools | **Make pages from my document** |
| Cover prompts: artwork only or complete concept, production specs, spine, art direction, audience, products in the set, interior characters, character sheet without scenes, copy prompt, copy specs, download brief, duplicate and recolor, export collection JSON | Cover Studio | **Cover and illustration prompts** (Cover Studio, unchanged inside) |
| Coloring-book art prompts: character prompt, artwork instructions per page, cover instructions | Inside the Coloring Book steps | Stay in the coloring-book flow; also listed under **My saved prompts** (as today) |
| Art prompt in Fit Art | Fit Art step 1 | Stays in Fit Art; listed under My saved prompts |
| My Prompts: all prompts by book and collection, "Which prompts" filter, copy all, download, clear this list | Home "My Prompts" | **My saved prompts** |
| Sign in to use AI | AI wizard | Unchanged (same account as online saving) |

## 5. Finish: Check, then Export cards

| Capability today | New card or place |
| --- | --- |
| Print now; Download PDF (print shop 300 dpi / standard 150 dpi) | **Print-ready PDF** (print shop, 300 dpi, default) · **Smaller PDF to share or print at home** (150 dpi) · **Print now** |
| What to export: whole product, current page, page range, portrait or landscape pages | On every card: "Pages: whole book" with "Change" (collapsed) |
| Paper for home printing (Letter, A4, PDF page size), designs per sheet (one or two, actual size), trim marks | **Print at home** card → "Details" (collapsed) |
| Retry loading fonts | Shown on the card only when fonts failed (as now) |
| Save private project file | **Project file (backup)** card |
| Private agent export preview | **Project file** card → technical details (collapsed) |
| Coloring book: print-ready interior, printable digital PDF, front cover PDF | Same three cards in the coloring-book Export |
| Lettering SVG, respaced PNG; Cover brief download; collection JSON | Stay in their tools (section 6); listed as exports there |
| Technical details (dpi, bleed, spine, color notes) | "Technical details" (collapsed) on each card |

## 6. Separate studios (each keeps its guided flow; only entry points and words change)

| Studio | Today | New entry and changes |
| --- | --- | --- |
| **Coloring Book**: setup (title, age, verses, translation, page content presets, printing), My Characters, pages (called "scenes"), cover, preview and export, continue from Cover Studio | Home card; its own list | Create step 1; listed in My products. Left steps follow the editor: **Pages** (today "scenes"), **Content** (verses, text), **Design** (cover), **Assets** (characters), **Check** / **Export**. Words: "pages", not "scenes" |
| **Cover Studio** (Book cover, cover sets) | Home card and button | Create step 1 "Book cover"; AI and prompts; sets in My products |
| **Bubble Lettering**: copy a style from an image, settings, words, put on a page, SVG and PNG download, saved lettering styles | Home card | Design → Fonts and lettering in any product; on its own from New product → "Lettering and art" |
| **Fit Art to Page**: upload art, page size, margins, bleed, guides, redraw border, put on a page | Home card | Design → Fonts and lettering in any product; on its own from New product → "Lettering and art" |
| **The Feeler Journal**: sizes, entry count, print, remove the pack from this device | Home card "(Prototype 3)" | Create step 1; "Prototype 3" removed from its screens |

## 7. Plain words (wording only; stored data unchanged)

| Today | New |
| --- | --- |
| scenes (coloring book) | pages |
| design option, saved look, variant | look |
| Original design | Main look |
| recipe, layout id, spread part (anywhere they show) | page type, two-page spread |
| Developer: page guides / exact measurements | Show page guides / Exact measurements (under Advanced) |

## 8. Safety

| Target | Today | Plan |
| --- | --- | --- |
| Autosave status | Top bar: "Saving…", "Saved online 2:41 pm", offline and retry states | Kept as is |
| Version history | None (only undo in this tab; conflict copies when two devices edit) | **New.** Restore points kept on this device (and online when signed in): made before bulk changes, before export, and on request. List with time and reason; "Restore" makes the restore point the current version and keeps the replaced one as a restore point too |
| Restore point before bulk change or export | None | **New**, automatic (see above) |
| Archive before delete | Delete with a confirm ("cannot be undone") | **New.** Archive hides a product from My products (filter "Archived"); Delete only in the "…" menu and only asks to confirm. Stored as a flag; projects otherwise unchanged |
| View-only mode | None | **New.** "View only" switch in the top bar: preview, page browser, Check and Export work; editing controls are disabled |
| Deep links | None (the open area is remembered per project in this browser) | **New.** The address reflects product, area and page (e.g. `#/p/<id>/design/background?page=12`) so a link or reload opens the same place |
| Cross-device and cross-tab conflict copies | Kept both, with a notice | Kept as is; the notice links to the copy |

## 9. Decisions (answered 2027-01-02)

Answers: 1 Looks + Version history; 2 Lettering and Fit Art go under Design → Fonts and lettering (Sydni: "relate to fonts"), and stay available on their own from New product; 3, 4, 5 as suggested; the studio palette is for the studio's own screens.

The questions as asked:

1. **"Version" means two things.** The brief asks for "version, not design option", and also for "version history".
   Today "design options" (saved looks: same pages, different colors and decoration) and the new history of
   restore points would both be called versions. Suggestion: saved looks become **"Looks"** (the editor already
   says "saved look"), and history stays **"Version history"**. Or keep "versions" for looks and call the
   history **"Restore points"**.
2. **Bubble Lettering and Fit Art to Page work without a product.** They download SVG or PNG, or make a page
   from nothing. Suggestion: keep both as types in Create step 1 ("Lettering" and "Fit art to a page", for the
   files on their own), **and** add them to the editor's **Assets** ("Add lettering", "Fit art to a page") for
   putting them on a page of the open product.
3. **Cover Studio sets** (a cover with coordinated products and characters) are saved items that are not
   products. Suggestion: list them in **My products** as type "Cover set", with the same menu (Archive, Delete),
   and open them in Cover Studio.
4. **Look at create.** The brief's 4 steps have no look step. Suggestion: apply the recommended look (or the
   template's own) and show it in the preview at step 4, so the look is changed later in Design.
5. **Year, week start and page count** are not one of the 4 steps. Suggestion: put them under the template,
   collapsed, with recommended values, as in section 2.

Everything else in sections 1 to 8 has a home. When these five are answered, Phase 2 builds on a preview
branch only. Nothing is merged, published, deleted or exported without approval.

## 10. Sydni's notes on the stage 1–2 preview (2027-01-02)

Her words: "The color of the decor at the top or behind the text or wherever else should change when I set the pallets
for the interior and cover. And interior stuff should all be together. U have artwork with color"

What the code does today (why some decor keeps its own color):
- There is **one palette** for the whole product. The cover has no palette of its own.
- Cover designs from the design library are shown **"as designed" by default** (CoverDividerControls "Artwork colors":
  its own colors unless switched to the product palette).
- Florals can be set to **"original"** colors; animal prints have an "as designed" option; uploaded artwork always keeps
  its own colors.
- The decoration color follows the title color only when the palette itself was designed that way (`followDecor`).
- The editor puts **backgrounds and decorations (interior) in "Cover and artwork"**, away from "Colors and fonts".

Her answer (2027-01-02): "The color palette should affect the entire product." **One palette, no separate cover palette.**

Change for stage 3 (Design in the editor):
- **Design → Colors** (one palette for the whole product): it drives the interior and the cover, including the decor at
  the top of pages, banners and shapes behind text, backgrounds, decorations and cover artwork.
- **Design → Interior**: fonts, background, decorations, banners and shapes behind text, all in one place.
- **Design → Cover**: cover design and cover artwork, following the same palette.
- Cover designs, florals and animal prints chosen from now on start in the palette's colors. "As designed / original
  colors" stays as a choice on each (nothing removed), but is no longer the default.
- Stored data: unchanged. A cover or print already saved "as designed" keeps that choice until it is changed.
