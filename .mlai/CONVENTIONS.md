# Conventions

## Guards (added after a mistake repeated)
- Every link added to the site must point to a page that exists in the build.
- Every admin console page calls `await requireAdminPage("<path>")` as its first statement, with `<path>` added to `ADMIN_PAGE_GUARDS` in `src/lib/rbac/admin-pages.ts` using the same permission as its `ADMIN_NAV` entry. A page without it fails `src/lib/rbac/__tests__/admin-pages.test.ts`.
- Before calling UI work done, render it in the browser at 390px and 1280px and check overflow, clipped text, overlap and contrast.
- Report a test, build or fix as passing only after running it in the same task; quote the command and its result, and write "Not verified:" otherwise.
- Before finishing, stop the servers and background commands you started; long-lived work goes in a job or the preview.
