import type { AppClientAppRoutesContribution, AppClientRouteComponentLoader } from '@nocobase/app-client/plugins';
import { definePortalRoutes } from '@nocobase/app-plugin-multi-portal/client/routes';
import manifest from '../package.json' with { type: 'json' };

export default function salesRoutes(componentLoader: AppClientRouteComponentLoader): AppClientAppRoutesContribution {
  return definePortalRoutes({
    manifest,
    routes: [{ name: 'overview', path: '', navigation: { title: 'overview' }, breadcrumb: { title: 'overview' }, componentLoader }],
  });
}
