import { defineSeed, type SeedDefinition } from '@nocobase/db';
import { seedPortalInstallation } from '@nocobase/app-plugin-multi-portal/server';
import manifest from '../../../package.json' with { type: 'json' };
const seed: SeedDefinition = defineSeed({
  name: 'portal_sales_installation',
  async run(context) {
    await seedPortalInstallation(context, manifest, true);
  },
});
export default seed;
