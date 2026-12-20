export type WarehouseStatus = 'draft' | 'official';

export type Warehouse = {
  id: string;
  code: string;
  name: string;
  yicangCode: string;
  status: WarehouseStatus;
  enabled: boolean;
  company: string;
  factory: string;
  type: string;
  area: string;
  wmsEnabled: boolean;
  syncToYicang: boolean;
  yicangExternalPartner: boolean;
  yicangThirdParty: boolean;
  createdAt: string | null;
};

/** The same business object the portal API checks, so the page and the list share one permission. */
export const warehouseResource = {
  type: 'composite',
  id: 'inventory.warehouses',
} as const;

export type WarehouseStatusFilter = WarehouseStatus | '';
export type BooleanFilter = 'true' | 'false' | '';

export type WarehouseFilters = {
  q: string;
  status: WarehouseStatusFilter;
  enabled: BooleanFilter;
  wmsEnabled: BooleanFilter;
  syncToYicang: BooleanFilter;
  yicangThirdParty: BooleanFilter;
};

export const emptyFilters: WarehouseFilters = {
  q: '',
  status: '',
  enabled: '',
  wmsEnabled: '',
  syncToYicang: '',
  yicangThirdParty: '',
};

export const pageSize = 20;
