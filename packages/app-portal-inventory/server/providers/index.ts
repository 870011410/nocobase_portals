import type { AppPluginProviderConstructor } from '@nocobase/app-server/plugins';
import { PortalProvider } from './portal-provider.js';
import { WarehouseProvider } from './warehouses.js';
import InventorySuppliersProvider from './suppliers.js';
const providers: readonly AppPluginProviderConstructor[] = [
  PortalProvider,
  WarehouseProvider,
  InventorySuppliersProvider,
];
export default providers;
