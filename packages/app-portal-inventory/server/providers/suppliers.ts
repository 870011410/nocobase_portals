import {
  authorizationToken,
  type AuthorizationContext,
} from '@nocobase/app-plugin-authorization/server';
import { AuthorizationDeniedError } from '@nocobase/authorization/core';
import { ServiceProvider } from '@nocobase/service-provider';
import type { AppPluginApplication } from '@nocobase/app-server/plugins';
import { ApiError } from '@nocobase/app-server/router';
import type { DatabaseConnection, ScopedRepository } from '@nocobase/db';
import { portalCenterServiceToken } from '@nocobase/app-plugin-multi-portal/server';
import manifest from '../../package.json' with { type: 'json' };
import { inventoryPortalResource } from '../supplier-resources.js';

const collectionTitles = { inventorySuppliers: 'Suppliers' } as const;

export async function supplierAccess(
  authorization: AuthorizationContext,
  action: 'view' | 'create' | 'edit',
): Promise<(connection: DatabaseConnection) => ScopedRepository> {
  const decision = await authorization.authorize({
    resource: { type: 'composite', id: 'inventory.portal' },
    action,
  });
  if (decision.effect === 'deny') throw new AuthorizationDeniedError(decision);
  return (connection) => {
    const policy = decision.conditions?.database?.inventorySuppliers;
    if (!policy) throw new AuthorizationDeniedError(decision);
    return connection.repository('inventorySuppliers').withPolicy(policy);
  };
}

export async function requireSupplier(
  repository: ScopedRepository,
  id: string,
): Promise<void> {
  const record = await repository.findOne({ filter: { id } });
  if (!record) {
    throw new ApiError({
      status: 'NOT_FOUND',
      reason: 'INVENTORY_SUPPLIER_NOT_FOUND',
      domain: 'portalCenter',
      message: 'The supplier is unavailable.',
    });
  }
}

export default class InventorySuppliersProvider extends ServiceProvider<AppPluginApplication> {
  readonly name = 'app/inventory-suppliers';

  override async boot(): Promise<void> {
    const authz = this.app.container.resolve(authorizationToken);
    for (const [name, title] of Object.entries(collectionTitles)) {
      authz.database.collections.add({ name, title });
    }
    authz.compositeResources.define(inventoryPortalResource);
    this.app.container
      .resolve(portalCenterServiceToken)
      .placeActions(manifest, [{ type: 'composite', id: 'inventory.portal' }]);
  }
}
