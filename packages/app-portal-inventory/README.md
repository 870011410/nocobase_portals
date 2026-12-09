# Inventory

Business portal / 业务门户: `@nocobase/app-portal-inventory`.

Edit titles and descriptions in package.json under nocobase.title and nocobase.description. The optional nocobase.portal.key sets the URL segment. Keep the key stable after publishing.

Owns its Layout (`client/layout.tsx`, built on `PortalLayout`), page routes (`client/routes.ts`, built on `definePortalRoutes`), logo, locales and registration. Add server routes under `server/routes.ts` with `definePortalApiRoutes` when needed.
门户拥有独立 Layout（基于 `PortalLayout`）、页面路由（基于 `definePortalRoutes`）、Logo、语言资源和注册逻辑；需要业务接口时再新增 `server/routes.ts`。

Enable it in Portal management after database initialization; generated portals start disabled.
初始化数据库后在门户管理启用；生成的门户默认停用。

This portal currently exposes only its Overview home page and declares no server routes or business tables.

Run checks from the App root: `pnpm --filter @nocobase/app-portal-inventory check`.
