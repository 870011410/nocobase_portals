import type { AppPluginProviderConstructor } from '@nocobase/app-server/plugins';
import { PortalProvider } from './portal-provider.js';
import { WarehouseProvider } from './warehouses.js';
const providers: readonly AppPluginProviderConstructor[] = [
  PortalProvider,
  WarehouseProvider,
];
export default providers;
