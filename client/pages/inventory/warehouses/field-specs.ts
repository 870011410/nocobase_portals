import { warehouseDictionaries, type WarehouseFormKey } from './model.js';

export type WarehouseFieldKind = 'text' | 'select' | 'boolean' | 'enabled';

export interface WarehouseFieldSpec {
  readonly key: WarehouseFormKey;
  readonly kind: WarehouseFieldKind;
  readonly required?: boolean;
  readonly options?: readonly string[];
  readonly maxLength?: number;
  /** Translation key of the placeholder shown by an empty text box or select. */
  readonly placeholder?: string;
}

/** Fields of the 详情 section, in the same row order as the prototype's three-column grid. */
export const detailFields: readonly WarehouseFieldSpec[] = [
  {
    key: 'name',
    kind: 'text',
    required: true,
    maxLength: 255,
    placeholder: 'warehouse.placeholders.name',
  },
  {
    key: 'code',
    kind: 'text',
    required: true,
    maxLength: 64,
    placeholder: 'warehouse.placeholders.code',
  },
  {
    key: 'company',
    kind: 'select',
    required: true,
    options: warehouseDictionaries.companies,
    placeholder: 'warehouse.placeholders.select',
  },
  {
    key: 'factory',
    kind: 'select',
    required: true,
    options: warehouseDictionaries.factories,
    placeholder: 'warehouse.placeholders.select',
  },
  {
    key: 'type',
    kind: 'select',
    required: true,
    options: warehouseDictionaries.types,
    placeholder: 'warehouse.placeholders.select',
  },
  {
    key: 'region',
    kind: 'select',
    options: warehouseDictionaries.regions,
    placeholder: 'warehouse.placeholders.selectRegion',
  },
  {
    key: 'timezone',
    kind: 'select',
    options: warehouseDictionaries.timezones,
    placeholder: 'warehouse.placeholders.select',
  },
  {
    key: 'country',
    kind: 'select',
    options: warehouseDictionaries.countries,
    placeholder: 'warehouse.placeholders.select',
  },
  { key: 'enabled', kind: 'enabled' },
  {
    key: 'purposeTransit',
    kind: 'select',
    options: warehouseDictionaries.transitWarehouses,
    placeholder: 'warehouse.placeholders.select',
  },
  {
    key: 'pendingInventory',
    kind: 'select',
    options: warehouseDictionaries.pendingWarehouses,
    placeholder: 'warehouse.placeholders.select',
  },
  {
    key: 'purposeCode',
    kind: 'select',
    options: warehouseDictionaries.purposeCodes,
    placeholder: 'warehouse.placeholders.select',
  },
  { key: 'fixedBatch', kind: 'boolean' },
  { key: 'fixedBatchCode', kind: 'text', maxLength: 100 },
  {
    key: 'physicalWarehouse',
    kind: 'select',
    options: warehouseDictionaries.physicalWarehouses,
    placeholder: 'warehouse.placeholders.select',
  },
  { key: 'enableWms', kind: 'boolean', required: true },
  { key: 'wmsWarehouse', kind: 'text', maxLength: 200 },
  {
    key: 'easyWarehouseCode',
    kind: 'text',
    maxLength: 100,
    placeholder: 'warehouse.placeholders.easyWarehouseCode',
  },
  { key: 'syncInventory', kind: 'boolean' },
  { key: 'externalPartner', kind: 'boolean' },
  { key: 'thirdParty', kind: 'boolean' },
  { key: 'frontWarehouse', kind: 'boolean' },
];

/** Fields of the 地址 section, in the prototype's row order. */
export const addressFields: readonly WarehouseFieldSpec[] = [
  { key: 'addressName', kind: 'text', required: true, maxLength: 255 },
  { key: 'contact', kind: 'text', maxLength: 100 },
  { key: 'mobile', kind: 'text', maxLength: 50 },
  { key: 'phone', kind: 'text', maxLength: 50 },
  { key: 'email', kind: 'text', maxLength: 255 },
  { key: 'postalCode', kind: 'text', maxLength: 30 },
  { key: 'province', kind: 'text', maxLength: 100 },
  { key: 'detailAddress', kind: 'text', maxLength: 500 },
];
