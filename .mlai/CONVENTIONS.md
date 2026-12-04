# Conventions

## Guards (added after a mistake repeated)
- Every link added to the site must point to a page that exists in the build.
- Every admin console page calls `await requireAdminPage("<path>")` as its first statement, with `<path>` added to `ADMIN_PAGE_GUARDS` in `src/lib/rbac/admin-pages.ts` using the same permission as its `ADMIN_NAV` entry. A page without it fails `src/lib/rbac/admin-pages.test.ts`.
- Before calling UI work done, render it in the browser at 390px and 1280px and check overflow, clipped text, overlap and contrast.
- Report a test, build or fix as passing only after running it in the same task; quote the command and its result, and write "Not verified:" otherwise.
- Before finishing, stop the servers and background commands you started; long-lived work goes in a job or the preview.

## Console lists (added with the table/filter upgrade)
- Filtering, sorting and paging live in the URL, never in client state: server pages read `searchParams`, build hrefs with a small `hrefFor(patch)` helper, and render `FilterTabs`, `<DataTable sort={...}>` and `PaginationLinks` from `src/components/ui`.
- `DataTable` is a server component (cells are functions, so it cannot become a client component). Sorting is done by the page and each sortable header is a real link carrying `aria-sort`.
- `PaginationLinks` is server-safe; `Pagination` (the older callback component) is client-only and only usable inside client views.
- Colours come from the semantic tokens in `src/app/globals.css` (`bg-surface`, `text-text`, `text-muted`, `border-border`, `accent`, `accent-fg`, `accent-soft`), never `text-ink-400` on small text — that combination fails AA.
- Never report success while a current check fails; name the failing check in the final message.

## Site editor (added with the copy/block upgrade)
- A public string becomes editable only when it has an entry in `CONTENT_FIELDS` (`src/lib/services/site-content.ts`) and is rendered through `<SiteCopy contentKey fallback as multiline />` (`src/components/public/site-copy.tsx`). A key that is not registered is dropped on save.
- `SiteCopy` resolves published copy server-side; `getSiteContent()` is wrapped in React `cache()` so a page with a hundred strings still makes one query per render.
- `BLOCK_KINDS` and `BLOCK_HINTS` live in `src/lib/site-blocks.ts` (no server imports) because the editor is a client component; importing them from the service breaks the build with `next/headers`.
- To hide a page section, add it to `SECTION_CATALOGUE` and gate the markup: `<Section show={show("id")}>` or `hidden={!show("id")}` with `getHiddenSections()` + `isSectionVisible(hidden, page, id)`.
- Every page listed in `BLOCK_PAGES` must render `<PageBlocks page="..." />`, otherwise blocks added there silently disappear.
