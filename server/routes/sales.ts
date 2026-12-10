import { randomUUID } from 'node:crypto';
import {
  authenticationToken,
  type AuthEnv,
} from '@nocobase/app-plugin-authentication';
import {
  authorizationToken,
  type AuthorizationEnv,
} from '@nocobase/app-plugin-authorization/server';
import {
  databaseManagerToken,
  isUniqueConstraintViolation,
  type DatabaseConnection,
} from '@nocobase/db';
import {
  ApiError,
  apiErrorHandler,
  apiValidator,
  dataResponse,
  defineApiRoutes,
  describeRoute,
  executeIdempotentMutation,
  repositoryIdempotencyToken,
} from '@nocobase/app-server/router';
import type { Application } from '@nocobase/app-server/application';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import {
  requireSalesRecord,
  salesAccess,
  salesStages,
} from '../providers/sales.js';

type Env = AuthEnv & AuthorizationEnv;
const text = z.string().trim().min(1).max(255);
const idParam = apiValidator('param', z.object({ id: z.uuid() }));
const keyHeader = apiValidator(
  'header',
  z.object({ 'idempotency-key': z.string() }),
);

function describe(
  operationId: string,
  summary: string,
  action: string,
  status: 200 | 201 = 200,
) {
  return describeRoute({
    operationId,
    summary,
    tags: ['Sales'],
    'x-cli': { action: `sales.portal.${action}` },
    responses: { [status]: dataResponse(z.unknown()) },
  });
}

