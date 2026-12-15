-- Applied 2026-12-15 to the live project, with Sydni's approval (REMEMBER refinement brief, section 1).
-- REMEMBER memorial entries and books saved online. Additive: the allowed kinds only grow; every existing row stays
-- valid; the owner-only row level security policies (read own / add own / change own) are unchanged and cover the
-- new kinds. Pictures, documents and original audio go in the existing private bucket product-studio-artwork under
-- <account id>/<content id>, readable and writable only by that account.
alter table public.product_studio_items drop constraint product_studio_items_kind_check;
alter table public.product_studio_items add constraint product_studio_items_kind_check
  check (kind in ('cover-draft', 'cover-collection', 'coloring-book', 'remember-entry', 'remember-book'));
