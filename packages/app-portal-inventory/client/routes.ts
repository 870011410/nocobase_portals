import type {
  AppClientRouteContribution,
  AppClientRouteComponentLoader,
} from '@nocobase/app-client/plugins';
import { Boxes, Warehouse } from 'lucide-react';
import { definePortalRoutes } from '@nocobase/app-plugin-multi-portal/client/routes';
import manifest from '../package.json' with { type: 'json' };

/**
 * The portal's pages, written like defineAppRoutes pages with paths relative to the portal's address: '' is its home
 * page. `navigation` puts a page in the portal's navigation. Each page gets its own grant on the role's Multi-portal
 * tab, keyed by `name`; `group` shares one grant between pages, `access: 'own'` gives a child page its own, and
 * `authz: 'skip'` opens a page to everyone who can enter the portal. Renaming `name` or `group` drops the grants
 * roles already hold.
 */
export default function routes(
  warehouses: AppClientRouteComponentLoader,
  suppliers: AppClientRouteComponentLoader,
  detail: AppClientRouteComponentLoader,
): AppClientRouteContribution {
  return definePortalRoutes({
    manifest,
    layout: () => import('./layout.js'),
    routes: [
      {
        name: 'overview',
        path: '',
        navigation: { title: 'overview', icon: Warehouse },
        breadcrumb: { title: 'overview' },
        componentLoader: () => import('./pages/overview.js'),
      },
      {
        name: 'warehouses',
        path: 'warehouses',
        navigation: { title: 'warehouses', icon: Boxes },
        breadcrumb: { title: 'warehouses' },
        componentLoader: warehouses,
      },
      {
        name: 'suppliers',
        path: 'suppliers',
        group: 'suppliers',
        navigation: { title: 'suppliers', icon: Warehouse },
        breadcrumb: { title: 'suppliers' },
        componentLoader: suppliers,
      },
      {
        name: 'supplier-new',
        path: 'suppliers/new',
        group: 'suppliers',
        breadcrumb: { title: 'addSupplier' },
        componentLoader: detail,
      },
      {
        name: 'supplier-detail',
        path: 'suppliers/:id',
        group: 'suppliers',
        breadcrumb: { title: 'supplierDetails' },
        componentLoader: detail,
      },
    ],
  });
}
