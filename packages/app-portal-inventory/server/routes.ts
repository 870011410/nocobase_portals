import { randomUUID } from 'node:crypto';
import {
  ApiError,
  apiErrorResponses,
  apiValidator,
  dataResponse,
  describeRoute,
  executeIdempotentMutation,
  listResponse,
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
import { createSupplierRouter } from './supplier-routes.js';
import { warehouseAccess } from '../shared/warehouse-access.js';
import {
  authorizeWarehouses,
  requireWarehouse,
} from './providers/warehouses.js';
import {
  warehouseFields,
  warehouseStatuses,
  warehouseView,
  type WarehouseFields,
} from './warehouse-schemas.js';

const idParam = apiValidator('param', z.object({ id: z.uuid() }));
const flag = z.enum(['true', 'false']).optional();
const listQuery = apiValidator(
  'query',
  z
    .object({
      q: z.string().trim().max(100).optional().default(''),
      /** Superseded by `q`; kept so an older caller keeps working. */
      search: z.string().trim().max(100).optional(),
      status: z.enum(warehouseStatuses).optional(),
      enabled: flag,
      wmsEnabled: flag,
      syncToYicang: flag,
      yicangThirdParty: flag,
      page: z.coerce.number().int().min(1).max(100_000).optional().default(1),
      pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
    })
    .transform((query) => ({ ...query, q: query.q || query.search || '' })),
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
      [status]:
        action === 'view' ? listResponse(warehouseView) : dataResponse(saved),
    },
  });
}

const routes: AppApiRouteContribution<AppPluginApplication> =
  definePortalApiRoutes({
    manifest,
    createRouter(app) {
      const supplierRouter = createSupplierRouter(app);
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
              await records.createOne({
                values: {
                  id: newId,
                  // The list reads the creation time, so a row created here carries it from the start.
                  createdAt: new Date().toISOString(),
                  ...input,
                },
              });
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
        .get(
          '/warehouses',
          describe('inventoryListWarehouses', 'List warehouses', 'view'),
          listQuery,
          async (c) => {
            const repository = await authorizeWarehouses(c.var.authz, 'view');
            const query = c.req.valid('query');
            const filter = (builder: FilterBuilder) =>
              builder.and([
                ...(query.q
                  ? [
                      builder.or([
                        builder.string('code').includes(query.q, {
                          mode: 'insensitive',
                        }),
                        builder.string('name').includes(query.q, {
                          mode: 'insensitive',
                        }),
                        builder.string('yicangCode').includes(query.q, {
                          mode: 'insensitive',
                        }),
                      ]),
                    ]
                  : []),
                ...(query.status
                  ? [builder.string('status').eq(query.status)]
                  : []),
                ...(query.enabled
                  ? [
                      query.enabled === 'true'
                        ? builder.boolean('enabled').isTrue()
                        : builder.boolean('enabled').isFalse(),
                    ]
                  : []),
                ...(query.wmsEnabled
                  ? [
                      query.wmsEnabled === 'true'
                        ? builder.boolean('wmsEnabled').isTrue()
                        : builder.boolean('wmsEnabled').isFalse(),
                    ]
                  : []),
                ...(query.syncToYicang
                  ? [
                      query.syncToYicang === 'true'
                        ? builder.boolean('syncToYicang').isTrue()
                        : builder.boolean('syncToYicang').isFalse(),
                    ]
                  : []),
                ...(query.yicangThirdParty
                  ? [
                      query.yicangThirdParty === 'true'
                        ? builder.boolean('yicangThirdParty').isTrue()
                        : builder.boolean('yicangThirdParty').isFalse(),
                    ]
                  : []),
              ]);
            const records = repository(connection);
            const [data, total] = await Promise.all([
              records.findMany({
                filter,
                sort: (sort) => [
                  sort.field('createdAt').desc(),
                  sort.field('id').asc(),
                ],
                limit: query.pageSize,
                offset: (query.page - 1) * query.pageSize,
              }),
              records.count({ filter }),
            ]);
            return c.json({
              data,
              meta: { total, page: query.page, pageSize: query.pageSize },
            });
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
