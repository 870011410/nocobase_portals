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
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import enUS from '../../client/locales/en-US.js';
import WarehousesPage from '../../client/pages/inventory/warehouses/index.js';
import WarehouseDetailPage from '../../client/pages/inventory/warehouses/detail.js';
import metadata from '../../package.json' with { type: 'json' };

// Supply the portal descriptor while retaining its real API client and hooks.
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
  id: '11111111-1111-4111-8111-111111111111',
  status: 'draft',
  code: 'WH-01',
  name: 'North warehouse',
  company: '福州东西',
  factory: '福州东西',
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
  wmsWarehouse: 'WMS-01',
  easyWarehouseCode: 'YC-01',
  syncInventory: false,
  externalPartner: false,
  thirdParty: false,
  frontWarehouse: false,
  addressName: 'North address',
  contact: 'Alex',
  mobile: '13800000001',
  phone: '',
  email: 'north@example.com',
  postalCode: '350000',
  province: '福建省',
  detailAddress: '示例园区 1 号',
  createdAt: '2026-12-19T09:41:48.000Z',
  createdBy: 'Super Admin',
  updatedAt: '2026-12-19T09:41:48.000Z',
  updatedBy: 'Super Admin',
};

vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
}));

const state = {
  actions: ['view', 'create', 'edit'] as string[],
  rows: [warehouse] as (typeof warehouse)[],
  detail: { ...warehouse } as typeof warehouse,
  duplicate: false,
  savedId: '22222222-2222-4222-8222-222222222222',
  request: vi.fn(),
};

async function show(path: string) {
  return renderWithApp(
    <AuthenticationProvider>
      <Routes>
        <Route
          path='/portals/inventory/warehouses'
          element={<WarehousesPage />}
        >
          <Route path='new' element={<WarehouseDetailPage />} />
          <Route path=':id' element={<WarehouseDetailPage />} />
        </Route>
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
  state.rows = [{ ...warehouse }];
  state.detail = { ...warehouse };
  state.duplicate = false;
  state.request.mockReset();
  state.request.mockImplementation((call: ApiCall) => {
    if (call.path === 'authorization/permissions')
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
    if (call.method === 'GET' && call.path === 'portals/inventory/warehouses')
      return {
        data: state.rows,
        meta: { total: state.rows.length, page: 1, pageSize: 20 },
      };
    if (
      call.method === 'POST' &&
      call.path === 'portals/inventory/warehouses'
    ) {
      if (state.duplicate)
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
      state.detail = {
        ...warehouse,
        ...(call.json as object),
        id: state.savedId,
        status: 'draft',
      };
      return { data: { id: state.savedId } };
    }
    if (
      call.method === 'GET' &&
      call.path.startsWith('portals/inventory/warehouses/')
    )
      return { data: state.detail };
    if (call.method === 'PATCH') {
      state.detail = { ...state.detail, ...(call.json as object) };
      return { data: { id: state.detail.id } };
    }
    return { data: null };
  });
});

it('shows the list columns, total, search and combinable quick filters', async () => {
  await show('/portals/inventory/warehouses');
  const table = await screen.findByRole('table');
  expect(await within(table).findByText('WH-01')).toBeTruthy();
  expect(within(table).getByText('North warehouse')).toBeTruthy();
  expect(within(table).getByText('Draft')).toBeTruthy();
  expect(within(table).getByText('Yes')).toBeTruthy();
  expect(within(table).getByText('Enabled')).toBeTruthy();
  expect(screen.getAllByText('1 warehouse(s)').length).toBeGreaterThan(0);
  expect(screen.getByText('Inventory location code')).toBeTruthy();
  expect(screen.getByText('EasyCang warehouse code')).toBeTruthy();
  expect(screen.getByText('Created at')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'New' }).getAttribute('href')).toBe(
    '/portals/inventory/warehouses/new',
  );

  const search = screen.getByLabelText('Search warehouses');
  await userEvent.type(search, 'WH-01{Enter}');
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'portals/inventory/warehouses',
        query: expect.objectContaining({ q: 'WH-01' }),
      }),
    ),
  );

  await userEvent.click(
    within(screen.getByRole('radiogroup', { name: 'Status' })).getByRole(
      'radio',
      { name: 'Official' },
    ),
  );
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'portals/inventory/warehouses',
        query: expect.objectContaining({ status: 'official' }),
      }),
    ),
  );
  await userEvent.click(
    within(screen.getByRole('radiogroup', { name: 'Availability' })).getByRole(
      'radio',
      { name: 'Disabled' },
    ),
  );
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'portals/inventory/warehouses',
        query: expect.objectContaining({
          status: 'official',
          enabled: 'false',
        }),
      }),
    ),
  );
});

