import {
  authorizationToken,
  type AuthorizationContext,
} from '@nocobase/app-plugin-authorization/server';
import { AuthorizationDeniedError } from '@nocobase/authorization/core';
import { ServiceProvider } from '@nocobase/service-provider';
import type { Application } from '@nocobase/app-server/application';
import { ApiError } from '@nocobase/app-server/router';
import type { DatabaseConnection } from '@nocobase/db';
import { salesPortalResource } from '../sales-resources.js';

export const salesStages = [
  'lead',
  'qualified',
  'proposal',
  'won',
  'lost',
] as const;

const collectionTitles = {
  salesCustomers: 'Customers',
  salesOpportunities: 'Opportunities',
  salesFollowUps: 'Follow-ups',
};
type SalesCollection = keyof typeof collectionTitles;

export async function salesAccess(
  authorization: AuthorizationContext,
  action: 'view' | 'create' | 'edit',
) {
  const decision = await authorization.authorize({
    resource: { type: 'composite', id: 'sales.portal' },
    action,
  });
  if (decision.effect === 'deny') throw new AuthorizationDeniedError(decision);
  return (connection: DatabaseConnection, collection: SalesCollection) => {
    const policy = decision.conditions?.database?.[collection];
    if (!policy) throw new AuthorizationDeniedError(decision);
    return connection.repository(collection).withPolicy(policy);
  };
}

export async function requireSalesRecord(
  repository: ReturnType<Awaited<ReturnType<typeof salesAccess>>>,
  id: string,
) {
  const record = await repository.findOne({ filter: { id } });
  if (!record)
    throw new ApiError({
      status: 'NOT_FOUND',
      reason: 'SALES_RECORD_NOT_FOUND',
      domain: 'sales',
      message: 'The sales record is unavailable.',
    });
  return record;
}

export default class SalesProvider extends ServiceProvider<Application> {
  readonly name = 'app/sales';

  override async boot(): Promise<void> {
    const authz = this.app.container.resolve(authorizationToken);
    for (const [name, title] of Object.entries(collectionTitles)) {
      authz.database.collections.add({ name, title });
    }
    const reference = authz.compositeResources.define(salesPortalResource);
    authz.ui.sections.add({
      name: 'sales',
      title: 'Sales',
      parent: 'business',
    });
    authz.ui.place(reference, { section: 'sales' });
  }
}
