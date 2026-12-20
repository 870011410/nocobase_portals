import { randomUUID } from 'node:crypto';
import {
  ApiError,
  apiErrorResponses,
  apiValidator,
  dataResponse,
  describeRoute,
  executeIdempotentMutation,
  repositoryIdempotencyToken,
  type AppApiRouteContribution,
} from '@nocobase/app-server/router';
import type { AppPluginApplication } from '@nocobase/app-server/plugins';
import {
  definePortalApiRoutes,
  type PortalApiEnv,
} from '@nocobase/app-plugin-multi-portal/server/http';
import {
  databaseManagerToken,
  isUniqueConstraintViolation,
  type FilterBuilder,
} from '@nocobase/db';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import manifest from '../package.json' with { type: 'json' };
import { createBatchRouter } from './batch-routes.js';
import { warehouseOptionQuery } from './batch-schemas.js';
import { createSupplierRouter } from './supplier-routes.js';
import { warehouseAccess } from '../shared/warehouse-access.js';
import {
  authorizeWarehouses,
  requireWarehouse,
} from './providers/warehouses.js';
import {
  warehouseFields,
  warehouseView,
  type WarehouseFields,
} from './warehouse-schemas.js';

const idParam = apiValidator('param', z.object({ id: z.uuid() }));
const listQuery = apiValidator(
  'query',
  z.object({ search: z.string().trim().default('') }),
);
const keyHeader = apiValidator(
  'header',
  z.object({ 'idempotency-key': z.string() }),
);
const editInput = z.union([
  warehouseFields,
  z.strictObject({ enabled: z.boolean() }),
]);
const saved = z.object({ id: z.uuid() });

function describe(
  operationId: string,
  summary: string,
  action: 'view' | 'create' | 'edit',
  status: 200 | 201 = 200,
) {
  const permission = warehouseAccess.id + '.' + action;
  return describeRoute({
    operationId,
    summary,
    tags: ['Inventory'],
    description: 'Requires the ' + permission + ' business action.',
    'x-cli': { action: permission },
    responses: {
      ...apiErrorResponses,
      [status]: dataResponse(
        action === 'view' ? z.array(warehouseView) : saved,
      ),
    },
  });
}

const routes: AppApiRouteContribution<AppPluginApplication> =
  definePortalApiRoutes({
    manifest,
    createRouter(app) {
      const supplierRouter = createSupplierRouter(app);
      const batchRouter = createBatchRouter(app);
      const connection = app.container
        .resolve(databaseManagerToken)
        .connection();
      const idempotency = app.container.resolve(repositoryIdempotencyToken);

      async function save(
        c: Context<PortalApiEnv>,
        key: string,
        input: WarehouseFields | { enabled: boolean },
        id?: string,
      ) {
        const repository = await authorizeWarehouses(
          c.var.authz,
          id ? 'edit' : 'create',
        );
        const principal = await idempotency.principal(c);
        if (!principal)
          throw new ApiError({
            status: 'PERMISSION_DENIED',
            domain: 'portalCenter',
            reason: 'INVENTORY_SESSION_REQUIRED',
            message: 'A signed-in user is required.',
          });
        try {
          const result = await executeIdempotentMutation({
            connection,
            principal,
            key,
            input,
            operation: id
              ? 'inventory/warehouses/' + id + '/edit'
              : 'inventory/warehouses/create',
            authorize: async () => {
              if (id) await requireWarehouse(repository(connection), id);
            },
            authorizeReplay: async (data: unknown) => {
              await requireWarehouse(
                repository(connection),
                (data as { id: string }).id,
              );
            },
            execute: async (tx) => {
              const records = repository(tx);
              if (id) {
                const record = await records.updateOne({
                  filter: { id },
                  values: input as never,
                });
                if (!record) await requireWarehouse(records, id);
                return { id };
              }
              const newId = randomUUID();
              await records.createOne({ values: { id: newId, ...input } });
              return { id: newId };
            },
          });
          if (result.replayed) c.header('Idempotency-Replayed', 'true');
          return result.data;
        } catch (error) {
          if (!isUniqueConstraintViolation(error)) throw error;
          throw new ApiError({
            status: 'ALREADY_EXISTS',
            domain: 'portalCenter',
            reason: 'INVENTORY_WAREHOUSE_CODE_EXISTS',
            message: 'A warehouse with this code already exists.',
          });
        }
      }

      return new Hono<PortalApiEnv>()
        .route('/', supplierRouter)
        .route('/', batchRouter)
        .get(
          '/warehouses',
          describe('inventoryListWarehouses', 'List warehouses', 'view'),
          listQuery,
          async (c) => {
            const repository = await authorizeWarehouses(c.var.authz, 'view');
            const { search } = c.req.valid('query');
            const records = await repository(connection).findMany({
              filter: search
                ? (f) =>
                    f.or([
                      f.string('code').includes(search),
                      f.string('name').includes(search),
                    ])
                : undefined,
            });
            return c.json({ data: records });
          },
        )
        .get(
          '/warehouses/options',
          describe(
            'inventoryListWarehouseOptions',
            'List enabled warehouses to choose from',
            'view',
          ),
          apiValidator('query', warehouseOptionQuery),
          async (c) => {
            const { search, pageSize, cursor } = c.req.valid('query');
            const repository = await authorizeWarehouses(c.var.authz, 'view');
            const rows = (await repository(connection).findMany({
              filter: (builder: FilterBuilder) =>
                builder.and([
                  builder.boolean('enabled').isTrue(),
                  ...(search
                    ? [
                        builder.or([
                          builder.string('code').includes(search, {
                            mode: 'insensitive',
                          }),
                          builder.string('name').includes(search, {
                            mode: 'insensitive',
                          }),
                        ]),
                      ]
                    : []),
                ]),
              sort: (sort) => [sort.field('id').asc()],
              limit: pageSize + 1,
              ...(cursor
                ? { cursor: { id: cursor }, direction: 'forward' as const }
                : {}),
            })) as Array<{ id: string; code: string; name: string }>;
            const more = rows.length > pageSize;
            const data = (more ? rows.slice(0, pageSize) : rows).map(
              ({ id, code, name }) => ({ id, code, name }),
            );
            const nextCursor = more
              ? (data[data.length - 1]?.id ?? null)
              : null;
            return c.json({ data, meta: { nextCursor } });
          },
        )
        .post(
          '/warehouses',
          describe(
            'inventoryCreateWarehouse',
            'Create warehouse',
            'create',
            201,
          ),
          keyHeader,
          apiValidator('json', warehouseFields),
          async (c) =>
            c.json(
              {
                data: await save(
                  c,
                  c.req.valid('header')['idempotency-key'],
                  c.req.valid('json'),
                ),
              },
              201,
            ),
        )
        .patch(
          '/warehouses/:id',
          describe('inventoryEditWarehouse', 'Edit warehouse', 'edit'),
          idParam,
          keyHeader,
          apiValidator('json', editInput),
          async (c) =>
            c.json({
              data: await save(
                c,
                c.req.valid('header')['idempotency-key'],
                c.req.valid('json'),
                c.req.valid('param').id,
              ),
            }),
        );
    },
  });

export default routes;