export default defineApiRoutes((app: Application) => {
  const connection = app.container.resolve(databaseManagerToken).connection();
  const authz = app.container.resolve(authorizationToken);
  const idempotency = app.container.resolve(repositoryIdempotencyToken);
  const router = new Hono<Env>();
  router.onError(apiErrorHandler);
  router.use(
    '/sales/*',
    app.container.resolve(authenticationToken).required(),
    authz.middleware(),
  );

  async function mutate(
    c: Context<Env>,
    key: string,
    operation: string,
    input: unknown,
    action: 'create' | 'edit',
    collection: Parameters<Awaited<ReturnType<typeof salesAccess>>>[1],
    execute: (
      tx: DatabaseConnection,
      access: Awaited<ReturnType<typeof salesAccess>>,
    ) => Promise<string>,
  ) {
    const authorization = c.get('authz');
    const access = await salesAccess(authorization, action);
    const principal = await idempotency.principal(c);
    if (!principal)
      throw new ApiError({
        status: 'PERMISSION_DENIED',
        reason: 'SALES_SESSION_REQUIRED',
        domain: 'sales',
        message: 'A signed-in user is required.',
      });
    try {
      const result = await executeIdempotentMutation<{ id: string }>({
        connection,
        principal,
        operation,
        input,
        key,
        authorize: async () => {
          access(connection, collection);
        },
        authorizeReplay: async ({ id }) => {
          await requireSalesRecord(access(connection, collection), id);
        },
        execute: async (tx) => ({ id: await execute(tx, access) }),
      });
      if (result.replayed) c.header('Idempotency-Replayed', 'true');
      return result.data;
    } catch (error) {
      if (!isUniqueConstraintViolation(error)) throw error;
      throw new ApiError({
        status: 'ALREADY_EXISTS',
        reason: 'SALES_RECORD_EXISTS',
        domain: 'sales',
        message: 'A matching sales record already exists.',
      });
    }
  }

  router.get(
    '/sales/workspace',
    describe('salesWorkspace', 'Read customers and opportunities', 'view'),
    async (c) => {
      const access = await salesAccess(c.get('authz'), 'view');
      const [customers, opportunities] = await Promise.all([
        access(connection, 'salesCustomers').findMany({}),
        access(connection, 'salesOpportunities').findMany({}),
      ]);
      return c.json({ data: { customers, opportunities } });
    },
  );
  router.get(
    '/sales/opportunities/:id/followUps',
    describe('salesFollowUps', 'List opportunity follow-ups', 'view'),
    idParam,
    async (c) => {
      const access = await salesAccess(c.get('authz'), 'view');
      const id = c.req.valid('param').id;
      await requireSalesRecord(access(connection, 'salesOpportunities'), id);
      return c.json({
        data: await access(connection, 'salesFollowUps').findMany({
          filter: { opportunityId: id },
        }),
      });
    },
  );
  router.post(
    '/sales/customers',
    describe('salesCreateCustomer', 'Create customer', 'create', 201),
    keyHeader,
    apiValidator(
      'json',
      z.strictObject({
        name: text,
        company: text,
        phone: z.string().trim().max(100),
        email: z.union([z.literal(''), z.email().max(255)]),
      }),
    ),
    async (c) => {
      const input = c.req.valid('json');
      const data = await mutate(
        c,
        c.req.valid('header')['idempotency-key'],
        'sales/customers/create',
        input,
        'create',
        'salesCustomers',
        async (tx, access) => {
          const id = randomUUID();
          await access(tx, 'salesCustomers').createOne({
            values: { id, ...input },
          });
          return id;
        },
      );
      return c.json({ data }, 201);
    },
  );
  router.post(
    '/sales/opportunities',
    describe('salesCreateOpportunity', 'Create opportunity', 'create', 201),
    keyHeader,
    apiValidator(
      'json',
      z.strictObject({
        customerId: z.uuid(),
        title: text,
        amount: z.number().min(0).max(9999999999.99),
      }),
    ),
    async (c) => {
      const input = c.req.valid('json');
      const data = await mutate(
        c,
        c.req.valid('header')['idempotency-key'],
        'sales/opportunities/create',
        input,
        'create',
        'salesOpportunities',
        async (tx, access) => {
          await requireSalesRecord(
            access(tx, 'salesCustomers'),
            input.customerId,
          );
          const id = randomUUID();
          await access(tx, 'salesOpportunities').createOne({
            values: { id, ...input, stage: 'lead' },
          });
          return id;
        },
      );
      return c.json({ data }, 201);
    },
  );
  router.post(
    '/sales/opportunities/:id/followUps',
    describe('salesCreateFollowUp', 'Record follow-up', 'create', 201),
    idParam,
    keyHeader,
    apiValidator(
      'json',
      z.strictObject({ content: z.string().trim().min(1).max(5000) }),
    ),
    async (c) => {
      const opportunityId = c.req.valid('param').id;
      const input = c.req.valid('json');
      const data = await mutate(
        c,
        c.req.valid('header')['idempotency-key'],
        `sales/opportunities/${opportunityId}/followUps/create`,
        input,
        'create',
        'salesFollowUps',
        async (tx, access) => {
          await requireSalesRecord(
            access(tx, 'salesOpportunities'),
            opportunityId,
          );
          const id = randomUUID();
          await access(tx, 'salesFollowUps').createOne({
            values: {
              id,
              opportunityId,
              content: input.content,
              followedAt: new Date().toISOString(),
            },
          });
          return id;
        },
      );
      return c.json({ data }, 201);
    },
  );
  router.patch(
    '/sales/opportunities/:id',
    describe('salesUpdateOpportunity', 'Edit opportunity stage', 'edit'),
    idParam,
    keyHeader,
    apiValidator('json', z.strictObject({ stage: z.enum(salesStages) })),
    async (c) => {
      const id = c.req.valid('param').id;
      const input = c.req.valid('json');
      const data = await mutate(
        c,
        c.req.valid('header')['idempotency-key'],
        `sales/opportunities/${id}/edit`,
        input,
        'edit',
        'salesOpportunities',
        async (tx, access) => {
          const opportunities = access(tx, 'salesOpportunities');
          await requireSalesRecord(opportunities, id);
          await opportunities.updateOne({ filter: { id }, values: input });
          return id;
        },
      );
      return c.json({ data });
    },
  );
  return new Hono().route('/', router);
});
