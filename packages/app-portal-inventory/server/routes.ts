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
import { authorizeWarehouses, requireWarehouse } from './providers/warehouses.js';
import { warehouseInput } from './warehouse-schemas.js';

const idParam = apiValidator('param', z.object({ id: z.uuid() }));
const listQuery = apiValidator(
  'query',
  z.object({
    search: z.string().trim().max(100).optional().default(''),
    status: z.enum(['draft', 'official']).optional(),
    enabled: z.enum(['true', 'false']).optional(),
    enableWms: z.enum(['true', 'false']).optional(),
    syncInventory: z.enum(['true', 'false']).optional(),
    thirdParty: z.enum(['true', 'false']).optional(),
    page: z.coerce.number().int().min(1).max(100_000).optional().default(1),
    pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
  }),
);
const keyHeader = apiValidator(
  'header',
  z.object({ 'idempotency-key': z.string().min(1).max(255) }),
);
const saved = z.object({ id: z.uuid() });

function describe(
  operationId: string,
  summary: string,
  action: 'view' | 'create' | 'edit',
  response: ReturnType<typeof dataResponse>,
  status: 200 | 201 = 200,
) {
  const permission = warehouseAccess.id + '.' + action;
  return describeRoute({
    operationId,
    summary,
    tags: ['Inventory'],
    description: 'Requires the ' + permission + ' business action.',
    'x-cli': { action: permission },
    responses: { ...apiErrorResponses, [status]: response },
  });
}

function actorName(c: Context<PortalApiEnv>): string {
  const user = c.get('auth')?.user;
  return (user?.name || user?.email || '').trim();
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
        input: z.output<typeof warehouseInput>,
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
        const actor = actorName(c);
        const now = new Date().toISOString();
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
                await requireWarehouse(records, id);
                await records.updateOne({
                  filter: { id },
                  values: { ...input, updatedAt: now, updatedBy: actor },
                });
                return { id };
              }
              const newId = randomUUID();
              await records.createOne({
                values: {
                  id: newId,
                  ...input,
                  status: 'draft',
                  createdAt: now,
                  createdBy: actor,
                  updatedAt: now,
                  updatedBy: actor,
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
          describe(
            'inventoryListWarehouses',
            'List warehouses',
            'view',
            listResponse(z.unknown()),
          ),
          listQuery,
          async (c) => {
            const repository = await authorizeWarehouses(c.var.authz, 'view');
            const query = c.req.valid('query');
            const filter = (builder: FilterBuilder) =>
              builder.and([
                ...(query.search
                  ? [
                      builder.or([
                        builder
                          .string('code')
                          .includes(query.search, { mode: 'insensitive' }),
                        builder
                          .string('name')
                          .includes(query.search, { mode: 'insensitive' }),
                        builder
                          .string('warehouseCode')
                          .includes(query.search, { mode: 'insensitive' }),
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
                ...(query.enableWms
                  ? [
                      query.enableWms === 'true'
                        ? builder.boolean('enableWms').isTrue()
                        : builder.boolean('enableWms').isFalse(),
                    ]
                  : []),
                ...(query.syncInventory
                  ? [
                      query.syncInventory === 'true'
                        ? builder.boolean('syncInventory').isTrue()
                        : builder.boolean('syncInventory').isFalse(),
                    ]
                  : []),
                ...(query.thirdParty
                  ? [
                      query.thirdParty === 'true'
                        ? builder.boolean('thirdParty').isTrue()
                        : builder.boolean('thirdParty').isFalse(),
                    ]
                  : []),
              ]);
            const scoped = repository(connection);
            const [data, total] = await Promise.all([
              scoped.findMany({
                filter,
                sort: (sort) => [
                  sort.field('createdAt').desc(),
                  sort.field('code').asc(),
                ],
                limit: query.pageSize,
                offset: (query.page - 1) * query.pageSize,
              }),
              scoped.count({ filter }),
            ]);
            return c.json({
              data,
              meta: { total, page: query.page, pageSize: query.pageSize },
            });
          },
        )
        .get(
          '/warehouses/:id',
          describe(
            'inventoryGetWarehouse',
            'Read warehouse details',
            'view',
            dataResponse(z.unknown()),
          ),
          idParam,
          async (c) => {
            const repository = await authorizeWarehouses(c.var.authz, 'view');
            const id = c.req.valid('param').id;
            const record = await repository(connection).findOne({ filter: { id } });
            if (!record) {
              await requireWarehouse(repository(connection), id);
            }
            return c.json({ data: record });
          },
        )
        .post(
          '/warehouses',
          describe(
            'inventoryCreateWarehouse',
            'Create warehouse',
            'create',
            dataResponse(saved),
            201,
          ),
          keyHeader,
          apiValidator('json', warehouseInput),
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
          describe(
            'inventoryEditWarehouse',
            'Edit warehouse',
            'edit',
            dataResponse(saved),
          ),
          idParam,
          keyHeader,
          apiValidator('json', warehouseInput),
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
