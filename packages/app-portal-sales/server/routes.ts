import { randomUUID } from 'node:crypto';
import { definePortalApiRoutes, type PortalApiEnv } from '@nocobase/app-plugin-multi-portal/server/http';
import manifest from '../package.json' with { type: 'json' };
import {
  databaseManagerToken,
  isUniqueConstraintViolation,
  type DatabaseConnection,
  type FindManyOptions,
  type RepositoryRecord,
} from '@nocobase/db';
import {
  ApiError,
  type AppApiRouteContribution,
  apiValidator,
  dataResponse,
  describeRoute,
  executeIdempotentMutation,
  repositoryIdempotencyToken,
} from '@nocobase/app-server/router';
import type { AppPluginApplication } from "@nocobase/app-server/plugins";
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import {
  requireSalesRecord,
  salesAccess,
  salesStages,
} from './providers/sales.js';

type Env = PortalApiEnv;
const pageSize = 20;
const pageNumber = z.coerce.number().int().min(1).max(100000000).default(1);
function pageOptions(page: number): FindManyOptions<RepositoryRecord> {
  return { offset: (page - 1) * pageSize, limit: pageSize + 1,
    sort: (s) => s.field('id').asc() };
}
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
    description: `Requires the sales.portal.${action} business action.`,
    tags: ['Sales'],
    'x-cli': { action: `sales.portal.${action}` },
    responses: { [status]: dataResponse(z.unknown()) },
  });
}

const routes: AppApiRouteContribution<AppPluginApplication> = definePortalApiRoutes({ manifest, createRouter: (app) => {
  const connection = app.container.resolve(databaseManagerToken).connection();
  const idempotency = app.container.resolve(repositoryIdempotencyToken);
  const router = new Hono<Env>();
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
        domain: 'portalCenter',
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
        domain: 'portalCenter',
        message: 'A matching sales record already exists.',
      });
    }
  }

  router.get(
    '/workspace',
    describe('salesWorkspace', 'Read customers and opportunities', 'view'),
    apiValidator(
      'query',
      z.object({
        customerPage: pageNumber,
        opportunityPage: pageNumber,
        relatedPage: pageNumber,
        stage: z.enum(salesStages).optional(),
        customerId: z.uuid().optional(),
        opportunityId: z.uuid().optional(),
      }),
    ),
    async (c) => {
      const query = c.req.valid('query');
      const access = await salesAccess(c.get('authz'), 'view');
      const customers = access(connection, 'salesCustomers');
      const opportunities = access(connection, 'salesOpportunities');
      const [customerRows, opportunityRows, counts, customer, opportunity] =
        await Promise.all([
          customers.findMany(pageOptions(query.customerPage)),
          opportunities.findMany({
            ...pageOptions(query.opportunityPage),
            filter: query.stage ? { stage: query.stage } : undefined,
          }),
          opportunities.groupBy({
            by: ['stage'],
            aggregate: (a) => ({ total: a.count() }),
          }),
          query.customerId &&
            customers.findOne({ filter: { id: query.customerId } }),
          query.opportunityId &&
            opportunities.findOne({ filter: { id: query.opportunityId } }),
        ]);
      const visible = opportunityRows.slice(0, pageSize);
      const ids = [
        ...new Set(
          visible
            .map((row) => row.customerId)
            .filter((id): id is string => typeof id === 'string'),
        ),
      ];
      const [names, related] = await Promise.all([
        ids.length
          ? customers.findMany({
              filter: (f) => f.or(ids.map((id) => f.string('id').eq(id))),
              select: (s) => s.fields('id', 'name'),
              limit: pageSize,
            })
          : [],
        customer && query.customerId
          ? opportunities.findMany({
              ...pageOptions(query.relatedPage),
              filter: { customerId: query.customerId },
            })
          : [],
      ]);
      return c.json({
        data: {
          customers: customerRows.slice(0, pageSize),
          opportunities: visible,
          customerNames: Object.fromEntries(
            names.flatMap((row) =>
              typeof row.id === 'string' && typeof row.name === 'string'
                ? [[row.id, row.name] as const]
                : [],
            ),
          ),
          stageCounts: Object.fromEntries(
            counts.flatMap((row) =>
              typeof row.stage === 'string'
                ? [[row.stage, row.total] as const]
                : [],
            ),
          ),
          customer,
          opportunity,
          related: related.slice(0, pageSize),
          moreCustomers: customerRows.length > pageSize,
          moreOpportunities: opportunityRows.length > pageSize,
          moreRelated: related.length > pageSize,
        },
      });
    },
  );
  router.get(
    '/opportunities/:id/followUps',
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
    '/customers',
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
    '/opportunities',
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
    '/opportunities/:id/followUps',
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
    '/opportunities/:id',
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
  return router;
} });

export default routes;
