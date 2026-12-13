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
import SuppliersPage from '../../client/pages/inventory/suppliers/index.js';
import SupplierDetail from '../../client/pages/inventory/suppliers/detail.js';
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
  actions: ['view', 'create', 'edit'],
  duplicate: false,
  request: vi.fn(),
};
const supplier = {
  id: 'a',
  name: 'Alpha',
  code: 'ABC',
  contact: 'Alex',
  phone: '555',
  status: 'active',
};

async function show(path: string) {
  return renderWithApp(
    <AuthenticationProvider>
      <Routes>
        <Route
          path='/portals/inventory/suppliers'
          element={<SuppliersPage />}
        />
        <Route
          path='/portals/inventory/suppliers/new'
          element={<SupplierDetail />}
        />
        <Route
          path='/portals/inventory/suppliers/:id'
          element={<SupplierDetail />}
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
              resource: { type: 'composite', id: 'inventory.portal' },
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
            reason: 'INVENTORY_SUPPLIER_CODE_EXISTS',
            message: 'Duplicate code',
          },
        },
        { status: 409 },
      );
    return method === 'POST' || path !== 'portals/inventory/suppliers'
      ? { data: supplier }
      : { data: [supplier], meta: { total: 1, page: 1, pageSize: 20 } };
  });
});

it('shows a duplicate code error on the code field', async () => {
  state.duplicate = true;
  await show('/portals/inventory/suppliers/new');
  fireEvent.change(await screen.findByLabelText('Supplier name'), {
    target: { value: 'Alpha' },
  });
  fireEvent.change(screen.getByLabelText('Supplier code'), {
    target: { value: 'ABC' },
  });
  fireEvent.click(screen.getByText('Save'));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This supplier code is already in use.',
  );
  expect(screen.getByLabelText(/Supplier code/)).toHaveAttribute(
    'aria-invalid',
    'true',
  );
});

it('loads suppliers and sends search and status filters', async () => {
  await show('/portals/inventory/suppliers');
  expect(await screen.findByText('Alpha')).toBeTruthy();
  expect(screen.getByText('View').closest('a')).toHaveAttribute(
    'href',
    '/portals/inventory/suppliers/a',
  );
  fireEvent.change(screen.getByLabelText('Search by name or code'), {
    target: { value: 'ABC' },
  });
  fireEvent.change(screen.getByLabelText('Status'), {
    target: { value: 'inactive' },
  });
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'portals/inventory/suppliers',
        query: expect.objectContaining({ q: 'ABC', status: 'inactive' }),
      }),
    ),
  );
});

it('shows a read-only detail when edit is not granted', async () => {
  state.actions = ['view'];
  await show('/portals/inventory/suppliers/a');
  expect(await screen.findByDisplayValue('ABC')).toBeDisabled();
  expect(screen.queryByText('Edit')).toBeNull();
});

it('creates a supplier and opens its saved read-only details', async () => {
  await show('/portals/inventory/suppliers/new');
  fireEvent.change(await screen.findByLabelText('Supplier name'), {
    target: { value: 'Alpha' },
  });
  fireEvent.change(screen.getByLabelText('Supplier code'), {
    target: { value: 'ABC' },
  });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        json: expect.objectContaining({ name: 'Alpha', code: 'ABC' }),
      }),
    ),
  );
  expect(await screen.findByText('Edit')).toBeTruthy();
  expect(await screen.findByDisplayValue('ABC')).toBeDisabled();
});

it('edits an existing supplier', async () => {
  await show('/portals/inventory/suppliers/a');
  fireEvent.click(await screen.findByText('Edit'));
  await screen.findByDisplayValue('ABC');
  fireEvent.change(await screen.findByLabelText('Supplier name'), {
    target: { value: 'Updated' },
  });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'PATCH',
        json: expect.objectContaining({ name: 'Updated' }),
      }),
    ),
  );
});

it('hides the create control without create permission', async () => {
  state.actions = ['view'];
  await show('/portals/inventory/suppliers');
  expect(await screen.findByText('Alpha')).toBeTruthy();
  expect(screen.queryByText('Add supplier')).toBeNull();
});
