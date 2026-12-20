import { ServiceProvider } from '@nocobase/service-provider';
import { type AppPluginApplication } from '@nocobase/app-server/plugins';
import { ApiError } from '@nocobase/app-server/router';
import {
  authorizationToken,
  defineDatabasePermission,
  type AuthorizationContext,
  type DatabasePermissionBuilder,
} from '@nocobase/app-plugin-authorization/server';
import {
  AuthorizationDeniedError,
  defineCompositeResource,
  type AuthorizationDecision,
  type CompositeResourceBuilder,
  type DataScopeValue,
} from '@nocobase/authorization/core';
import { portalCenterServiceToken } from '@nocobase/app-plugin-multi-portal/server';
import type {
  DatabaseConnection,
  RepositoryPolicy,
  ScopedRepository,
} from '@nocobase/db';
import manifest from '../../package.json' with { type: 'json' };
import {
  batchAccess,
  batchCollection,
  productionLotAccess,
  productionLotCollection,
} from '../../shared/batch-access.js';

/** The production lot columns a batch copies when it is built. */
export const lotFields = [
  'id',
  'productionNo',
  'purchaseNo',
  'lineNo',
  'supplierShortName',
  'sku',
  'quantity',
] as const;

/** The columns read from a batch: its number, its snapshot and its maintenance values. */
export const batchReadFields = [
  'id',
  'batchNo',
  'productionLotId',
  'productionNo',
  'purchaseNo',
  'lineNo',
  'supplierShortName',
  'sku',
  'quantity',
  'fnsku',
  'fbaId',
  'sellerSku',
  'warehouseId',
  'cartonSpec',
  'unitsPerCarton',
  'grossWeightKg',
  'version',
] as const;

/** The seven values a person maintains after the batch exists. */
export const batchUpdateFields = [
  'fnsku',
  'fbaId',
  'sellerSku',
  'warehouseId',
  'cartonSpec',
  'unitsPerCarton',
  'grossWeightKg',
] as const;

export const productionLotsData: DatabasePermissionBuilder =
  defineDatabasePermission((p) =>
    p.collection(productionLotCollection).read([...lotFields]),
  );
const batchesData: DatabasePermissionBuilder = defineDatabasePermission((p) =>
  p.collection(batchCollection).read([...batchReadFields]),
);
type LotScope = { productionLots: DataScopeValue };
type BatchScope = { batches: DataScopeValue };

export const productionLotResource: CompositeResourceBuilder<
  Record<'view' | 'create', LotScope>
> = defineCompositeResource(productionLotAccess.id, (resource) =>
  resource
    .title('Production lots')
    .action('view', (action) =>
      action.title('View').grant('productionLots', productionLotsData),
    )
    .action('create', (action) =>
      action
        .title('Create')
        .grant(
          'productionLots',
          productionLotsData.create(['id', ...lotFields.slice(1)]),
        ),
    ),
);

export const batchResource: CompositeResourceBuilder<
  Record<'view' | 'create' | 'edit', BatchScope>
> = defineCompositeResource(batchAccess.id, (resource) =>
  resource
    .title('Batches')
    .action('view', (action) =>
      action.title('View').grant('batches', batchesData),
    )
    .action('create', (action) =>
      action
        .title('Create')
        .grant(
          'batches',
          batchesData.create([
            'id',
            'batchNo',
            'productionLotId',
            'productionNo',
            'purchaseNo',
            'lineNo',
            'supplierShortName',
            'sku',
            'quantity',
          ]),
        )
        // The sources this role may build batches from: existing production lots.
        .grant('productionLots', productionLotsData),
    )
    .action('edit', (action) =>
      action
        .title('Edit')
        .grant('batches', batchesData.update([...batchUpdateFields])),
    ),
);

