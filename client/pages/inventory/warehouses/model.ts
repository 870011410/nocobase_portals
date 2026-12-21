import {
  warehouseDictionaries,
  type WarehouseStatus,
} from '@nocobase/app-portal-inventory/shared/warehouse-fields';

export { warehouseDictionaries, type WarehouseStatus };
export const warehouseResource = {
  type: 'composite',
  id: 'inventory.warehouses',
};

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
  enableWms: boolean;
  wmsWarehouse: string;
  warehouseCode: string;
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

export interface Warehouse extends WarehouseForm {
  id: string;
  status: WarehouseStatus;
  createdAt: string | null;
  createdBy: string;
  updatedAt: string | null;
  updatedBy: string;
}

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
  enableWms: false,
  wmsWarehouse: '',
  warehouseCode: '',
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

export function toWarehouseForm(warehouse: Warehouse): WarehouseForm {
  const keys = Object.keys(emptyWarehouseForm) as (keyof WarehouseForm)[];
  const form = { ...emptyWarehouseForm };
  for (const key of keys) {
    const value = warehouse[key];
    if (value !== null && value !== undefined) {
      // Keep the field types aligned with the empty form.
      (form as Record<string, unknown>)[key] = value;
    }
  }
  return form;
}

export function sameForm(a: WarehouseForm, b: WarehouseForm): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (part: number) => String(part).padStart(2, '0');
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
