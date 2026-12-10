import { defineCompositeResource, type CompositeResourceBuilder, type DataScopeValue } from '@nocobase/authorization/core';
import { defineDatabasePermission } from '@nocobase/app-plugin-authorization/server';

const customers = defineDatabasePermission((p) =>
  p.collection('salesCustomers').read('*'),
);
const opportunities = defineDatabasePermission((p) =>
  p.collection('salesOpportunities').read('*'),
);
const followUps = defineDatabasePermission((p) =>
  p.collection('salesFollowUps').read('*'),
);

type SalesScopes = Record<"customers" | "opportunities" | "followUps", DataScopeValue>;

export const salesPortalResource: CompositeResourceBuilder<{
  view: SalesScopes;
  create: SalesScopes;
  edit: Pick<SalesScopes, "opportunities">;
}> = defineCompositeResource(
  'sales.portal',
  (r) =>
    r
      .title('Sales portal')
      .action('view', (a) =>
        a
          .title('View')
          .grant('customers', customers)
          .grant('opportunities', opportunities)
          .grant('followUps', followUps),
      )
      .action('create', (a) =>
        a
          .title('Create')
          .grant(
            'customers',
            customers.create(['id', 'name', 'company', 'phone', 'email']),
          )
          .grant(
            'opportunities',
            opportunities.create([
              'id',
              'customerId',
              'title',
              'stage',
              'amount',
            ]),
          )
          .grant(
            'followUps',
            followUps.create(['id', 'opportunityId', 'content', 'followedAt']),
          ),
      )
      .action('edit', (a) =>
        a.title('Edit').grant('opportunities', opportunities.update(['stage'])),
      ),
);
