import fileUi from '../extensions/nocobase-file-component-ui/locales/en-US.js';
import type { LocaleResource } from '@nocobase/i18n';

import systemEnUS from './system/en-US.js';

const enUS = {
  // The template's own copy: the shell, the sign-in pages, shared components and the homepage. Keep it in
  // `./system/` so a template upgrade can replace it without touching the application's copy below.
  ...systemEnUS,
  ...fileUi,
  sales: {
    title: 'Sales workspace',
    description: 'Customers, opportunities and follow-ups in one place.',
    refresh: 'Refresh',
    stageSummary: 'Opportunity stages',
    customers: 'Customers',
    opportunities: 'Opportunities',
    followUps: 'Follow-ups',
    permission: {
      view: 'Read sales records in the selected scope.',
      create: 'Create customers, opportunities and follow-ups.',
      edit: 'Update opportunity stages.',
    },
    name: 'Name',
    company: 'Company',
    phone: 'Phone',
    email: 'Email',
    addCustomer: 'Add customer',
    opportunityTitle: 'Opportunity title',
    amount: 'Amount',
    addOpportunity: 'Add opportunity',
    unknownCustomer: 'Unknown customer',
    followUpPlaceholder: 'Record a follow-up note',
    addFollowUp: 'Add follow-up',
    saved: 'Saved',
    noAccess: 'You do not have permission to view sales records.',
    loading: 'Loading…',
    loadError: 'Could not load sales records. Refresh to try again.',
    saveError:
      'Could not confirm the save. Check your input and retry with the same values.',
    allStages: 'All stages',
    noCustomers: 'No customers yet.',
    noOpportunities: 'No opportunities to show.',
    noFollowUps: 'No follow-ups yet.',
    relatedOpportunities: 'Related opportunities',
    stage: 'Stage',
    updateStage: 'Update stage',
    stages: {
      lead: 'Lead',
      qualified: 'Qualified',
      proposal: 'Proposal',
      won: 'Won',
      lost: 'Lost',
    },
  },
  inventory: {
    suppliers: 'Suppliers',
    title: 'Supplier management',
    add: 'Add supplier',
    details: 'Supplier details',
    search: 'Search by name or code',
    allStatuses: 'All statuses',
    active: 'Active',
    inactive: 'Inactive',
    name: 'Supplier name',
    code: 'Supplier code',
    contact: 'Contact',
    phone: 'Phone',
    status: 'Status',
    view: 'View',
    edit: 'Edit',
    save: 'Save',
    cancel: 'Cancel',
    previous: 'Previous',
    next: 'Next',
    empty: 'No suppliers found.',
    loading: 'Loading suppliers…',
    loadError: 'Could not load suppliers. Try again.',
    saveError: 'Could not save the supplier. Check your input and try again.',
    codeExists: 'This supplier code is already in use.',
    noAccess: 'You do not have permission to view suppliers.',
    warehouses: {
      title: 'Warehouse management',
      breadcrumb: 'Breadcrumb',
      home: 'Home',
      basicSettings: 'Basic settings',
      search: 'Enter what you want to search for',
      create: 'Create',
      actions: 'Actions',
      filters: 'Quick filters',
      all: 'All',
      status: 'Status',
      draft: 'Draft',
      official: 'Official',
      enabled: 'Enabled status',
      enabledOn: 'Enabled',
      enabledOff: 'Disabled',
      yes: 'Yes',
      no: 'No',
      code: 'Location code',
      name: 'Warehouse location',
      yicangCode: 'Yicang warehouse code',
      company: 'Company',
      factory: 'Factory',
      type: 'Type',
      area: 'Stock area',
      wmsEnabled: 'WMS enabled',
      syncToYicang: 'Sync stock to Yicang',
      yicangExternalPartner: 'Yicang external partner',
      yicangThirdParty: 'Yicang third party',
      createdAt: 'Created',
      notCreated: '—',
      selectAll: 'Select all warehouses on this page',
      selectRow: 'Select warehouse',
      total: '{{count}} warehouses',
      empty: 'No warehouses yet.',
      comingSoon: 'Not available yet',
      noAccess: 'You do not have permission to view warehouses.',
      actionDescriptions: {
        view: 'Read warehouses in the selected scope.',
        create: 'Create warehouses in the selected scope.',
        edit: 'Update warehouses in the selected scope.',
      },
    },
    permission: {
      view: 'Read suppliers in the selected scope.',
      create: 'Create suppliers in the selected scope.',
      edit: 'Update suppliers in the selected scope.',
    },
  },
  // The application's copy goes here, one group per feature. A shared group such as `navigation` is extended by
  // spreading the system one first, `navigation: { ...systemEnUS.navigation, orders: 'Orders' }`, since a group
  // written here replaces the system group of the same name rather than merging with it.
};

/**
 * The shape every locale of this application follows, derived from the English wording above.
 *
 * Anything a plugin does not translate falls back to this namespace, so a term defined here is reused everywhere
 * without each plugin repeating it.
 */
export type AppResource = LocaleResource<typeof enUS>;

export default enUS;
