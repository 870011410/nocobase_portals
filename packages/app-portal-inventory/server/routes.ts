import type { AppApiRouteContribution } from '@nocobase/app-server/router';
import type { AppPluginApplication } from '@nocobase/app-server/plugins';
import {
  definePortalApiRoutes,
  type PortalApiEnv,
} from '@nocobase/app-plugin-multi-portal/server/http';
import { Hono } from 'hono';
import manifest from '../package.json' with { type: 'json' };
import { createSupplierRouter } from './supplier-routes.js';
import { createWarehouseRouter } from './warehouse-routes.js';

const routes: AppApiRouteContribution<AppPluginApplication> =
  definePortalApiRoutes({
    manifest,
    createRouter(app) {
      return new Hono<PortalApiEnv>()
        .route('/', createSupplierRouter(app))
        .route('/', createWarehouseRouter(app));
    },
  });

export default routes;
