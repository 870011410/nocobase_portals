import { ServiceProvider } from '@nocobase/service-provider';
import type { AppPluginApplication } from '@nocobase/app-server/plugins';
import { portalCenterServiceToken } from '@nocobase/app-plugin-multi-portal/server';
import { portalFromPackage } from '@nocobase/app-plugin-multi-portal/shared';
import manifest from '../../package.json' with { type: 'json' };
// The server needs only the package information; the pages are declared in client/routes.ts.
export class PortalProvider extends ServiceProvider<AppPluginApplication> {
  public readonly name: string = '@nocobase/app-portal-inventory';
  public override register(): void {
    this.app.container
      .resolve(portalCenterServiceToken)
      .register({ ...portalFromPackage(manifest), defaultInstalled: false });
  }
}