it('opens a warehouse detail when its row or code is clicked', async () => {
  await show('/portals/inventory/warehouses');
  const table = await screen.findByRole('table');
  const row = await within(table).findByText('North warehouse');
  await userEvent.click(row);
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'portals/inventory/warehouses/' + warehouse.id,
      }),
    ),
  );
  expect(await screen.findByText('Code: WH-01')).toBeTruthy();
});

it('shows a read-only detail, edits, cancels and saves', async () => {
  await show('/portals/inventory/warehouses/' + warehouse.id);
  expect(await screen.findByText('Code: WH-01')).toBeTruthy();
  expect(screen.getAllByText('North warehouse').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Super Admin').length).toBeGreaterThan(0);
  // Read-only: the detail's fields show no inputs.
  expect(screen.queryByRole('textbox')).toBeNull();

  await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
  const nameInput = screen.getByRole('textbox', {
    name: 'Inventory location name',
  });
  expect(nameInput).toHaveValue('North warehouse');
  await userEvent.clear(nameInput);
  await userEvent.type(nameInput, 'Renamed warehouse');
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getAllByText('North warehouse').length).toBeGreaterThan(0);

  await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
  const nextName = screen.getByRole('textbox', {
    name: 'Inventory location name',
  });
  await userEvent.clear(nextName);
  await userEvent.type(nextName, 'Renamed warehouse');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'PATCH',
        path: 'portals/inventory/warehouses/' + warehouse.id,
        json: expect.objectContaining({ name: 'Renamed warehouse' }),
      }),
    ),
  );
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getAllByText('Renamed warehouse').length).toBeGreaterThan(0);
});

it('creates a warehouse from a blank form, validates required fields and reports duplicates', async () => {
  state.duplicate = true;
  await show('/portals/inventory/warehouses/new');
  expect(
    await screen.findByRole('heading', { name: 'New warehouse' }),
  ).toBeTruthy();
  expect(
    screen.getByRole('textbox', { name: 'Inventory location name' }),
  ).toHaveValue('');
  expect(
    screen.getByRole('textbox', { name: 'Inventory location code' }),
  ).toHaveValue('');

  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(
    await screen.findByText('Inventory location name is required.'),
  ).toBeTruthy();
  expect(screen.getByText('Select Enable WMS.')).toBeTruthy();
  expect(state.request).not.toHaveBeenCalledWith(
    expect.objectContaining({ method: 'POST' }),
  );

  await userEvent.type(
    screen.getByRole('textbox', { name: 'Inventory location name' }),
    'New warehouse',
  );
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Inventory location code' }),
    'WH-02',
  );
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Address name' }),
    'New address',
  );
  for (const [label, option] of [
    ['Company', '福州东西'],
    ['Factory', '福州东西'],
    ['Type', '供应商仓'],
  ] as const) {
    await userEvent.click(screen.getByRole('combobox', { name: label }));
    await userEvent.click(await screen.findByRole('option', { name: option }));
  }
  const form = document.getElementById('warehouse-form') as HTMLElement;
  await userEvent.click(
    within(
      within(form).getByRole('radiogroup', { name: 'Enable WMS' }),
    ).getByRole('radio', { name: 'No' }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(
    await screen.findByText('This inventory location code is already in use.'),
  ).toBeTruthy();
  expect(
    screen.getByRole('textbox', { name: 'Inventory location code' }),
  ).toHaveAttribute('aria-invalid', 'true');

  state.duplicate = false;
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        path: 'portals/inventory/warehouses',
        json: expect.objectContaining({
          code: 'WH-02',
          name: 'New warehouse',
          addressName: 'New address',
          enableWms: false,
        }),
      }),
    ),
  );
  // The created record opens read-only on its own detail URL.
  expect(await screen.findByText('Code: WH-02')).toBeTruthy();
  expect(screen.queryByRole('textbox')).toBeNull();
});

it('hides create and edit controls without their permissions', async () => {
  state.actions = ['view'];
  await show('/portals/inventory/warehouses');
  expect(await screen.findByText('North warehouse')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'New' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'New' })).toBeNull();

  state.actions = ['view', 'create'];
  await show('/portals/inventory/warehouses/' + warehouse.id);
  expect(await screen.findByText('North warehouse')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
});

it('shows a no-access message without view permission', async () => {
  state.actions = [];
  await show('/portals/inventory/warehouses');
  expect(
    await screen.findByText('You do not have permission to view warehouses.'),
  ).toBeTruthy();
});

it('tells the user the Actions menu is not available yet', async () => {
  await show('/portals/inventory/warehouses');
  await userEvent.click(await screen.findByRole('button', { name: 'Actions' }));
  expect(
    await screen.findByText('This feature is not available yet.'),
  ).toBeTruthy();
});
