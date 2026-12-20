import { randomUUID } from 'node:crypto';
import { type PortalApiEnv } from '@nocobase/app-plugin-multi-portal/server/http';
import {
  databaseManagerToken,
  isUniqueConstraintViolation,
  RepositoryError,
  type DatabaseConnection,
  type FilterBuilder,
  type ScopedRepository,
} from '@nocobase/db';
import {
  ApiError,
  apiValidator,
  dataResponse,
  describeRoute,
  executeIdempotentMutation,
  repositoryIdempotencyToken,
} from '@nocobase/app-server/router';
import type { AppPluginApplication } from '@nocobase/app-server/plugins';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import {
  batchCreateInput,
  batchEditInput,
  batchIdParam,
  batchListQuery,
  productionLotFields,
  productionLotListQuery,
  savedBatch,
} from './batch-schemas.js';
import {
  authorizeBatches,
  authorizeProductionLots,
  candidateProductionLots,
  requireBatch,
} from './providers/batches.js';
import { authorizeWarehouses } from './providers/warehouses.js';
import {
  batchAccess,
  batchCounterCollection,
  productionLotAccess,
} from '../shared/batch-access.js';
import { formatBatchNo } from '../shared/batch-rules.js';

type Env = PortalApiEnv;

const keyHeader = apiValidator(
  'header',
  z.object({
    'idempotency-key': z.string().min(1).max(255),
  }),
);

function describe(
  operationId: string,
  summary: string,
  action: string,
  response = dataResponse(z.unknown()),
  status: 200 | 201 = 200,
) {
  return describeRoute({
    operationId,
    summary,
    description: `Requires the ${action} business action.`,
    tags: ['Inventory'],
    'x-cli': { action },
    responses: { [status]: response },
  });
}

interface BatchRow {
  id: string;
  batchNo: string;
  productionLotId: string;
  warehouseId: string | null;
  [key: string]: unknown;
}

/**
 * Take the next batch sequence from the counter row.
 *
 * The update only succeeds while the row still holds the value that was read,
 * so concurrent callers serialize on it in every dialect: the loser updates no
 * row and reads again after the winner commits. A failed transaction rolls the
 * value back with everything else.
 */
async function nextBatchSequence(
  transaction: DatabaseConnection,
): Promise<number> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const row = await transaction.query
      .selectFrom(batchCounterCollection)
      .select('value')
      .where('id', '=', 'BTX')
      .executeTakeFirst();
    if (!row)
      throw new ApiError({
        status: 'FAILED_PRECONDITION',
        domain: 'portalCenter',
        reason: 'INVENTORY_BATCH_COUNTER_MISSING',
        message: 'The batch number counter is missing.',
      });
    const current = Number(row.value);
    if (!Number.isSafeInteger(current) || current < 0)
      throw new ApiError({
        status: 'INTERNAL',
        domain: 'portalCenter',
        reason: 'INVENTORY_BATCH_COUNTER_INVALID',
        message: 'The batch number counter holds an invalid value.',
      });
    const next = current + 1;
    const updated = await transaction.query
      .updateTable(batchCounterCollection)
      .set({ value: next })
      .where('id', '=', 'BTX')
      .where('value', '=', current)
      .execute();
    if ((updated.updatedCount ?? 0) === 1) return next;
  }
  throw new ApiError({
    status: 'UNAVAILABLE',
    domain: 'portalCenter',
    reason: 'INVENTORY_BATCH_SEQUENCE_BUSY',
    message: 'The batch number sequence is busy. Retry with the same values.',
  });
}

function batchNotFound(): ApiError {
  return new ApiError({
    status: 'NOT_FOUND',
    domain: 'portalCenter',
    reason: 'INVENTORY_BATCH_NOT_FOUND',
    message: 'The batch is unavailable.',
  });
}

/** Split `pageSize + 1` rows into a page and the marker the next page starts after. */
function toPage<T extends { id: string }>(rows: T[], pageSize: number) {
  const hasMore = rows.length > pageSize;
  const data = hasMore ? rows.slice(0, pageSize) : rows;
  const nextCursor = hasMore ? (data[data.length - 1]?.id ?? null) : null;
  return { data, nextCursor };
}

