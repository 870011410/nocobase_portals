import type { AppPluginProviderConstructor } from '@nocobase/app-server/plugins';
import { PortalProvider } from './portal-provider.js';
import SalesProvider from './sales.js';
const providers: readonly AppPluginProviderConstructor[] = [PortalProvider, SalesProvider];
export default providers;
