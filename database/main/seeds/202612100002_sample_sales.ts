import { defineSeed } from '@nocobase/db';

export default defineSeed({
  name: '202612100002_sample_sales',
  sample: true,
  async run({ repository }) {
    const customerId = '10000000-0000-4000-8000-000000000001';
    const opportunityId = '10000000-0000-4000-8000-000000000002';
    const followUpId = '10000000-0000-4000-8000-000000000003';
    const customers = repository('salesCustomers');
    const opportunities = repository('salesOpportunities');
    const followUps = repository('salesFollowUps');
    if (!(await customers.exists({ filter: { id: customerId } }))) {
      const sample = { name: 'Harbor Studio', company: 'Harbor Studio' };
      if (await customers.exists({ filter: sample })) return;
      await customers.createOne({ values: { id: customerId, ...sample } });
    }
    if (!(await opportunities.exists({ filter: { id: opportunityId } }))) {
      await opportunities.createOne({ values: { id: opportunityId, customerId, title: 'Workspace renewal', amount: 4500, stage: 'proposal' } });
    }
    if (!(await followUps.exists({ filter: { id: followUpId } }))) {
      await followUps.createOne({ values: { id: followUpId, opportunityId, content: 'Confirmed the proposal review with procurement.', followedAt: '2026-12-01T10:00:00Z' } });
    }
  },
});
