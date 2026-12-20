import { apiClientToken } from '@nocobase/app-client';
import {
  AuthenticationProvider,
  authenticationClientToken,
} from '@nocobase/app-plugin-authentication/client';
import {
  AuthorizationClient,
  authorizationClientToken,
} from '@nocobase/app-plugin-authorization/client';
import {
  answerApi,
  renderWithApp,
  type ApiCall,
} from '@nocobase/app-testing/client';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import BatchesPage from '../../client/pages/inventory/batches/index.js';
import NewBatchPage from '../../client/pages/inventory/batches/new.js';
import BatchDetail from '../../client/pages/inventory/batches/detail.js';
import enUS from '../../client/locales/en-US.js';
import metadata from '../../package.json' with { type: 'json' };

vi.mock('@nocobase/app-plugin-multi-portal/client/layout', async (original) => {
  const actual =
    await original<
      typeof import('@nocobase/app-plugin-multi-portal/client/layout')
    >();
  const manifest = (
    await import('../../packages/app-portal-inventory/package.json')
  ).default;
  return { ...actual, usePortalApi: () => actual.usePortalApi(manifest) };
});

const state = {
  actions: {
    batches: ['view', 'create', 'edit'],
    lots: ['view', 'create'],
    warehouses: ['view'],
  },
  request: vi.fn(),
};

const lot = {
  id: '5b1f0d1e-1111-4111-8111-111111111111',
  productionNo: 'PB-A',
  purchaseNo: 'CG-A',
  lineNo: '020',
  supplierShortName: '甲厂',
  sku: 'SKU-A',
  quantity: '80',
};

const batch = {
  id: '6c2f0d1e-2222-4222-8222-222222222222',
  batchNo: 'BTX20261220000001',
  productionLotId: lot.id,
  productionNo: lot.productionNo,
  purchaseNo: lot.purchaseNo,
  lineNo: lot.lineNo,
  supplierShortName: lot.supplierShortName,
  sku: lot.sku,
  quantity: lot.quantity,
  fnsku: '',
  fbaId: '',
  sellerSku: '',
  warehouseId: null,
  cartonSpec: '',
  unitsPerCarton: '',
  grossWeightKg: '',
  version: 1,
  warehouse: null,
};

async function show(path: string) {
  return renderWithApp(
    <AuthenticationProvider>
      <Routes>
        <Route path='/portals/inventory/batches' element={<BatchesPage />} />
        <Route
          path='/portals/inventory/batches/new'
          element={<NewBatchPage />}
        />
        <Route
          path='/portals/inventory/batches/:id'
          element={<BatchDetail />}
        />
      </Routes>
    </AuthenticationProvider>,
    {
      route: path,
      namespace: metadata.name,
      namespaces: { [metadata.name]: enUS },
      fetch: answerApi(state.request),
      services: (app) => {
        app.container.instance(authenticationClientToken, {
          getSession: async () => ({ data: null }),
        });
        app.container.singleton(
          authorizationClientToken,
          (resolver) =>
            new AuthorizationClient(resolver.resolve(apiClientToken)),
        );
      },
    },
  );
}

beforeEach(() => {
  state.actions = {
    batches: ['view', 'create', 'edit'],
    lots: ['view', 'create'],
    warehouses: ['view'],
  };
  state.request.mockReset();
  state.request.mockImplementation(({ path, method }: ApiCall) => {
    if (path === 'authorization/permissions')
      return {
        data: {
          unrestricted: false,
          permissions: [
            {
              resource: { type: 'composite', id: 'inventory.batches' },
              actions: state.actions.batches,
            },
            {
              resource: { type: 'composite', id: 'inventory.productionLots' },
              actions: state.actions.lots,
            },
            {
              resource: { type: 'composite', id: 'inventory.warehouses' },
              actions: state.actions.warehouses,
            },
          ],
        },
      };
    if (path === 'portals/inventory/productionLots')
      return { data: [lot], meta: { nextCursor: null } };
    if (path === 'portals/inventory/warehouses/options')
      return { data: [], meta: { nextCursor: null } };
    if (method === 'PATCH') return { data: { id: batch.id, version: 2 } };
    if (method === 'POST' && path.endsWith('productionLots'))
      return { data: { created: true, id: lot.id } };
    if (method === 'POST')
      return {
        data: {
          created: true,
          batch: { id: batch.id, batchNo: batch.batchNo },
        },
      };
    if (path === 'portals/inventory/batches/' + batch.id)
      return { data: batch };
    return { data: [batch], meta: { nextCursor: null } };
  });
});

