import { defineSeed } from '@nocobase/db';

type SampleWarehouse = {
  id: string;
  code: string;
  name: string;
  address: string;
  manager: string;
  enabled: boolean;
  status: 'draft' | 'official';
  yicangCode: string;
  company: string;
  factory: string;
  type: string;
  area: string;
  wmsEnabled: boolean;
  syncToYicang: boolean;
  yicangExternalPartner: boolean;
  yicangThirdParty: boolean;
  createdAt: string;
};

const companies = ['华东供应链有限公司', '华南仓储服务有限公司', '跨境电商物流有限公司'];
const factories = ['上海一厂', '苏州二厂', '广州三厂', ''];
const types = ['原料仓', '成品仓', '半成品仓', '退货仓', '中转仓'];
const areas = ['华东', '华南', '华北', '西南'];

const warehouses: SampleWarehouse[] = Array.from({ length: 24 }, (_, index) => {
  const number = String(index + 1).padStart(2, '0');
  return {
    id: '21000000-0000-4000-8000-0000000000' + number,
    code: 'WH-' + number,
    name: '示例仓库 ' + number + ' 号',
    address: '示例地址 ' + number + ' 号',
    manager: '负责人' + number,
    // Alternating enablement keeps both 已启用 and 已停用 rows visible in every type.
    enabled: index % 3 !== 2,
    status: index % 2 === 0 ? 'official' : 'draft',
    // Every fourth warehouse has no 易仓 code, so the empty case is visible too.
    yicangCode: index % 4 === 3 ? '' : 'YC-' + number,
    company: companies[index % companies.length],
    factory: factories[index % factories.length],
    type: types[index % types.length],
    area: areas[index % areas.length],
    wmsEnabled: index % 2 === 0,
    syncToYicang: index % 3 === 0,
    yicangExternalPartner: index % 5 === 1,
    yicangThirdParty: index % 4 === 0,
    createdAt: new Date(
      Date.UTC(2026, 10, 1 + index, 2, 0, 0),
    ).toISOString(),
  };
});

export default defineSeed({
  name: '202612200002_sample_inventory_warehouses',
  sample: true,
  async run(context) {
    const collection = context.repository('inventoryWarehouses');
    for (const warehouse of warehouses) {
      if (await collection.exists({ filter: { id: warehouse.id } })) continue;
      if (await collection.exists({ filter: { code: warehouse.code } }))
        continue;
      await collection.createOne({ values: warehouse });
    }
  },
});
