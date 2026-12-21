import {
  defineClientPlugin,
  type AppClientPluginFactory,
} from '@nocobase/app-client/plugins';
import locales from './locales/index.js';
import routes, { type InventoryPortalPages } from './routes.js';
import { placePortalActions } from '@nocobase/app-plugin-multi-portal/client/routes';
import manifest from '../package.json' with { type: 'json' };

const plugin: AppClientPluginFactory<InventoryPortalPages> =
  defineClientPlugin<InventoryPortalPages>({
    packageName: '@nocobase/app-portal-inventory',
    locales,
    serviceProviders: [
      placePortalActions(manifest, [
        { type: 'composite', id: 'inventory.portal' },
        { type: 'composite', id: 'inventory.warehouses' },
      ]),
    ],
    routes: (pages) => routes(pages),
  });

export default plugin;
