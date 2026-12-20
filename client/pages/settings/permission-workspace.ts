import type { PermissionWorkspaceSelection } from '@nocobase/app-plugin-authorization/client/settings';

/**
 * Configure this selection whenever the app adds a business feature. Give each action a localized description,
 * map each page's primary and related objects, and name additional scope slots with registered collection titles.
 * The authorization plugin reads it through its `workspace` option in `client/plugins.ts`; see
 * .agents/skills/nocobase-app-development/references/authorization.md for the role editor example.
 */
export const permissionWorkspaceSelection: PermissionWorkspaceSelection = {
  business: [
    {
      type: 'composite',
      id: 'sales.portal',
      actions: ['view', 'create', 'edit'],
      actionDescriptions: {
        view: { key: 'sales.permission.view' },
        create: { key: 'sales.permission.create' },
        edit: { key: 'sales.permission.edit' },
      },
      scopeTitles: {
        salesCustomers: { key: 'sales.customers' },
        salesOpportunities: { key: 'sales.opportunities' },
        salesFollowUps: { key: 'sales.followUps' },
      },
    },
    {
      type: 'composite',
      id: 'inventory.portal',
      actions: ['view', 'create', 'edit'],
      actionDescriptions: {
        view: { key: 'inventory.permission.view' },
        create: { key: 'inventory.permission.create' },
        edit: { key: 'inventory.permission.edit' },
      },
      scopeTitles: {
        inventorySuppliers: { key: 'inventory.suppliers' },
      },
    },
    {
      type: 'composite',
      id: 'inventory.productionLots',
      actions: ['view', 'create'],
      actionDescriptions: {
        view: { key: 'inventory.productionLots.view' },
        create: { key: 'inventory.productionLots.create' },
      },
      scopeTitles: {
        inventoryProductionLots: { key: 'inventory.productionLots.title' },
      },
    },
    {
      type: 'composite',
      id: 'inventory.batches',
      actions: ['view', 'create', 'edit'],
      actionDescriptions: {
        view: { key: 'inventory.batches.permission.view' },
        create: { key: 'inventory.batches.permission.create' },
        edit: { key: 'inventory.batches.permission.edit' },
      },
      scopeTitles: {
        inventoryBatches: { key: 'inventory.batches.title' },
        inventoryProductionLots: { key: 'inventory.productionLots.title' },
      },
      hiddenActionScopes: { create: ['batches'] },
    },
  ],
};
