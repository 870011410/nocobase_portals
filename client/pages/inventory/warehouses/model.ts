import {
  warehouseDictionaries,
  warehouseStatuses,
  type WarehouseStatus,
} from '@nocobase/app-portal-inventory/shared/warehouse-fields';

export { warehouseDictionaries, warehouseStatuses, type WarehouseStatus };

export const warehouseResource = {
  type: 'composite',
  id: 'inventory.warehouses',
} as const;

export interface Warehouse {
  id: string;
  status: WarehouseStatus;
  code: string;
  name: string;
  company: string;
  factory: string;
  type: string;
  region: string;
  timezone: string;
  country: string;
  enabled: boolean;
  purposeTransit: string;
  pendingInventory: string;
  purposeCode: string;
  fixedBatch: boolean;
  fixedBatchCode: string;
  physicalWarehouse: string;
  enableWms: boolean;
  wmsWarehouse: string;
  easyWarehouseCode: string;
  syncInventory: boolean;
  externalPartner: boolean;
  thirdParty: boolean;
  frontWarehouse: boolean;
  addressName: string;
  contact: string;
  mobile: string;
  phone: string;
  email: string;
  postalCode: string;
  province: string;
  detailAddress: string;
  createdAt: string | null;
  createdBy: string;
  updatedAt: string | null;
  updatedBy: string;
}

/** The editable business fields. `enableWms` stays unselected on a new form until the user answers it. */
export interface WarehouseForm {
  name: string;
  code: string;
  company: string;
  factory: string;
  type: string;
  region: string;
  timezone: string;
  country: string;
  enabled: boolean;
  purposeTransit: string;
  pendingInventory: string;
  purposeCode: string;
  fixedBatch: boolean;
  fixedBatchCode: string;
  physicalWarehouse: string;
  enableWms: boolean | null;
  wmsWarehouse: string;
  easyWarehouseCode: string;
  syncInventory: boolean;
  externalPartner: boolean;
  thirdParty: boolean;
  frontWarehouse: boolean;
  addressName: string;
  contact: string;
  mobile: string;
  phone: string;
  email: string;
  postalCode: string;
  province: string;
  detailAddress: string;
}

export type WarehouseFormKey = keyof WarehouseForm;

export const emptyWarehouseForm: WarehouseForm = {
  name: '',
  code: '',
  company: '',
  factory: '',
  type: '',
  region: '',
  timezone: '',
  country: '',
  enabled: true,
  purposeTransit: '',
  pendingInventory: '',
  purposeCode: '',
  fixedBatch: false,
  fixedBatchCode: '',
  physicalWarehouse: '',
  enableWms: null,
  wmsWarehouse: '',
  easyWarehouseCode: '',
  syncInventory: false,
  externalPartner: false,
  thirdParty: false,
  frontWarehouse: false,
  addressName: '',
  contact: '',
  mobile: '',
  phone: '',
  email: '',
  postalCode: '',
  province: '',
  detailAddress: '',
};

export function toWarehouseForm(record: Warehouse): WarehouseForm {
  return {
    name: record.name,
    code: record.code,
    company: record.company,
    factory: record.factory,
    type: record.type,
    region: record.region,
    timezone: record.timezone,
    country: record.country,
    enabled: record.enabled,
    purposeTransit: record.purposeTransit,
    pendingInventory: record.pendingInventory,
    purposeCode: record.purposeCode,
    fixedBatch: record.fixedBatch,
    fixedBatchCode: record.fixedBatchCode,
    physicalWarehouse: record.physicalWarehouse,
    enableWms: record.enableWms,
    wmsWarehouse: record.wmsWarehouse,
    easyWarehouseCode: record.easyWarehouseCode,
    syncInventory: record.syncInventory,
    externalPartner: record.externalPartner,
    thirdParty: record.thirdParty,
    frontWarehouse: record.frontWarehouse,
    addressName: record.addressName,
    contact: record.contact,
    mobile: record.mobile,
    phone: record.phone,
    email: record.email,
    postalCode: record.postalCode,
    province: record.province,
    detailAddress: record.detailAddress,
  };
}

/** The stored timestamps show in the prototype's `YYYY-MM-DD HH:mm:ss` form, in the viewer's local time. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (part: number): string => String(part).padStart(2, '0');
  return (
    date.getFullYear() +
    '-' +
    pad(date.getMonth() + 1) +
    '-' +
    pad(date.getDate()) +
    ' ' +
    pad(date.getHours()) +
    ':' +
    pad(date.getMinutes()) +
    ':' +
    pad(date.getSeconds())
  );
}
