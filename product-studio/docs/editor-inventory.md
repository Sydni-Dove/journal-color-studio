# Editor feature inventory: before and after

Sydni, Dec 11, 2026: "I don't know where things are and it's not intuitive." This is every panel and control in
the product editor (`src/components/editor/Editor.tsx`, `Areas.tsx`, `DesignPanels.tsx` and the panels they use),
where it lived in the four-step wizard, and where it lives now. Nothing was removed. Saved project data is unchanged:
no field was added, renamed or moved in the project JSON.

## The new layout in one look

Three tabs, always visible (a bar along the bottom of the screen on a phone). Any tab can be opened at any time;
there is no Next button and no forced order. Each tab lists its areas with a one-line summary for this product.

| Tab | Areas (in order) |
| --- | --- |
| **Pages** | Page list · Your content · Page layout · Writing space · Add to page · Size, binding and printer |
| **Design** | Colors and fonts · Cover and artwork |
| **Export** | Check and print (opens directly) · Advanced |

Every section heading carries a **scope label** saying what it changes: "Whole product", "All pages",
"All pages of each kind", "Every table", "This page", "This page, all 12 copies", "Cover only", "End cover only",
"This saved look", "This list", "Original design", "Where you place it", "Preview only".

When a **saved look** is showing, a banner at the top of Design says so, with a "Showing" menu and
"Show Original design". Colors, Background and Decorations then say "This saved look".

## Before → after, control by control

"Before" is the wizard on `main` (Areas.tsx `STEPS`): 1 Product setup, 2 Artwork and style, 3 Pages and content,
4 Preview and export.

### Top bar (always visible)

| Control | Before | After |
| --- | --- | --- |
| ‹ Projects (back) | Top bar | Top bar (unchanged) |
| Project name | Top bar | Top bar (unchanged) |
| Save status | "Saved" / "Saving…" / "Save failed (storage full?)" + "· Saved online" | Specific: "Saving…", "Saved online 2:41 pm", "Saved on this device 2:41 pm", "Saved on this device. Saving online…", "Not saved online: offline. Retrying when you're back online.", "Not saved online. Kept on this device." A tooltip explains each. When offline or failed it is a button: **Try again**. |
| Undo / Redo | Top bar | Top bar (unchanged) |
| Page check badge | "Page OK" / "N to fix" / "N to check" | "No problems on this page" / "N to fix on this page" / "N to check on this page". Tooltip and Export → Check and print explain what is checked. Tapping it opens Export → Check and print. |
| Export button | Top bar | Top bar (unchanged) |
| Step header (1–4) and Back / Next footer | Panel top and bottom | **Removed**, replaced by the three tabs. |

### Step 1 "Product setup" → Pages → Size, binding and printer

| Control | Panel | Scope label |
| --- | --- | --- |
| Page size (after trimming), custom width / height / unit, Orientation | `ProductPanel` "Size" | Whole product |
| Binding, bound edge, Printer, Extend background past the cut edge, Printed on both sides, Sheets per pad, Custom margins (advanced) | `ProductionPanel` "Binding & printing" | Whole product |

A brand-new product still opens here first. A product already being made opens on the Pages tab's list.

### Step 3 "Pages and content" → Pages tab

| Control | Before (area) | After (area) | Scope label |
| --- | --- | --- | --- |
| Planner setup: dates, undated count, week start, six-row months | Pages | Pages → Page list | Whole product |
| Pages builder (add/remove page types, dividers, saved page designs) | Pages | Pages → Page list | (whole product) |
| Order & repeats (book structure) | Pages | Pages → Page list | Whole product |
| Pages list for flat recipes (title, how often, copies, page order) | Pages | Pages → Page list | Whole product |
| Your content: lists, entries, import, fields, devotional design | Your content | Pages → Your content | This list / Whole product |
| This page: page type, layout, Customize this page, how often, copies, side, page title | Page layout | Pages → Page layout (`ThisPagePanel`) | This page, or "This page, all N copies" |
| Cover and divider design for the page in view | Page layout | **Covers:** Design → Cover and artwork (the Page layout area shows **Edit the cover**). **Dividers:** still in Page layout. | Cover only / This page |
| Page title (lined and notes pages) | Page layout | Pages → Page layout | Lined and notes pages |
| Page options (date position, schedule times, page numbers, footer, top border, margin shade, facing pages, filler pages, monthly calendar, orientation by section) | Page layout | Pages → Page layout | All pages of each kind |
| Spacing | Page layout | Pages → Page layout | All pages |
| Titles & labels (wording) | Page layout | Pages → Page layout | All pages |
| Writing lines / Line style | Writing | Pages → Writing space | All pages |
| Tables | Writing | Pages → Writing space | Every table |
| Writing space (sections per day, lines per day) | Writing | Pages → Writing space | All pages of each kind |
| Sections of a custom / guided page (Page Composer) | Add to page | Pages → Add to page | This page |
| What's on this page? (stationery recipes) | Add to page | Pages → Add to page | Every page of this type |
| List sections, lines and checkboxes | Add to page | Pages → Add to page | All list pages |
| Extra sections (sidebar, daily sections, **Date and day write-in lines** incl. "Day label look: Same as Date") | Add to page | Pages → Add to page | All pages of each kind; the date-line group says "All daily pages" |
| Duplicate page | Page layout, Writing, Add to page headings | Same places (unchanged) | |

