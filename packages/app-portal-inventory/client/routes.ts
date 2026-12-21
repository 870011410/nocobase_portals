import type {
  AppClientRouteContribution,
  AppClientRouteComponentLoader,
} from '@nocobase/app-client/plugins';
import { Boxes, Warehouse } from 'lucide-react';
import { definePortalRoutes } from '@nocobase/app-plugin-multi-portal/client/routes';
import manifest from '../package.json' with { type: 'json' };

export type InventoryPortalPages = {
  readonly suppliers: AppClientRouteComponentLoader;
  readonly supplierDetail: AppClientRouteComponentLoader;
  readonly warehouses: AppClientRouteComponentLoader;
  readonly warehouseDetail: AppClientRouteComponentLoader;
};

/**
 * The portal's pages, written like defineAppRoutes pages with paths relative to the portal's address: '' is its home
 * page. `navigation` puts a page in the portal's navigation. Each page gets its own grant on the role's Multi-portal
 * tab, keyed by `name`; `group` shares one grant between pages, `access: 'own'` gives a child page its own, and
 * `authz: 'skip'` opens a page to everyone who can enter the portal. Renaming `name` or `group` drops the grants
 * roles already hold.
 */
export default function routes({
  suppliers,
  supplierDetail,
  warehouses,
  warehouseDetail,
}: InventoryPortalPages): AppClientRouteContribution {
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
        // `group: 'warehouses'` keeps the grant key the list page already used, and shares it with the detail and
        // create pages of the same warehouse workflow.
        name: 'warehouses',
        path: 'warehouses',
        group: 'warehouses',
        navigation: { title: 'warehouses', icon: Boxes },
        breadcrumb: { title: 'warehouses' },
        componentLoader: warehouses,
        children: [
          {
            name: 'warehouse-new',
            path: 'new',
            group: 'warehouses',
            breadcrumb: { title: 'addWarehouse' },
            presentation: { kind: 'child-page' },
            componentLoader: warehouseDetail,
          },
          {
            name: 'warehouse-detail',
            path: ':id',
            group: 'warehouses',
            breadcrumb: { title: 'warehouseDetails' },
            presentation: { kind: 'child-page' },
            componentLoader: warehouseDetail,
          },
        ],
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
        componentLoader: supplierDetail,
      },
      {
        name: 'supplier-detail',
        path: 'suppliers/:id',
        group: 'suppliers',
        breadcrumb: { title: 'supplierDetails' },
        componentLoader: supplierDetail,
      },
    ],
  });
}
