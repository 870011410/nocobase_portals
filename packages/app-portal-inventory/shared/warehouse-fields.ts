/**
 * Built-in option dictionaries and the canonical field lists of the inventory warehouse pages.
 *
 * Shared by server validation, permission grants and the browser pages so the dropdown options and accepted values stay
 * in one place. The options come from these built-in dictionaries and sample data; this delivery has no option
 * maintenance screens.
 */

export const warehouseStatuses = ['draft', 'official'] as const;
export type WarehouseStatus = (typeof warehouseStatuses)[number];

export const warehouseDictionaries = {
  /** 归属公司 / 所属工厂 */
  companies: [
    '福州东西',
    '美国东西',
    '香港二号',
    '德国二号',
    '香港东西',
    '德国东西',
  ],
  factories: [
    '福州东西',
    '美国东西',
    '香港二号',
    '德国二号',
    '香港东西',
    '德国东西',
  ],
  /** 类型 */
  types: [
    '供应商仓',
    '销售渠道仓',
    '国内自有仓',
    '海外中转仓',
    '在途仓-海外中转',
  ],
  /** 库存区域 */
  regions: [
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
  ],
  /** 结算时区 */
  timezones: [
    'Asia/Shanghai',
    'Asia/Hong_Kong',
    'America/Los_Angeles',
    'Europe/London',
    'Europe/Berlin',
    'Australia/Sydney',
  ],
  /** 国家 / 地区 */
  countries: [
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
  ],
  /** 目的在途仓 */
  transitWarehouses: ['默认在途仓', '海外在途仓', '跨境电商在途仓'],
  /** 待处理存货仓 */
  pendingWarehouses: ['默认待处理仓', '质检待处理仓', '退货待处理仓'],
  /** 目的仓 code */
  purposeCodes: ['PUR-001', 'PUR-002', 'PUR-003'],
  /** 物理仓 */
  physicalWarehouses: ['物理仓A', '物理仓B', '物理仓C'],
} as const;

export const warehouseStatusLabelKeys: Record<WarehouseStatus, string> = {
  draft: 'warehouse.status.draft',
  official: 'warehouse.status.official',
};

/** Fields answered 是 / 否 with a radio group. */
export const warehouseBooleanFields = [
  'fixedBatch',
  'enableWms',
  'syncInventory',
  'externalPartner',
  'thirdParty',
  'frontWarehouse',
] as const;
export type WarehouseBooleanField = (typeof warehouseBooleanFields)[number];

/** Fields that must carry a value before a warehouse can be saved. */
export const warehouseRequiredFields = [
  'name',
  'code',
  'company',
  'factory',
  'type',
  'enableWms',
  'addressName',
] as const;
export type WarehouseRequiredField = (typeof warehouseRequiredFields)[number];

/**
 * Every business field a client may write when it creates or edits a warehouse. The status, creator and timestamps
 * are set by the server and are not writable here.
 */
export const warehouseWriteFields = [
  'name',
  'code',
  'company',
  'factory',
  'type',
  'region',
  'timezone',
  'country',
  'enabled',
  'purposeTransit',
  'pendingInventory',
  'purposeCode',
  'fixedBatch',
  'fixedBatchCode',
  'physicalWarehouse',
  'enableWms',
  'wmsWarehouse',
  'easyWarehouseCode',
  'syncInventory',
  'externalPartner',
  'thirdParty',
  'frontWarehouse',
  'addressName',
  'contact',
  'mobile',
  'phone',
  'email',
  'postalCode',
  'province',
  'detailAddress',
] as const;
export type WarehouseWriteField = (typeof warehouseWriteFields)[number];
