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
import WarehousesPage from '../../client/pages/inventory/warehouses/index.js';
import WarehouseDetailPage from '../../client/pages/inventory/warehouses/detail.js';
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

const warehouse = {
  id: 'a',
  status: 'draft',
  name: 'North warehouse',
  code: 'WH-N01',
  company: '福州东西',
  factory: '美国东西',
  type: '供应商仓',
  region: 'CN',
  timezone: 'Asia/Shanghai',
  country: '中国',
  enabled: true,
  purposeTransit: '默认在途仓',
  pendingInventory: '默认待处理仓',
  purposeCode: 'PUR-001',
  fixedBatch: false,
  fixedBatchCode: '',
  physicalWarehouse: '物理仓A',
  enableWms: true,
  wmsWarehouse: 'WMS-N01',
  warehouseCode: 'YC-N01',
  syncInventory: true,
  externalPartner: false,
  thirdParty: false,
  frontWarehouse: false,
  addressName: 'North address',
  contact: 'Manager',
  mobile: '13800000000',
  phone: '',
  email: '',
  postalCode: '',
  province: '',
  detailAddress: '1 North Road',
  createdAt: '2026-11-30T09:10:00.000Z',
  createdBy: 'Sample',
  updatedAt: '2026-11-30T09:10:00.000Z',
  updatedBy: 'Sample',
};

const state = {
  actions: ['view', 'create', 'edit'],
  duplicate: false,
  request: vi.fn(),
};

async function show(path: string) {
  return renderWithApp(
    <AuthenticationProvider>
      <Routes>
        <Route
          path='/portals/inventory/warehouses'
          element={<WarehousesPage />}
        />
        <Route
          path='/portals/inventory/warehouses/new'
          element={<WarehouseDetailPage />}
        />
        <Route
          path='/portals/inventory/warehouses/:id'
          element={<WarehouseDetailPage />}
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
  state.actions = ['view', 'create', 'edit'];
  state.duplicate = false;
  state.request.mockReset();
  state.request.mockImplementation(({ path, method }: ApiCall) => {
    if (path === 'authorization/permissions')
      return {
        data: {
          unrestricted: false,
          permissions: [
            {
              resource: { type: 'composite', id: 'inventory.warehouses' },
              actions: state.actions,
            },
          ],
        },
      };
    if (method === 'POST' && state.duplicate)
      return Response.json(
        {
          error: {
            status: 'ALREADY_EXISTS',
            reason: 'INVENTORY_WAREHOUSE_CODE_EXISTS',
            message: 'Duplicate code',
          },
        },
        { status: 409 },
      );
    if (method === 'POST' || method === 'PATCH') return { data: { id: 'a' } };
    if (path === 'portals/inventory/warehouses/a') return { data: warehouse };
    return {
      data: [warehouse],
      meta: { total: 1, page: 1, pageSize: 20 },
    };
  });
});

it('shows the list, total and sends search and filter conditions', async () => {
  await show('/portals/inventory/warehouses');
  expect(await screen.findByText('North warehouse')).toBeTruthy();
  expect(screen.getByText('1 in total')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Search'), {
    target: { value: 'WH-N01' },
  });
  fireEvent.click(screen.getByLabelText('Draft'));
  fireEvent.click(screen.getByLabelText('Disabled'));
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'portals/inventory/warehouses',
        query: expect.objectContaining({
          search: 'WH-N01',
          status: 'draft',
          enabled: 'false',
        }),
      }),
    ),
  );
});

it('creates a warehouse from the new page', async () => {
  await show('/portals/inventory/warehouses/new');
  fireEvent.change(await screen.findByLabelText('Location name'), {
    target: { value: 'North warehouse' },
  });
  fireEvent.change(screen.getByLabelText('Location code'), {
    target: { value: 'WH-N01' },
  });
  fireEvent.change(screen.getByLabelText('Company'), {
    target: { value: '福州东西' },
  });
  fireEvent.change(screen.getByLabelText('Factory'), {
    target: { value: '美国东西' },
  });
  fireEvent.change(screen.getByLabelText('Type'), {
    target: { value: '供应商仓' },
  });
  fireEvent.change(screen.getByLabelText('Address name'), {
    target: { value: 'North address' },
  });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        json: expect.objectContaining({
          name: 'North warehouse',
          code: 'WH-N01',
          company: '福州东西',
          addressName: 'North address',
        }),
      }),
    ),
  );
});

it('rejects a duplicate location code without saving', async () => {
  state.duplicate = true;
  await show('/portals/inventory/warehouses/new');
  fireEvent.change(await screen.findByLabelText('Location name'), {
    target: { value: 'North warehouse' },
  });
  fireEvent.change(screen.getByLabelText('Location code'), {
    target: { value: 'WH-N01' },
  });
  fireEvent.change(screen.getByLabelText('Company'), {
    target: { value: '福州东西' },
  });
  fireEvent.change(screen.getByLabelText('Factory'), {
    target: { value: '美国东西' },
  });
  fireEvent.change(screen.getByLabelText('Type'), {
    target: { value: '供应商仓' },
  });
  fireEvent.change(screen.getByLabelText('Address name'), {
    target: { value: 'North address' },
  });
  fireEvent.click(screen.getByText('Save'));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This location code already exists. Use another one.',
  );
  expect(screen.getByLabelText('Location code')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
});

it('blocks saving while a required field is empty', async () => {
  await show('/portals/inventory/warehouses/new');
  fireEvent.click(await screen.findByText('Save'));
  expect(await screen.findByText('Location name is required.')).toBeTruthy();
  expect(
    state.request.mock.calls.some(([call]) => call.method === 'POST'),
  ).toBe(false);
});

it('shows a read-only detail without edit permission', async () => {
  state.actions = ['view'];
  await show('/portals/inventory/warehouses/a');
  expect(await screen.findByText('North address')).toBeTruthy();
  expect(screen.queryByText('Edit')).toBeNull();
});

it('edits an existing warehouse', async () => {
  await show('/portals/inventory/warehouses/a');
  fireEvent.click(await screen.findByText('Edit'));
  const name = await screen.findByLabelText('Location name');
  fireEvent.change(name, { target: { value: 'Updated name' } });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'PATCH',
        json: expect.objectContaining({ name: 'Updated name' }),
      }),
    ),
  );
});