it('lists batches, sends exact filters and links to the detail', async () => {
  await show('/portals/inventory/batches');
  expect(
    (await screen.findAllByText('BTX20261220000001')).length,
  ).toBeGreaterThan(0);
  expect(screen.getAllByText('View')[0]?.closest('a')).toHaveAttribute(
    'href',
    '/portals/inventory/batches/' + batch.id,
  );
  fireEvent.change(screen.getByLabelText('Batch number'), {
    target: { value: batch.batchNo },
  });
  fireEvent.change(screen.getByLabelText('Production number'), {
    target: { value: 'PB-A' },
  });
  fireEvent.click(screen.getByText('Search'));
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'portals/inventory/batches',
        query: expect.objectContaining({
          batchNo: batch.batchNo,
          productionNo: 'PB-A',
        }),
      }),
    ),
  );
});

it('hides the create control without create permission', async () => {
  state.actions.batches = ['view'];
  await show('/portals/inventory/batches');
  expect(
    (await screen.findAllByText('BTX20261220000001')).length,
  ).toBeGreaterThan(0);
  expect(screen.queryByText('New batch')).toBeNull();
});

it('refuses to save a production number without a line number', async () => {
  await show('/portals/inventory/batches/new');
  fireEvent.click(await screen.findByText('Save a production number by hand'));
  fireEvent.change(await screen.findByLabelText('Production number'), {
    target: { value: 'PB-C' },
  });
  fireEvent.change(screen.getByLabelText('Purchase order'), {
    target: { value: 'CG-C' },
  });
  fireEvent.change(screen.getByLabelText('Supplier short name'), {
    target: { value: '甲厂' },
  });
  fireEvent.change(screen.getByLabelText('SKU'), {
    target: { value: 'SKU-C' },
  });
  fireEvent.change(screen.getByLabelText('Quantity'), {
    target: { value: '10' },
  });
  fireEvent.click(screen.getByText('Save production number'));
  expect(await screen.findByText('Fill in Line number.')).toBeTruthy();
  expect(
    state.request.mock.calls.some(
      (call) => (call[0] as ApiCall).method === 'POST',
    ),
  ).toBe(false);
});

it('saves a production number and builds the selected batch', async () => {
  await show('/portals/inventory/batches/new');
  expect(await screen.findByText('PB-A')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio'));
  fireEvent.click(await screen.findByText('Build batch'));
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'portals/inventory/batches',
        method: 'POST',
        json: { productionLotId: lot.id },
      }),
    ),
  );
});

it('shows the snapshot and saves the maintenance values with the version', async () => {
  await show('/portals/inventory/batches/' + batch.id);
  expect(
    await screen.findByRole('heading', { name: 'BTX20261220000001' }),
  ).toBeTruthy();
  expect(screen.getByText('020')).toBeTruthy();
  fireEvent.click(screen.getByText('Edit'));
  fireEvent.change(await screen.findByLabelText('FNSKU'), {
    target: { value: 'FN-1' },
  });
  fireEvent.change(screen.getByLabelText('Units per carton'), {
    target: { value: '10' },
  });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'PATCH',
        json: expect.objectContaining({
          version: 1,
          fnsku: 'FN-1',
          unitsPerCarton: '10',
        }),
      }),
    ),
  );
});

it('shows the batch read-only without edit permission', async () => {
  state.actions.batches = ['view'];
  await show('/portals/inventory/batches/' + batch.id);
  expect(
    await screen.findByRole('heading', { name: 'BTX20261220000001' }),
  ).toBeTruthy();
  expect(screen.queryByText('Edit')).toBeNull();
  expect(screen.getByLabelText('FNSKU')).toBeDisabled();
});