function databasePolicies(
  decision: AuthorizationDecision,
): Record<string, RepositoryPolicy> | undefined {
  const conditions = decision.conditions as
    { database?: Record<string, RepositoryPolicy> } | undefined;
  return conditions?.database;
}

/** The repository for one composite action, or a refusal when the action is not granted. */
export async function authorizeProductionLots(
  authz: AuthorizationContext,
  action: 'view' | 'create',
): Promise<(connection: DatabaseConnection) => ScopedRepository> {
  const decision = await authz.authorize({
    resource: productionLotAccess,
    action,
  });
  const policy = databasePolicies(decision)?.[productionLotCollection];
  if (decision.effect === 'deny' || !policy)
    throw new AuthorizationDeniedError(decision);
  return (connection) =>
    connection.repository(productionLotCollection).withPolicy(policy);
}

export async function authorizeBatches(
  authz: AuthorizationContext,
  action: 'view' | 'create' | 'edit',
): Promise<(connection: DatabaseConnection) => ScopedRepository> {
  const decision = await authz.authorize({ resource: batchAccess, action });
  const policy = databasePolicies(decision)?.[batchCollection];
  if (decision.effect === 'deny' || !policy)
    throw new AuthorizationDeniedError(decision);
  return (connection) =>
    connection.repository(batchCollection).withPolicy(policy);
}

/**
 * Production lots the person may both read and build batches from.
 *
 * The build permission answers the second half: its production-lot scope is the
 * set of sources a role may submit. Reading and building are separate grants, so
 * the intersection is what a candidate list may show and what a submit re-checks.
 */
export async function candidateProductionLots(
  authz: AuthorizationContext,
  connection: DatabaseConnection,
): Promise<ScopedRepository> {
  const view = await authz.authorize({
    resource: productionLotAccess,
    action: 'view',
  });
  const viewPolicy = databasePolicies(view)?.[productionLotCollection];
  if (view.effect === 'deny' || !viewPolicy)
    throw new AuthorizationDeniedError(view);
  const build = await authz.authorize({
    resource: batchAccess,
    action: 'create',
  });
  const sourcePolicy = databasePolicies(build)?.[productionLotCollection];
  if (build.effect === 'deny' || !sourcePolicy)
    throw new AuthorizationDeniedError(build);
  const repository = connection
    .repository(productionLotCollection)
    .withPolicy(viewPolicy);
  const read = sourcePolicy.read;
  if (read === false) throw new AuthorizationDeniedError(build);
  return read === true
    ? repository
    : repository.narrow({ read: { scope: read.scope } });
}

export async function requireProductionLot(
  repository: ScopedRepository,
  id: string,
): Promise<void> {
  if (!(await repository.findOne({ filter: { id } })))
    throw new ApiError({
      status: 'NOT_FOUND',
      domain: 'portalCenter',
      reason: 'INVENTORY_PRODUCTION_LOT_NOT_FOUND',
      message: 'The production lot is unavailable.',
    });
}

export async function requireBatch(
  repository: ScopedRepository,
  id: string,
): Promise<void> {
  if (!(await repository.findOne({ filter: { id } })))
    throw new ApiError({
      status: 'NOT_FOUND',
      domain: 'portalCenter',
      reason: 'INVENTORY_BATCH_NOT_FOUND',
      message: 'The batch is unavailable.',
    });
}

export class InventoryBatchesProvider extends ServiceProvider<AppPluginApplication> {
  readonly name = 'app/inventory/batches';

  override async boot(): Promise<void> {
    const authz = this.app.container.resolve(authorizationToken);
    authz.database.collections.add({
      name: productionLotCollection,
      title: 'Production lots',
    });
    authz.database.collections.add({
      name: batchCollection,
      title: 'Batches',
    });
    authz.compositeResources.define(productionLotResource);
    authz.compositeResources.define(batchResource);
    this.app.container
      .resolve(portalCenterServiceToken)
      .placeActions(manifest, [productionLotAccess, batchAccess]);
  }
}
