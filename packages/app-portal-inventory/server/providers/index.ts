import type { AppPluginProviderConstructor } from '@nocobase/app-server/plugins';
import { PortalProvider } from './portal-provider.js';
import InventorySuppliersProvider from './suppliers.js';
const providers: readonly AppPluginProviderConstructor[] = [
  PortalProvider,
  InventorySuppliersProvider,
];
export default providers;
