export type Supplier = {
  id: string;
  name: string;
  code: string;
  contact: string;
  phone: string;
  status: 'active' | 'inactive';
};

export const supplierResource = { type: 'composite', id: 'inventory.portal' };
