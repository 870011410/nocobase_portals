# Sales portal

Sales appears under My portals at `/portals/sales`. It starts installed on a
fresh database. Administrators can manage it through Portal management.

Assign portal entry, Overview and the appropriate sales actions to individual
users through Roles and permissions and Users. The portal API lives under
`/api/portals/sales`. Business tables and optional sample data live in the host
application so sales records remain available after reinstalling the portal.

Run `pnpm --filter @nocobase/app-portal-sales typecheck` from the app root.
