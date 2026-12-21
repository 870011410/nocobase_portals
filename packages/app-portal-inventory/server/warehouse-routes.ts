import { randomUUID } from 'node:crypto';
import { type PortalApiEnv } from '@nocobase/app-plugin-multi-portal/server/http';
import {
  databaseManagerToken,
  isUniqueConstraintViolation,
  type FilterBuilder,
} from '@nocobase/db';
import {
  ApiError,
  apiErrorResponses,
  apiValidator,
  dataResponse,
  describeRoute,
  executeIdempotentMutation,
  listResponse,
  repositoryIdempotencyToken,
} from '@nocobase/app-server/router';
import type { AppPluginApplication } from '@nocobase/app-server/plugins';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { warehouseAccess } from '../shared/warehouse-access.js';
import {
  authorizeWarehouses,
  requireWarehouse,
  warehouseNotFound,
} from './providers/warehouses.js';
import {
  toWarehouseView,
  warehouseFields,
  warehouseIdParam,
  warehouseListQuery,
  warehouseView,
  type WarehouseFields,
} from './warehouse-schemas.js';

type Env = PortalApiEnv;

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

/** The display name recorded as creator / updater, taken from the signed-in session. */
function actorOf(c: Context<Env>): string {
  const user = (c.var.auth?.user ?? undefined) as
    { name?: unknown; username?: unknown; email?: unknown } | undefined;
  for (const value of [user?.name, user?.username, user?.email]) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export function createWarehouseRouter(app: AppPluginApplication): Hono<Env> {
  const connection = app.container.resolve(databaseManagerToken).connection();
  const idempotency = app.container.resolve(repositoryIdempotencyToken);
  const router = new Hono<Env>();

  async function save(
    c: Context<Env>,
    key: string,
    input: WarehouseFields,
    id?: string,
  ): Promise<{ id: string }> {
    const access = await authorizeWarehouses(
      c.var.authz,
      id ? 'edit' : 'create',
    );
    const principal = await idempotency.principal(c);
    if (!principal) {
      throw new ApiError({
        status: 'PERMISSION_DENIED',
        domain: 'portalCenter',
        reason: 'INVENTORY_SESSION_REQUIRED',
        message: 'A signed-in user is required.',
      });
    }
    const actor = actorOf(c);
    const now = new Date().toISOString();
    try {
      const result = await executeIdempotentMutation<{ id: string }>({
        connection,
        principal,
        key,
        input,
        operation: id
          ? 'inventory/warehouses/' + id + '/edit'
          : 'inventory/warehouses/create',
        authorize: async () => {
          access(connection);
        },
        authorizeReplay: async (data) => {
          await requireWarehouse(access(connection), data.id);
        },
        execute: async (transaction) => {
          const repository = access(transaction);
          const { enabled, ...fields } = input;
          if (id) {
            await requireWarehouse(repository, id);
            await repository.updateOne({
              filter: { id },
              values: {
                ...fields,
                ...(enabled === undefined ? {} : { enabled }),
                updatedAt: now,
                updatedBy: actor,
              } as never,
            });
            return { id };
          }
          const newId = randomUUID();
          await repository.createOne({
            values: {
              id: newId,
              ...fields,
              enabled: enabled ?? true,
              status: 'draft',
              createdAt: now,
              createdBy: actor,
              updatedAt: now,
              updatedBy: actor,
            } as never,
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
        message: 'This inventory location code is already in use.',
      });
    }
  }

  router.get(
    '/warehouses',
    describe(
      'inventoryListWarehouses',
      'List warehouses',
      'view',
      listResponse(warehouseView),
    ),
    apiValidator('query', warehouseListQuery),
    async (c) => {
      const repository = (await authorizeWarehouses(c.var.authz, 'view'))(
        connection,
      );
      const query = c.req.valid('query');
      const flag = (
        builder: FilterBuilder,
        field: 'enabled' | 'enableWms' | 'syncInventory' | 'thirdParty',
        value: boolean | undefined,
      ) =>
        value === undefined
          ? []
          : [
              value
                ? builder.boolean(field).isTrue()
                : builder.boolean(field).isFalse(),
            ];
      const filter = (builder: FilterBuilder) =>
        builder.and([
          ...(query.q
            ? [
                builder.or([
                  builder
                    .string('code')
                    .includes(query.q, { mode: 'insensitive' }),
                  builder
                    .string('name')
                    .includes(query.q, { mode: 'insensitive' }),
                  builder
                    .string('easyWarehouseCode')
                    .includes(query.q, { mode: 'insensitive' }),
                ]),
              ]
            : []),
          ...(query.status ? [builder.string('status').eq(query.status)] : []),
          ...flag(builder, 'enabled', query.enabled),
          ...flag(builder, 'enableWms', query.enableWms),
          ...flag(builder, 'syncInventory', query.syncInventory),
          ...flag(builder, 'thirdParty', query.thirdParty),
        ]);
      const [rows, total] = await Promise.all([
        repository.findMany({
          filter,
          sort: (sort) => [
            sort.field('createdAt').desc().nullsLast(),
            sort.field('id').asc(),
          ],
          limit: query.pageSize,
          offset: (query.page - 1) * query.pageSize,
        }),
        repository.count({ filter }),
      ]);
      return c.json({
        data: rows.map((row) =>
          toWarehouseView(row as Record<string, unknown>),
        ),
        meta: { total, page: query.page, pageSize: query.pageSize },
      });
    },
  );

  router.get(
    '/warehouses/:id',
    describe(
      'inventoryGetWarehouse',
      'Read a warehouse',
      'view',
      dataResponse(warehouseView),
    ),
    apiValidator('param', warehouseIdParam),
    async (c) => {
      const repository = (await authorizeWarehouses(c.var.authz, 'view'))(
        connection,
      );
      const id = c.req.valid('param').id;
      const record = await repository.findOne({ filter: { id } });
      if (!record) throw warehouseNotFound();
      return c.json({
        data: toWarehouseView(record as Record<string, unknown>),
      });
    },
  );

  router.post(
    '/warehouses',
    describe(
      'inventoryCreateWarehouse',
      'Create a warehouse',
      'create',
      dataResponse(saved),
      201,
    ),
    keyHeader,
    apiValidator('json', warehouseFields),
    async (c) => {
      const data = await save(
        c,
        c.req.valid('header')['idempotency-key'],
        c.req.valid('json'),
      );
      return c.json({ data }, 201);
    },
  );

  router.patch(
    '/warehouses/:id',
    describe(
      'inventoryEditWarehouse',
      'Edit a warehouse',
      'edit',
      dataResponse(saved),
    ),
    apiValidator('param', warehouseIdParam),
    keyHeader,
    apiValidator('json', warehouseFields),
    async (c) => {
      const data = await save(
        c,
        c.req.valid('header')['idempotency-key'],
        c.req.valid('json'),
        c.req.valid('param').id,
      );
      return c.json({ data });
    },
  );

  return router;
}
