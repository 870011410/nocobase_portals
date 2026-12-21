import { ServiceProvider } from '@nocobase/service-provider';
import { type AppPluginApplication } from '@nocobase/app-server/plugins';
import { ApiError } from '@nocobase/app-server/router';
import {
  authorizationToken,
  defineDatabasePermission,
  type AuthorizationContext,
} from '@nocobase/app-plugin-authorization/server';
import {
  AuthorizationDeniedError,
  defineCompositeResource,
  type CompositeResourceBuilder,
  type DataScopeValue,
} from '@nocobase/authorization/core';
import { portalCenterServiceToken } from '@nocobase/app-plugin-multi-portal/server';
import type { DatabaseConnection, ScopedRepository } from '@nocobase/db';
import manifest from '../../package.json' with { type: 'json' };
import {
  warehouseAccess,
  warehouseCollection,
} from '../../shared/warehouse-access.js';
import { warehouseWriteFields } from '../../shared/warehouse-fields.js';

const warehouses = defineDatabasePermission((p) =>
  p.collection(warehouseCollection).read('*'),
);
type WarehouseScope = { warehouses: DataScopeValue };

export const warehouseResource: CompositeResourceBuilder<
  Record<'view' | 'create' | 'edit', WarehouseScope>
> = defineCompositeResource(warehouseAccess.id, (r) =>
  r
    .title('Warehouses')
    .action('view', (a) => a.title('View').grant('warehouses', warehouses))
    .action('create', (a) =>
      a
        .title('Create')
        .grant(
          'warehouses',
          warehouses.create([
            'id',
            ...warehouseWriteFields,
            'status',
            'createdAt',
            'createdBy',
            'updatedAt',
            'updatedBy',
          ]),
        ),
    )
    .action('edit', (a) =>
      a
        .title('Edit')
        .grant(
          'warehouses',
          warehouses.update([
            ...warehouseWriteFields,
            'updatedAt',
            'updatedBy',
          ]),
        ),
    ),
);

export async function authorizeWarehouses(
  authz: AuthorizationContext,
  action: 'view' | 'create' | 'edit',
): Promise<(connection: DatabaseConnection) => ScopedRepository> {
  const decision = await authz.authorize({ resource: warehouseAccess, action });
  const policy = decision.conditions?.database?.[warehouseCollection];
  if (decision.effect === 'deny' || !policy)
    throw new AuthorizationDeniedError(decision);
  return (connection: DatabaseConnection) =>
    connection.repository(warehouseCollection).withPolicy(policy);
}

export function warehouseNotFound(): ApiError {
  return new ApiError({
    status: 'NOT_FOUND',
    domain: 'portalCenter',
    reason: 'INVENTORY_WAREHOUSE_NOT_FOUND',
    message: 'The warehouse is unavailable.',
  });
}

export async function requireWarehouse(
  repository: ScopedRepository,
  id: string,
): Promise<void> {
  if (!(await repository.findOne({ filter: { id } }))) {
    throw warehouseNotFound();
  }
}

export class WarehouseProvider extends ServiceProvider<AppPluginApplication> {
  readonly name = 'app/inventory/warehouses';

  override async boot(): Promise<void> {
    const authz = this.app.container.resolve(authorizationToken);
    authz.database.collections.add({
      name: warehouseCollection,
      title: 'Warehouses',
    });
    authz.compositeResources.define(warehouseResource);
    this.app.container
      .resolve(portalCenterServiceToken)
      .placeActions(manifest, [warehouseAccess]);
  }
}
