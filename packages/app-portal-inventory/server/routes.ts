import { randomUUID } from 'node:crypto';
import {
  definePortalApiRoutes,
  type PortalApiEnv,
} from '@nocobase/app-plugin-multi-portal/server/http';
import manifest from '../package.json' with { type: 'json' };
import {
  databaseManagerToken,
  isUniqueConstraintViolation,
  type FilterBuilder,
} from '@nocobase/db';
import {
  ApiError,
  type AppApiRouteContribution,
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
import { requireSupplier, supplierAccess } from './providers/suppliers.js';
type Env = PortalApiEnv;
const supplierIdParam = z.object({ id: z.uuid() });
const supplierListQuery = z.object({
  q: z.string().trim().max(100).optional().default(''),
  status: z.enum(['active', 'inactive']).optional(),
  page: z.coerce.number().int().min(1).max(100_000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});
const supplierInput = z.strictObject({
  name: z.string().trim().min(1).max(255),
  code: z
    .string()
    .trim()
    .min(1)
    .transform((code) => code.toUpperCase())
    .pipe(z.string().max(64)),
  contact: z.string().trim().max(100),
  phone: z.string().trim().max(100),
  status: z.enum(['active', 'inactive']),
});
const idParam = apiValidator('param', supplierIdParam);
const keyHeader = apiValidator(
  'header',
  z.object({ 'idempotency-key': z.string().min(1).max(255) }),
);

function describe(
  operationId: string,
  summary: string,
  action: string,
  response: ReturnType<typeof dataResponse>,
  status: 200 | 201 = 200,
) {
  return describeRoute({
    operationId,
    summary,
    description: `Requires the inventory.portal.${action} business action.`,
    tags: ['Inventory'],
    'x-cli': { action: `inventory.portal.${action}` },
    responses: { [status]: response },
  });
}

const routes: AppApiRouteContribution<AppPluginApplication> =
  definePortalApiRoutes({
    manifest,
    createRouter: (app) => {
      const connection = app.container
        .resolve(databaseManagerToken)
        .connection();
      const idempotency = app.container.resolve(repositoryIdempotencyToken);
      const router = new Hono<Env>();

      async function mutate(
        c: Context<Env>,
        key: string,
        operation: string,
        input: unknown,
        action: 'create' | 'edit',
        execute: (
          transaction: typeof connection,
          access: Awaited<ReturnType<typeof supplierAccess>>,
        ) => Promise<string>,
      ) {
        const access = await supplierAccess(c.get('authz'), action);
        const principal = await idempotency.principal(c);
        if (!principal) {
          throw new ApiError({
            status: 'PERMISSION_DENIED',
            reason: 'INVENTORY_SESSION_REQUIRED',
            domain: 'portalCenter',
            message: 'A signed-in user is required.',
          });
        }
        try {
          const result = await executeIdempotentMutation<{ id: string }>({
            connection,
            principal,
            operation,
            input,
            key,
            authorize: async () => {
              access(connection);
            },
            authorizeReplay: async ({ id }) => {
              await requireSupplier(access(connection), id);
            },
            execute: async (transaction) => ({
              id: await execute(transaction, access),
            }),
          });
          if (result.replayed) c.header('Idempotency-Replayed', 'true');
          return result.data;
        } catch (error) {
          if (!isUniqueConstraintViolation(error)) throw error;
          throw new ApiError({
            status: 'ALREADY_EXISTS',
            reason: 'INVENTORY_SUPPLIER_CODE_EXISTS',
            domain: 'portalCenter',
            message: 'A supplier with this code already exists.',
          });
        }
      }

      router.get(
        '/suppliers',
        describe(
          'inventoryListSuppliers',
          'List suppliers',
          'view',
          listResponse(z.unknown()),
        ),
        apiValidator('query', supplierListQuery),
        async (c) => {
          const access = await supplierAccess(c.get('authz'), 'view');
          const query = c.req.valid('query');
          const repository = access(connection);
          const filter = (builder: FilterBuilder) =>
            builder.and([
              ...(query.q
                ? [
                    builder.or([
                      builder.string('name').includes(query.q, {
                        mode: 'insensitive',
                      }),
                      builder.string('code').includes(query.q, {
                        mode: 'insensitive',
                      }),
                    ]),
                  ]
                : []),
              ...(query.status
                ? [builder.string('status').eq(query.status)]
                : []),
            ]);
          const [data, total] = await Promise.all([
            repository.findMany({
              filter,
              sort: (sort) => [
                sort.field('name').asc(),
                sort.field('id').asc(),
              ],
              limit: query.pageSize,
              offset: (query.page - 1) * query.pageSize,
            }),
            repository.count({ filter }),
          ]);
          return c.json({
            data,
            meta: { total, page: query.page, pageSize: query.pageSize },
          });
        },
      );

      router.get(
        '/suppliers/:id',
        describe(
          'inventoryGetSupplier',
          'Read supplier details',
          'view',
          dataResponse(z.unknown()),
        ),
        idParam,
        async (c) => {
          const access = await supplierAccess(c.get('authz'), 'view');
          const id = c.req.valid('param').id;
          const record = await access(connection).findOne({ filter: { id } });
          if (!record) {
            await requireSupplier(access(connection), id);
          }
          return c.json({ data: record });
        },
      );

      router.post(
        '/suppliers',
        describe(
          'inventoryCreateSupplier',
          'Create supplier',
          'create',
          dataResponse(z.unknown()),
          201,
        ),
        keyHeader,
        apiValidator('json', supplierInput),
        async (c) => {
          const input = c.req.valid('json');
          const data = await mutate(
            c,
            c.req.valid('header')['idempotency-key'],
            'inventory/suppliers/create',
            input,
            'create',
            async (transaction, access) => {
              const id = randomUUID();
              await access(transaction).createOne({ values: { id, ...input } });
              return id;
            },
          );
          return c.json({ data }, 201);
        },
      );

      router.patch(
        '/suppliers/:id',
        describe(
          'inventoryUpdateSupplier',
          'Update supplier',
          'edit',
          dataResponse(z.unknown()),
        ),
        idParam,
        keyHeader,
        apiValidator('json', supplierInput),
        async (c) => {
          const id = c.req.valid('param').id;
          const input = c.req.valid('json');
          const data = await mutate(
            c,
            c.req.valid('header')['idempotency-key'],
            `inventory/suppliers/${id}/edit`,
            input,
            'edit',
            async (transaction, access) => {
              const repository = access(transaction);
              await requireSupplier(repository, id);
              await repository.updateOne({ filter: { id }, values: input });
              return id;
            },
          );
          return c.json({ data });
        },
      );

      return router;
    },
  });

export default routes;
