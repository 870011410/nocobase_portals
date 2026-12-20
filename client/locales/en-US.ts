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
    productionLots: {
      title: 'Production numbers',
      view: 'Read production numbers in the selected scope.',
      create: 'Save a production number by hand.',
    },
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
    permission: {
      view: 'Read suppliers in the selected scope.',
      create: 'Create suppliers in the selected scope.',
      edit: 'Update suppliers in the selected scope.',
    },
    batches: {
      title: 'Batch management',
      description:
        'Build one batch per production number and trace it back to its purchase line.',
      new: 'New batch',
      newDescription:
        'Choose a saved production number, or save one by hand first, then build the batch.',
      backToList: 'Back to batches',
      noAccess: 'You do not have permission to view batches.',
      filterBatchNo: 'Batch number',
      filterProductionNo: 'Production number',
      search: 'Search',
      clear: 'Clear',
      loading: 'Loading batches…',
      loadError: 'Could not load batches. Try again.',
      noResults: 'No batch matches these numbers.',
      empty: 'No batches yet.',
      emptyHint:
        'An empty result does not prove a batch was never built. Check the production number again.',
      view: 'View',
      previous: 'Previous',
      next: 'Next',
      column: {
        batchNo: 'Batch number',
        productionNo: 'Production number',
        purchase: 'Purchase line',
        supplierShortName: 'Supplier',
        sku: 'SKU',
        quantity: 'Quantity',
      },
      chooseLot: 'Choose a production number',
      searchLots: 'Search production number, purchase order, supplier or SKU',
      loadingLots: 'Loading production numbers…',
      loadLotsError: 'Could not load production numbers. Try again.',
      noLots: 'No production number in the sources you may build from.',
      noLotsHint: 'Save one by hand below.',
      selectedLot: 'Selected production number',
      build: 'Build batch',
      buildSavedNoView:
        'The batch was built, but you cannot view it. Search its production number in the batch list when you have access.',
      buildUnknown:
        'The result is unknown. Retry with the same values, or look the production number up in the batch list.',
      duplicate: 'This production number already has a batch.',
      duplicateBatch: 'Open the existing batch:',
      duplicateHidden:
        'The existing batch is outside the batches you may view.',
      outOfScope:
        'This production number is outside the sources you may build from.',
      createLot: 'Save a production number by hand',
      saveLot: 'Save production number',
      cancel: 'Cancel',
      lot: {
        productionNo: 'Production number',
        purchaseNo: 'Purchase order',
        lineNo: 'Line number',
        supplierShortName: 'Supplier short name',
        sku: 'SKU',
        quantity: 'Quantity',
      },
      lotHint:
        'Fill in the line number from the document. Do not guess it from the SKU.',
      quantityInvalid:
        'Use a positive number with up to 12 integer and 6 decimal places.',
      required: 'Fill in {{field}}.',
      productionNoExists:
        'This production number already exists. Choose the saved one instead.',
      lotSavedSelected: 'Production number saved and selected.',
      lotSavedNotSelected:
        'Production number saved. It is not shown here because you cannot view its source.',
      lotSaveError: 'Could not save the production number. Try again.',
      detailTitle: 'Batch details',
      detailDescription:
        'Purchase trace and FBA, warehouse and packaging values.',
      edit: 'Edit',
      snapshot: 'Purchase source',
      snapshotHint:
        'These values were copied from the production number when the batch was built.',
      maintenance: 'FBA, warehouse and packaging',
      maintenanceField: {
        fnsku: 'FNSKU',
        fbaId: 'FBAID',
        sellerSku: 'SellerSKU',
        warehouseId: 'Requested warehouse',
        cartonSpec: 'Carton specification',
        unitsPerCarton: 'Units per carton',
        grossWeightKg: 'Gross weight per carton',
      },
      unitKg: 'Unit: kg',
      fieldInvalid: 'Some values are not valid. Correct the marked fields.',
      fieldInvalidOne: 'This value is not valid.',
      warehouseDisabled: 'disabled',
      warehouseUnavailableShort: 'Unavailable',
      warehouseUnavailable:
        'Choose a warehouse you may see that is still enabled.',
      noWarehouseAccess:
        'You cannot view warehouses, so only the other six values can be saved.',
      searchWarehouses: 'Search warehouses by code or name',
      loadWarehousesError: 'Could not load warehouses.',
      none: 'None',
      save: 'Save',
      reload: 'Reload',
      versionConflict:
        'Someone changed this batch. Your draft is kept; reload and check the values.',
      saveError: 'Could not save the batch. Check the values and try again.',
      retry: 'Retry',
      discardTitle: 'Discard changes?',
      discardDescription: 'Your changes have not been saved and will be lost.',
      keepEditing: 'Keep editing',
      discard: 'Discard',
      buildWithoutSourceView:
        'You may build batches but cannot view production numbers, so there is nothing to choose here.',
      permission: {
        view: 'Read batches in the selected scope.',
        create: 'Build batches from production numbers in the selected scope.',
        edit: 'Change the FBA, warehouse and packaging values of a batch.',
      },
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