### Step 2 "Artwork and style" → Design tab

| Control | Before (area) | After (area) | Scope label |
| --- | --- | --- | --- |
| Design presets | Style | Design → Colors and fonts | Original design |
| Colors: palette, arrangements, swap within palette, paper, fine-tune, writing-line strength, reset | Style | Design → Colors and fonts | All pages, or This saved look |
| Typography: pairings, fonts, text sizes | Style | Design → Colors and fonts | All pages |
| Saved looks: showing, rename, delete, save current look | Style | Design → Colors and fonts (and the banner at the top of Design) | Whole product |
| **Cover design**: picture, artwork colors, cover color, wording color, text panel, wording, cover title, title font, subtitle, quote, small line, alignment, position, decorative elements, fit, fine-tune | Pages and content → Page layout (only while the cover was the page in view) | **Design → Cover and artwork** (always; "Which cover" picks front or end cover; "Show the cover in the preview") | Cover only / End cover only |
| Your own artwork: upload, use as cover / page background / illustration, fit, crop, position, size, opacity, pages, replace, remove | Artwork | Design → Cover and artwork | Where you place it |
| Background (marble, watercolor, stripes, solid; placement, strength, colors, "Use its own colors") | Style | Design → Cover and artwork | All pages, or This saved look |
| Decorations (florals, line art; placement, corners, edge, size, strength, colors, fine placement) | Style | Design → Cover and artwork | All pages, or This saved look |

### Step 4 "Preview and export" → Export tab

| Control | Before | After | Scope label |
| --- | --- | --- | --- |
| Scripture permissions | Print & export | Export → Check and print | |
| Print / Save PDF… | Print & export (and the step footer) | Export → Check and print, and the top bar's Export | |
| Layout suggestions | Print & export | Export → Check and print | |
| Page check (issues on this page and elsewhere) | Print & export | Export → Check and print, with the explanation of what is checked | This page |
| Where titles and headings sit | Advanced | Export → Advanced | All pages |
| Book outline | Advanced | Export → Advanced | Whole product |
| Developer: page guides | Advanced | Export → Advanced | Preview only |
| Developer: exact measurements | Advanced | Export → Advanced | |

## Saved looks and the palette (the fix)

A saved look stores its own colors (`variants[].overrides.colors`, usually every color of its palette), and those
win over the Original design (`applyVariant` in `engines/document/resolve.ts`). Picking a palette used to change
only the Original design, so with a look showing nothing changed on screen.

Now (`engines/document/lookColors.ts`):
- While a look is showing, Colors says so and asks where a new palette goes: **This saved look** (default) or
  **Original design**.
- "This saved look" replaces that look's color overrides with the new palette's colors. The Original design and
  other looks are untouched.
- "Original design" changes the Original design's palette and switches the preview to the Original design, so the
  change is visible. The look keeps its colors.
- Arrangements, Paper and "Reset to its palette" follow the look being shown.
- No look is deleted, and the stored shape is the same (`overrides.colors` was already a partial color map).

## Unchanged on purpose

- The project JSON: no new fields. The tab and area in view are remembered per project in this browser only
  (`localStorage` key `dove-product-studio:v1:editor-view:<id>`), like the old step memory.
- Cover Studio and the Coloring Book keep their own step headers (`Steps.tsx`); only the product editor changed.
