import { defineSeed } from '@nocobase/db';

export default defineSeed({
  name: '202612130002_sample_inventory_suppliers',
  sample: true,
  async run({ repository }) {
    const suppliers = repository('inventorySuppliers');
    const id = '20000000-0000-4000-8000-000000000001';
    const code = 'HARBOR-SUPPLY';
    if (await suppliers.exists({ filter: { id } })) return;
    if (await suppliers.exists({ filter: { code } })) return;
    await suppliers.createOne({
      values: {
        id,
        code,
        name: 'Harbor Supply',
        contact: 'Morgan Lee',
        phone: '555-0100',
        status: 'active',
      },
    });
  },
});
