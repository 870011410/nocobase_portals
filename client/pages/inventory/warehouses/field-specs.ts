import { warehouseDictionaries, type WarehouseForm } from './model.js';

export type FieldKind = 'text' | 'dictionary' | 'boolean' | 'enabled';

export interface FieldSpec {
  readonly key: keyof WarehouseForm;
  readonly kind: FieldKind;
  readonly required?: boolean;
  readonly options?: readonly string[];
  readonly maxLength?: number;
  readonly placeholder?: string;
}

export const detailFields: readonly FieldSpec[] = [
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
    kind: 'dictionary',
    required: true,
    options: warehouseDictionaries.companies,
  },
  {
    key: 'factory',
    kind: 'dictionary',
    required: true,
    options: warehouseDictionaries.factories,
  },
  {
    key: 'type',
    kind: 'dictionary',
    required: true,
    options: warehouseDictionaries.types,
  },
  { key: 'region', kind: 'dictionary', options: warehouseDictionaries.regions },
  {
    key: 'timezone',
    kind: 'dictionary',
    options: warehouseDictionaries.timezones,
  },
  {
    key: 'country',
    kind: 'dictionary',
    options: warehouseDictionaries.countries,
  },
  { key: 'enabled', kind: 'enabled' },
  {
    key: 'purposeTransit',
    kind: 'dictionary',
    options: warehouseDictionaries.transitWarehouses,
  },
  {
    key: 'pendingInventory',
    kind: 'dictionary',
    options: warehouseDictionaries.pendingWarehouses,
  },
  {
    key: 'purposeCode',
    kind: 'dictionary',
    options: warehouseDictionaries.purposeCodes,
  },
  { key: 'fixedBatch', kind: 'boolean' },
  { key: 'fixedBatchCode', kind: 'text', maxLength: 100 },
  {
    key: 'physicalWarehouse',
    kind: 'dictionary',
    options: warehouseDictionaries.physicalWarehouses,
  },
  { key: 'enableWms', kind: 'boolean', required: true },
  { key: 'wmsWarehouse', kind: 'text', maxLength: 100 },
  {
    key: 'warehouseCode',
    kind: 'text',
    maxLength: 64,
    placeholder: 'warehouse.placeholders.warehouseCode',
  },
  { key: 'syncInventory', kind: 'boolean' },
  { key: 'externalPartner', kind: 'boolean' },
  { key: 'thirdParty', kind: 'boolean' },
  { key: 'frontWarehouse', kind: 'boolean' },
];

export const addressFields: readonly FieldSpec[] = [
  {
    key: 'addressName',
    kind: 'text',
    required: true,
    maxLength: 255,
    placeholder: 'warehouse.placeholders.addressName',
  },
  { key: 'contact', kind: 'text', maxLength: 100 },
  { key: 'mobile', kind: 'text', maxLength: 50 },
  { key: 'phone', kind: 'text', maxLength: 50 },
  { key: 'email', kind: 'text', maxLength: 255 },
  { key: 'postalCode', kind: 'text', maxLength: 20 },
  { key: 'province', kind: 'text', maxLength: 100 },
  { key: 'detailAddress', kind: 'text', maxLength: 500 },
];
