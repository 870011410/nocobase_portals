import type { AppPluginProviderConstructor } from '@nocobase/app-server/plugins';
import { PortalProvider } from './portal-provider.js';
import { WarehouseProvider } from './warehouses.js';
import InventorySuppliersProvider from './suppliers.js';
import { InventoryBatchesProvider } from './batches.js';
const providers: readonly AppPluginProviderConstructor[] = [
  PortalProvider,
  WarehouseProvider,
  InventorySuppliersProvider,
  InventoryBatchesProvider,
];
export default providers;
