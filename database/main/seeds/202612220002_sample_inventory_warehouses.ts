import { defineSeed } from '@nocobase/db';

// Kept inline so the sample stays self-contained and does not follow later changes to the application dictionaries.
const companies = [
  '福州东西',
  '美国东西',
  '香港二号',
  '德国二号',
  '香港东西',
  '德国东西',
];
const types = [
  '供应商仓',
  '销售渠道仓',
  '国内自有仓',
  '海外中转仓',
  '在途仓-海外中转',
];
const regions = [
  'CN',
  'US',
  'AU',
  'CA',
  'EU',
  'UK',
  'MX',
  'NA',
  'HK',
  'DE',
  'JP',
  'SG',
];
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
const provinces = ['福建省', '加利福尼亚州', '香港', '巴伐利亚州', '大伦敦', '新南威尔士州'];
const transitWarehouses = ['默认在途仓', '海外在途仓', '跨境电商在途仓'];
const pendingWarehouses = ['默认待处理仓', '质检待处理仓', '退货待处理仓'];
const purposeCodes = ['PUR-001', 'PUR-002', 'PUR-003'];
const physicalWarehouses = ['物理仓A', '物理仓B', '物理仓C'];

/**
 * 24 demo warehouses covering both statuses, both availability values, with and without an EasyCang code, and the
 * type / region combinations the list filters offer. Sample data stays idempotent and never overwrites an existing row.
 */
export default defineSeed({
  name: '202612220002_sample_inventory_warehouses',
  sample: true,
  async run(context) {
    const warehouses = context.repository('inventoryWarehouses');
    for (let index = 0; index < 24; index += 1) {
      const number = index + 1;
      const code = 'WH-' + String(number).padStart(2, '0');
      const id = '30000000-0000-4000-8000-' + String(number).padStart(12, '0');
      if (await warehouses.exists({ filter: { id } })) continue;
      if (await warehouses.exists({ filter: { code } })) continue;
      const company = companies[index % companies.length];
      const factory = companies[(index + 2) % companies.length];
      const type = types[index % types.length];
      const region = regions[index % regions.length];
      const timezone = timezones[index % timezones.length];
      const country = countries[index % countries.length];
      const province = provinces[index % provinces.length];
      const enableWms = index % 2 === 0;
      const fixedBatch = index % 3 === 0;
      const syncInventory = index % 5 === 0;
      const externalPartner = index % 6 === 1;
      const thirdParty = index % 7 === 2;
      const frontWarehouse = index % 8 === 3;
      const createdAt = new Date(
        Date.UTC(2026, 11, 20 - index, 9, 10, index),
      ).toISOString();
      await warehouses.createOne({
        values: {
          id,
          status: index % 3 === 0 ? 'draft' : 'official',
          code,
          name: company + type + String(number).padStart(2, '0'),
          easyWarehouseCode:
            index % 3 === 1 ? '' : 'YC-' + String(number).padStart(3, '0'),
          enabled: index % 2 === 1,
          company,
          factory,
          type,
          region,
          timezone,
          country,
          purposeTransit: transitWarehouses[index % transitWarehouses.length],
          pendingInventory:
            pendingWarehouses[index % pendingWarehouses.length],
          purposeCode: purposeCodes[index % purposeCodes.length],
          fixedBatch,
          fixedBatchCode: fixedBatch ? 'BATCH-' + code : '',
          physicalWarehouse:
            physicalWarehouses[index % physicalWarehouses.length],
          enableWms,
          wmsWarehouse: enableWms ? 'WMS-' + code : '',
          syncInventory,
          externalPartner,
          thirdParty,
          frontWarehouse,
          addressName: company + '收货地址' + String(number).padStart(2, '0'),
          contact: '联系人' + String(number).padStart(2, '0'),
          mobile: '1380000' + String(number).padStart(4, '0'),
          phone: index % 2 === 0 ? '0591-8800' + String(number).padStart(4, '0') : '',
          email: 'warehouse' + String(number).padStart(2, '0') + '@example.com',
          postalCode: String(350000 + number),
          province,
          detailAddress: province + '示例园区' + number + '号楼',
          createdAt,
          createdBy: '示例管理员',
          updatedAt: createdAt,
          updatedBy: '示例管理员',
        },
      });
    }
  },
});
