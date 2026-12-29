# DoctorX

DoctorX is the product name people see; `docbook` is the code name (repository, `@docbook/*` packages, env variables, cookies, theme ids). Write DoctorX in any text a person can read.

pnpm monorepo: web app `apps/web` (Next.js), mobile app `apps/mobile` (Expo), workers `workers`, business rules `packages/business-logic`, database `packages/database` (Prisma), translations `packages/i18n`, typed API client `packages/api-client`.

## Project rules

1. **Keep API.md and FEATURES.md current.** Any PR that adds, changes or removes an endpoint or a user-facing feature:
   - updates `FEATURES.md` (row with web path, mobile screen, main API path, plan/PR);
   - runs `pnpm -s api:catalog`, which refreshes `docs/API_REFERENCE.md`, the index block in `API.md` and `packages/validation/src/api-catalog.generated.ts` (a test fails if any is stale);
   - updates the hand-written part of `API.md` when authentication or API conventions change.
2. **Every deployment bumps the version.** Web: `apps/web/package.json`. Mobile: `apps/mobile/app.json` (`version` and `android.versionCode`) and `apps/mobile/package.json`.
3. **All displayed dates are dd/mm/yyyy.** Days follow India time (IST).
4. **Design:** calm, friendly medical look; colourful small components; an icon beside the text in cards; dropdowns built from data, not hard-coded; compact layouts. Follow the 7 colour themes (DoctorX Teal is the default) and dark mode on both web and mobile.
5. **Every table and data list has search, export, pages and column choice.** On the web use `DataList` (`apps/web/src/components/ui/data-list/data-list.tsx`) for lists loaded whole, or `DataTable` (`apps/web/src/components/ui/data-table/DataTable.tsx`) for lists paged on the server. Short dashboard previews with a "See all" link are the exception.
