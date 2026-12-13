import {
  defineCompositeResource,
  type CompositeResourceBuilder,
  type DataScopeValue,
} from '@nocobase/authorization/core';
import { defineDatabasePermission } from '@nocobase/app-plugin-authorization/server';

const suppliers = defineDatabasePermission((permission) =>
  permission.collection('inventorySuppliers').read('*'),
);

type SupplierScope = { suppliers: DataScopeValue };

export const inventoryPortalResource: CompositeResourceBuilder<{
  view: SupplierScope;
  create: SupplierScope;
  edit: SupplierScope;
}> = defineCompositeResource('inventory.portal', (resource) =>
  resource
    .title('Inventory portal')
    .action('view', (action) =>
      action.title('View').grant('suppliers', suppliers),
    )
    .action('create', (action) =>
      action
        .title('Create')
        .grant(
          'suppliers',
          suppliers.create([
            'id',
            'name',
            'code',
            'contact',
            'phone',
            'status',
          ]),
        ),
    )
    .action('edit', (action) =>
      action
        .title('Edit')
        .grant(
          'suppliers',
          suppliers.update(['name', 'code', 'contact', 'phone', 'status']),
        ),
    ),
);
