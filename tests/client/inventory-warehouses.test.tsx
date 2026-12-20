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
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import WarehousesPage from '../../client/pages/inventory/warehouses/index.js';
import enUS from '../../client/locales/en-US.js';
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

const state = {
  canView: true,
  rows: [] as unknown[],
  total: 0,
  request: vi.fn(),
};

const draft = {
  id: '11111111-1111-4111-8111-111111111111',
  code: 'WH-01',
  name: '示例仓库 01 号',
  yicangCode: 'YC-01',
  status: 'draft',
  enabled: true,
  company: '华东供应链有限公司',
  factory: '上海一厂',
  type: '原料仓',
  area: '华东',
  wmsEnabled: true,
  syncToYicang: false,
  yicangExternalPartner: false,
  yicangThirdParty: true,
  createdAt: '2026-11-01T02:00:00.000Z',
};

async function show() {
  return renderWithApp(
    <AuthenticationProvider>
      <WarehousesPage />
    </AuthenticationProvider>,
    {
      route: '/portals/inventory/warehouses',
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
  state.canView = true;
  state.rows = [];
  state.total = 0;
  state.request.mockReset();
  state.request.mockImplementation(({ path }: ApiCall) => {
    if (path === 'authorization/permissions')
      return {
        data: {
          unrestricted: false,
          permissions: state.canView
            ? [
                {
                  resource: { type: 'composite', id: 'inventory.warehouses' },
                  actions: ['view'],
                },
              ]
            : [],
        },
      };
    return {
      data: state.rows,
      meta: { total: state.total, page: 1, pageSize: 20 },
    };
  });
});

it('shows the list with status badges, boolean labels and the total', async () => {
  state.rows = [
    draft,
    { ...draft, id: '2', code: 'WH-02', status: 'official' },
  ];
  state.total = 2;
  await show();
  expect(await screen.findByText('WH-01')).toBeTruthy();
  const table = screen.getByRole('table');
  expect(within(table).getByText('Draft')).toBeTruthy();
  expect(within(table).getByText('Official')).toBeTruthy();
  // 14 columns, the leading checkbox included.
  expect(screen.getAllByRole('columnheader')).toHaveLength(14);
  // The enabled state sits in the status cell, under the status badge.
  expect(within(table).getAllByText('Enabled').length).toBeGreaterThan(0);
  // Created time follows the required yyyy-MM-dd HH:mm:ss format.
  expect(
    within(table).getByText(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/),
  ).toBeTruthy();
  expect(screen.getAllByText('2 warehouses').length).toBeGreaterThan(0);
});

it('searches by keyword and clears back to every warehouse', async () => {
  state.rows = [draft];
  state.total = 1;
  await show();
  const search = await screen.findByRole('searchbox');
  fireEvent.change(search, { target: { value: 'YC-01' } });
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        query: expect.objectContaining({ q: 'YC-01' }),
      }),
    ),
  );
  fireEvent.change(search, { target: { value: '' } });
  await waitFor(() =>
    expect(
      state.request.mock.calls.some(
        ([call]) => call.query && call.query.q === undefined,
      ),
    ).toBe(true),
  );
});

it('applies a left-hand filter and reports the empty result', async () => {
  state.rows = [];
  state.total = 0;
  await show();
  fireEvent.click(await screen.findByRole('button', { name: 'Draft' }));
  await waitFor(() =>
    expect(
      state.request.mock.calls.some(
        ([call]) => call.query && call.query.status === 'draft',
      ),
    ).toBe(true),
  );
  expect(await screen.findByText('No results')).toBeTruthy();
});

it('hides the list and asks for the server instead when view is not granted', async () => {
  state.canView = false;
  await show();
  expect(
    await screen.findByText('You do not have permission to view warehouses.'),
  ).toBeTruthy();
  expect(screen.queryAllByRole('table')).toHaveLength(0);
  expect(
    state.request.mock.calls.some(([call]) => call.path === 'warehouses'),
  ).toBe(false);
});
