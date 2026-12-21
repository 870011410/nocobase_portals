import { defineSeed } from '@nocobase/db';

// Kept inline so this seed stays self-contained and does not follow later changes to the application dictionaries.
const companies = [
  '福州东西',
  '美国东西',
  '香港二号',
  '德国二号',
  '香港东西',
  '德国东西',
];
const factories = companies;
const types = ['供应商仓', '销售渠道仓', '国内自有仓', '海外中转仓', '在途仓-海外中转'];
const regions = ['CN', 'US', 'AU', 'CA', 'EU', 'UK', 'MX', 'NA', 'HK', 'DE', 'JP', 'SG'];
const timezones = [
  'Asia/Shanghai',
  'Asia/Hong_Kong',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Australia/Sydney',
];
const countries = [
  '中国',
  '美国',
  '中国香港',
  '德国',
  '英国',
  '澳大利亚',
  '加拿大',
  '墨西哥',
  '日本',
  '新加坡',
];
const transitWarehouses = ['默认在途仓', '海外在途仓', '跨境电商在途仓'];
const pendingWarehouses = ['默认待处理仓', '质检待处理仓', '退货待处理仓'];
const purposeCodes = ['PUR-001', 'PUR-002', 'PUR-003'];
const physicalWarehouses = ['物理仓A', '物理仓B', '物理仓C'];

export default defineSeed({
  name: '202612210002_sample_inventory_warehouses',
  sample: true,
  async run({ repository }) {
    const warehouses = repository('inventoryWarehouses');
    for (let index = 0; index < 24; index += 1) {
      const n = index + 1;
      const code = 'WH-' + String(n).padStart(2, '0');
      const id = '30000000-0000-4000-8000-' + String(n).padStart(12, '0');
      if (await warehouses.exists({ filter: { id } })) continue;
      if (await warehouses.exists({ filter: { code } })) continue;
      const company = companies[index % companies.length];
      const factory = factories[(index + 2) % factories.length];
      const type = types[index % types.length];
      const enableWms = index % 4 === 0;
      const fixedBatch = index % 3 === 0;
      const createdAt = new Date(
        Date.UTC(2026, 10, 30 - index, 9, 10, index),
      ).toISOString();
      await warehouses.createOne({
        values: {
          id,
          code,
          name: company + type + String(n),
          status: index % 2 === 0 ? 'official' : 'draft',
          warehouseCode:
            index % 3 === 0 ? '' : 'YC-' + String(n).padStart(3, '0'),
          company,
          factory,
          type,
          region: regions[index % regions.length],
          timezone: timezones[index % timezones.length],
          country: countries[index % countries.length],
          enabled: index % 3 !== 0,
          purposeTransit: transitWarehouses[index % transitWarehouses.length],
          pendingInventory: pendingWarehouses[index % pendingWarehouses.length],
          purposeCode: purposeCodes[index % purposeCodes.length],
          fixedBatch,
          fixedBatchCode: fixedBatch ? 'BATCH-' + code : '',
          physicalWarehouse:
            physicalWarehouses[index % physicalWarehouses.length],
          enableWms,
          wmsWarehouse: enableWms ? 'WMS-' + code : '',
          syncInventory: index % 5 === 0,
          externalPartner: index % 6 === 0,
          thirdParty: index % 7 === 0,
          frontWarehouse: index % 8 === 0,
          addressName: company + '地址' + n,
          contact: '联系人' + n,
          mobile: '1380000' + String(n).padStart(4, '0'),
          phone: '',
          email: '',
          postalCode: '',
          province: '',
          detailAddress: '示例详细地址' + code,
          createdAt,
          createdBy: '示例数据',
          updatedAt: createdAt,
          updatedBy: '示例数据',
        },
      });
    }
  },
});
