import { defineClientPlugin, type AppClientPluginFactory, type AppClientRouteComponentLoader } from '@nocobase/app-client/plugins';
import { placePortalActions } from '@nocobase/app-plugin-multi-portal/client/routes';
import manifest from '../package.json' with { type: 'json' };
import locales from './locales/index.js';
import routes from './routes.js';

const plugin: AppClientPluginFactory<{ overview: AppClientRouteComponentLoader }> = defineClientPlugin<{ overview: AppClientRouteComponentLoader }>({
  packageName: '@nocobase/app-portal-sales',
  locales,
  serviceProviders: [placePortalActions(manifest, [{ type: "composite", id: "sales.portal" }])],
  routes: ({ overview }) => routes(overview),
});

export default plugin;
