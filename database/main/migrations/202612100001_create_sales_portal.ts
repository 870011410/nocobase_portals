import { defineMigration, type MigrationDefinition } from '@nocobase/db';

const migration: MigrationDefinition = defineMigration({
  name: '202612100001_create_sales_portal',
  async up({ builder }) {
    await builder.createCollection('salesCustomers', (c) => {
      c.string('id', { length: 64 }).primary().notNull();
      c.string('name').notNull();
      c.string('company').notNull();
      c.string('phone').nullable();
      c.string('email').nullable();
      c.unique(['name', 'company']);
    });
    await builder.createCollection('salesOpportunities', (c) => {
      c.string('id', { length: 64 }).primary().notNull();
      c.string('customerId', { length: 64 }).notNull().references({ collection: 'salesCustomers', field: 'id' });
      c.string('title').notNull();
      c.decimal('amount', { precision: 12, scale: 2 }).notNull().defaultTo(0);
      c.enum('stage', { values: ['lead', 'qualified', 'proposal', 'won', 'lost'] }).notNull().defaultTo('lead');
      c.index(['customerId']);
    });
    await builder.createCollection('salesFollowUps', (c) => {
      c.string('id', { length: 64 }).primary().notNull();
      c.string('opportunityId', { length: 64 }).notNull().references({ collection: 'salesOpportunities', field: 'id' });
      c.text('content').notNull();
      c.datetimeTz('followedAt').notNull();
      c.index(['opportunityId']);
    });
  },
  async down({ builder }) {
    await builder.dropCollection('salesFollowUps');
    await builder.dropCollection('salesOpportunities');
    await builder.dropCollection('salesCustomers');
  },
});

export default migration;
