import {
  defineClientPlugin,
  type AppClientPluginFactory,
  type AppClientRouteComponentLoader,
} from '@nocobase/app-client/plugins';
import locales from './locales/index.js';
import routes from './routes.js';
import { placePortalActions } from '@nocobase/app-plugin-multi-portal/client/routes';
import manifest from '../package.json' with { type: 'json' };
type Pages = {
  warehouses: AppClientRouteComponentLoader;
  suppliers: AppClientRouteComponentLoader;
  detail: AppClientRouteComponentLoader;
};
const plugin: AppClientPluginFactory<Pages> = defineClientPlugin<Pages>({
  packageName: '@nocobase/app-portal-inventory',
  locales,
  serviceProviders: [
    placePortalActions(manifest, [
      { type: 'composite', id: 'inventory.portal' },
    ]),
  ],
  routes: ({ warehouses, suppliers, detail }) =>
    routes(warehouses, suppliers, detail),
});
export default plugin;