export function createBatchRouter(app: AppPluginApplication): Hono<Env> {
  const connection = app.container.resolve(databaseManagerToken).connection();
  const idempotency = app.container.resolve(repositoryIdempotencyToken);
  const router = new Hono<Env>();

  async function principalOf(c: Context<Env>) {
    const principal = await idempotency.principal(c);
    if (!principal)
      throw new ApiError({
        status: 'PERMISSION_DENIED',
        domain: 'portalCenter',
        reason: 'INVENTORY_SESSION_REQUIRED',
        message: 'A signed-in user is required.',
      });
    return principal;
  }

  /** The batch already built from a production lot, when the viewer may see it. */
  async function visibleBatchForLot(
    c: Context<Env>,
    productionLotId: string,
  ): Promise<BatchRow | undefined> {
    try {
      const access = await authorizeBatches(c.var.authz, 'view');
      return (await access(connection).findOne({
        filter: { productionLotId },
      })) as BatchRow | undefined;
    } catch {
      return undefined;
    }
  }

  /** Whether the viewer may see this batch right now; replay and duplicate answers use it. */
  async function visibleBatch(
    c: Context<Env>,
    id: string,
  ): Promise<BatchRow | undefined> {
    try {
      const access = await authorizeBatches(c.var.authz, 'view');
      return (await access(connection).findOne({
        filter: { id },
      })) as BatchRow | undefined;
    } catch {
      return undefined;
    }
  }

  router.get(
    '/productionLots',
    describe(
      'inventoryListProductionLots',
      'List production lots available to build a batch from',
      productionLotAccess.id + '.view',
    ),
    apiValidator('query', productionLotListQuery),
    async (c) => {
      const { search, pageSize, cursor } = c.req.valid('query');
      const repository = await candidateProductionLots(c.var.authz, connection);
      const rows = (await repository.findMany({
        filter: search
          ? (builder: FilterBuilder) =>
              builder.or([
                builder.string('productionNo').includes(search, {
                  mode: 'insensitive',
                }),
                builder.string('purchaseNo').includes(search, {
                  mode: 'insensitive',
                }),
                builder.string('supplierShortName').includes(search, {
                  mode: 'insensitive',
                }),
                builder.string('sku').includes(search, { mode: 'insensitive' }),
              ])
          : undefined,
        sort: (sort) => [sort.field('id').asc()],
        limit: pageSize + 1,
        ...(cursor
          ? { cursor: { id: cursor }, direction: 'forward' as const }
          : {}),
      })) as Array<{ id: string }>;
      const { data, nextCursor } = toPage(rows, pageSize);
      return c.json({ data, meta: { nextCursor } });
    },
  );

  router.post(
    '/productionLots',
    describe(
      'inventoryCreateProductionLot',
      'Save a production lot entered by hand',
      productionLotAccess.id + '.create',
      dataResponse(
        z.object({ created: z.literal(true), id: z.uuid().optional() }),
      ),
      201,
    ),
    keyHeader,
    apiValidator('json', productionLotFields),
    async (c) => {
      const input = c.req.valid('json');
      const access = await authorizeProductionLots(c.var.authz, 'create');
      const principal = await principalOf(c);
      try {
        const result = await executeIdempotentMutation<{
          created: true;
          id: string;
        }>({
          connection,
          principal,
          key: c.req.valid('header')['idempotency-key'],
          operation: 'inventory/productionLots/create',
          input,
          authorize: async () => {
            access(connection);
          },
          authorizeReplay: async () => {
            access(connection);
          },
          execute: async (transaction) => {
            const id = randomUUID();
            await access(transaction).createOne({ values: { id, ...input } });
            return { created: true, id };
          },
        });
        if (result.replayed) c.header('Idempotency-Replayed', 'true');
        // Hand the record back only when the person could select it right away.
        let id: string | undefined;
        try {
          const candidates = await candidateProductionLots(
            c.var.authz,
            connection,
          );
          if (await candidates.exists({ filter: { id: result.data.id } }))
            id = result.data.id;
        } catch {
          id = undefined;
        }
        return c.json(
          { data: { created: true as const, ...(id ? { id } : {}) } },
          201,
        );
      } catch (error) {
        if (!isUniqueConstraintViolation(error)) throw error;
        throw new ApiError({
          status: 'ALREADY_EXISTS',
          domain: 'portalCenter',
          reason: 'INVENTORY_PRODUCTION_NO_EXISTS',
          message:
            'A production lot with this production number already exists.',
        });
      }
    },
  );

  router.post(
    '/batches',
    describe(
      'inventoryCreateBatch',
      'Build a batch from a saved production lot',
      batchAccess.id + '.create',
      dataResponse(
        z.object({
          created: z.literal(true),
          batch: savedBatch.optional(),
        }),
      ),
      201,
    ),
    keyHeader,
    apiValidator('json', batchCreateInput),
    async (c) => {
      const { productionLotId } = c.req.valid('json');
      const access = await authorizeBatches(c.var.authz, 'create');
      const principal = await principalOf(c);
      try {
        const result = await executeIdempotentMutation<{
          created: true;
          batch: { id: string; batchNo: string };
        }>({
          connection,
          principal,
          key: c.req.valid('header')['idempotency-key'],
          operation: 'inventory/batches/create',
          input: { productionLotId },
          authorize: async () => {
            access(connection);
          },
          authorizeReplay: async () => {
            access(connection);
          },
          execute: async (transaction) => {
            const lots = await candidateProductionLots(
              c.var.authz,
              transaction,
            );
            const lot = (await lots.findOne({
              filter: { id: productionLotId },
            })) as
              | {
                  id: string;
                  productionNo: string;
                  purchaseNo: string;
                  lineNo: string;
                  supplierShortName: string;
                  sku: string;
                  quantity: string;
                }
              | undefined;
            if (!lot) {
              // Distinguish "not yours to build" from "no such lot" without reading outside the view scope.
              const readable = await authorizeProductionLots(
                c.var.authz,
                'view',
              );
              if (
                await readable(transaction).exists({
                  filter: { id: productionLotId },
                })
              )
                throw new ApiError({
                  status: 'PERMISSION_DENIED',
                  domain: 'portalCenter',
                  reason: 'INVENTORY_PRODUCTION_LOT_OUT_OF_SCOPE',
                  message:
                    'This production lot is outside the sources you may build from.',
                });
              throw new ApiError({
                status: 'NOT_FOUND',
                domain: 'portalCenter',
                reason: 'INVENTORY_PRODUCTION_LOT_NOT_FOUND',
                message: 'The production lot is unavailable.',
              });
            }
            const sequence = await nextBatchSequence(transaction);
            const id = randomUUID();
            const batchNo = formatBatchNo(sequence);
            await access(transaction).createOne({
              values: {
                id,
                batchNo,
                productionLotId: lot.id,
                productionNo: lot.productionNo,
                purchaseNo: lot.purchaseNo,
                lineNo: lot.lineNo,
                supplierShortName: lot.supplierShortName,
                sku: lot.sku,
                quantity: lot.quantity,
              },
            });
            return { created: true, batch: { id, batchNo } };
          },
        });
        if (result.replayed) c.header('Idempotency-Replayed', 'true');
        const visible = await visibleBatch(c, result.data.batch.id);
        return c.json(
          {
            data: {
              created: true as const,
              ...(visible
                ? { batch: { id: visible.id, batchNo: visible.batchNo } }
                : {}),
            },
          },
          201,
        );
      } catch (error) {
        if (!isUniqueConstraintViolation(error)) throw error;
        // Name the existing batch only when this person may open it.
        const existing = await visibleBatchForLot(c, productionLotId);
        throw new ApiError({
          status: 'ALREADY_EXISTS',
          domain: 'portalCenter',
          reason: 'INVENTORY_BATCH_EXISTS',
          message: 'This production number already has a batch.',
          ...(existing
            ? {
                metadata: {
                  batch: { id: existing.id, batchNo: existing.batchNo },
                },
              }
            : {}),
        });
      }
    },
  );

  router.get(
    '/batches',
    describe(
      'inventoryListBatches',
      'Find batches by batch number or production number',
      batchAccess.id + '.view',
    ),
    apiValidator('query', batchListQuery),
    async (c) => {
      const query = c.req.valid('query');
      const access = await authorizeBatches(c.var.authz, 'view');
      const repository: ScopedRepository = access(connection);
      const rows = (await repository.findMany({
        filter: (builder: FilterBuilder) =>
          builder.and([
            ...(query.batchNo
              ? [builder.string('batchNo').eq(query.batchNo)]
              : []),
            ...(query.productionNo
              ? [builder.string('productionNo').eq(query.productionNo)]
              : []),
            ...(query.productionLotId
              ? [builder.string('productionLotId').eq(query.productionLotId)]
              : []),
          ]),
        sort: (sort) => [sort.field('id').asc()],
        limit: query.pageSize + 1,
        ...(query.cursor
          ? { cursor: { id: query.cursor }, direction: 'forward' as const }
          : {}),
      })) as BatchRow[];
      const { data, nextCursor } = toPage(rows, query.pageSize);
      return c.json({ data, meta: { nextCursor } });
    },
  );

  router.get(
    '/batches/:id',
    describe(
      'inventoryGetBatch',
      'Read a batch and its purchase snapshot',
      batchAccess.id + '.view',
    ),
    apiValidator('param', batchIdParam),
    async (c) => {
      const id = c.req.valid('param').id;
      const access = await authorizeBatches(c.var.authz, 'view');
      const record = (await access(connection).findOne({
        filter: { id },
      })) as BatchRow | undefined;
      if (!record) throw batchNotFound();
      const warehouseId = record.warehouseId;
      let warehouse: {
        id: string;
        code: string;
        name: string;
        enabled: boolean;
      } | null = null;
      if (warehouseId) {
        try {
          const warehouses = await authorizeWarehouses(c.var.authz, 'view');
          const found = (await warehouses(connection).findOne({
            filter: { id: warehouseId },
          })) as Record<string, unknown> | undefined;
          if (
            found &&
            typeof found.id === 'string' &&
            typeof found.code === 'string' &&
            typeof found.name === 'string'
          )
            warehouse = {
              id: found.id,
              code: found.code,
              name: found.name,
              enabled: found.enabled === true,
            };
        } catch {
          warehouse = null;
        }
      }
      return c.json({ data: { ...record, warehouse } });
    },
  );

  router.patch(
    '/batches/:id',
    describe(
      'inventoryEditBatch',
      'Save the FBA, warehouse and packaging values of a batch',
      batchAccess.id + '.edit',
      dataResponse(z.object({ id: z.uuid(), version: z.number() })),
    ),
    apiValidator('param', batchIdParam),
    keyHeader,
    apiValidator('json', batchEditInput),
    async (c) => {
      const id = c.req.valid('param').id;
      const input = c.req.valid('json');
      const access = await authorizeBatches(c.var.authz, 'edit');
      const principal = await principalOf(c);
      const result = await executeIdempotentMutation<{
        id: string;
        version: number;
      }>({
        connection,
        principal,
        key: c.req.valid('header')['idempotency-key'],
        operation: `inventory/batches/${id}/edit`,
        input,
        authorize: async () => {
          access(connection);
        },
        authorizeReplay: async () => {
          await requireBatch(access(connection), id);
        },
        execute: async (transaction) => {
          const repository = access(transaction);
          const current = (await repository.findOne({
            filter: { id },
          })) as { warehouseId?: unknown } | undefined;
          if (!current) throw batchNotFound();
          const currentWarehouseId =
            typeof current.warehouseId === 'string'
              ? current.warehouseId
              : null;
          const nextWarehouseId = Object.hasOwn(input, 'warehouseId')
            ? (input.warehouseId ?? null)
            : undefined;
          // Only a new choice is checked: keeping or clearing the stored reference
          // must not need warehouse access, and a reference disabled since then stays.
          if (
            nextWarehouseId !== undefined &&
            nextWarehouseId !== null &&
            nextWarehouseId !== currentWarehouseId
          ) {
            const warehouses = await authorizeWarehouses(c.var.authz, 'view');
            const found = (await warehouses(transaction).findOne({
              filter: { id: nextWarehouseId },
            })) as { enabled?: unknown } | undefined;
            if (!found || found.enabled !== true)
              throw new ApiError({
                status: 'PERMISSION_DENIED',
                domain: 'portalCenter',
                reason: 'INVENTORY_WAREHOUSE_UNAVAILABLE',
                message: 'The warehouse is unavailable or disabled.',
                fieldViolations: [
                  {
                    field: 'warehouseId',
                    description: 'The warehouse is unavailable or disabled.',
                  },
                ],
              });
          }
          const { version, ...values } = input;
          // An empty maintenance value is stored as an empty string; only the
          // warehouse reference stays null when it is cleared.
          const stored = Object.fromEntries(
            Object.entries(values).map(([field, value]) => [
              field,
              value === null && field !== 'warehouseId' ? '' : value,
            ]),
          );
          try {
            const updated = await repository.updateOne({
              filter: { id },
              ifVersion: version,
              values: stored as never,
            });
            return {
              id,
              version: Number(updated.version ?? version + 1),
            };
          } catch (error) {
            if (
              error instanceof RepositoryError &&
              error.code === 'VERSION_CONFLICT'
            )
              throw new ApiError({
                status: 'ABORTED',
                domain: 'portalCenter',
                reason: 'INVENTORY_BATCH_VERSION_CONFLICT',
                message:
                  'This batch changed since it was opened. Reload and check the values.',
              });
            throw error;
          }
        },
      });
      if (result.replayed) c.header('Idempotency-Replayed', 'true');
      return c.json({ data: result.data });
    },
  );

  return router;
}
