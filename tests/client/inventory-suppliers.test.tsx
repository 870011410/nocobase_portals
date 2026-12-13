import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiClientError } from '@nocobase/app-client';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import SuppliersPage from '../../client/pages/inventory/suppliers/index.js';
import SupplierDetail from '../../client/pages/inventory/suppliers/detail.js';

const state = vi.hoisted(() => ({
  actions: ['view', 'create', 'edit'],
  request: vi.fn(),
}));
vi.mock('@nocobase/app-plugin-authentication/client', () => ({
  useAuthentication: () => ({ session: { user: { id: 'user' } } }),
}));
vi.mock('@nocobase/app-plugin-authorization/client', () => ({
  useCan: ({ action }: { action: string }) => ({
    can: state.actions.includes(action),
  }),
}));
vi.mock('@nocobase/app-plugin-multi-portal/client/layout', () => ({
  usePortalApi: () => ({ request: state.request }),
}));
vi.mock('@nocobase/i18n/client', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@nocobase/app-client', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@nocobase/app-client')>();
  return {
    ...original,
    useSubmission: () => ({
      submitting: false,
      run: (
        form: unknown,
        submit: (
          key: string,
          signal: AbortSignal,
          snapshot: unknown,
        ) => unknown,
      ) => submit('test-key', new AbortController().signal, form),
    }),
  };
});

const supplier = {
  id: 'a',
  name: 'Alpha',
  code: 'ABC',
  contact: 'Alex',
  phone: '555',
  status: 'active',
};

function show(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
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
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  state.actions = ['view', 'create', 'edit'];
  state.request.mockReset();
  state.request.mockImplementation(
    ({ path, method }: { path: string; method?: string }) =>
      Promise.resolve(
        method === 'POST'
          ? { data: supplier }
          : path === 'suppliers'
            ? { data: [supplier], meta: { total: 1, page: 1, pageSize: 20 } }
            : { data: supplier },
      ),
  );
});

it('shows a duplicate code error on the code field', async () => {
  state.request.mockRejectedValue(
    new ApiClientError('Duplicate', {
      status: 409,
      reason: 'INVENTORY_SUPPLIER_CODE_EXISTS',
    }),
  );
  show('/portals/inventory/suppliers/new');
  fireEvent.change(screen.getByLabelText('inventory.name'), {
    target: { value: 'Alpha' },
  });
  fireEvent.change(screen.getByLabelText('inventory.code'), {
    target: { value: 'ABC' },
  });
  fireEvent.click(screen.getByText('inventory.save'));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'inventory.codeExists',
  );
  expect(screen.getByLabelText(/inventory.code/)).toHaveAttribute(
    'aria-invalid',
    'true',
  );
});

it('loads suppliers and sends search and status filters', async () => {
  show('/portals/inventory/suppliers');
  expect(await screen.findByText('Alpha')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('inventory.search'), {
    target: { value: 'ABC' },
  });
  fireEvent.change(screen.getByLabelText('inventory.status'), {
    target: { value: 'inactive' },
  });
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'suppliers',
        query: expect.objectContaining({ q: 'ABC', status: 'inactive' }),
      }),
    ),
  );
});

it('shows a read-only detail when edit is not granted', async () => {
  state.actions = ['view'];
  show('/portals/inventory/suppliers/a');
  expect(await screen.findByDisplayValue('ABC')).toBeDisabled();
  expect(screen.queryByText('inventory.edit')).toBeNull();
});

it('creates a supplier and submits edited details', async () => {
  show('/portals/inventory/suppliers/new');
  fireEvent.change(screen.getByLabelText('inventory.name'), {
    target: { value: 'Alpha' },
  });
  fireEvent.change(screen.getByLabelText('inventory.code'), {
    target: { value: 'ABC' },
  });
  fireEvent.click(screen.getByText('inventory.save'));
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        json: expect.objectContaining({ name: 'Alpha', code: 'ABC' }),
      }),
    ),
  );
});

it('edits an existing supplier', async () => {
  show('/portals/inventory/suppliers/a');
  fireEvent.click(await screen.findByText('inventory.edit'));
  await screen.findByDisplayValue('ABC');
  fireEvent.change(screen.getByLabelText('inventory.name'), {
    target: { value: 'Updated' },
  });
  fireEvent.click(screen.getByText('inventory.save'));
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
  show('/portals/inventory/suppliers');
  expect(await screen.findByText('Alpha')).toBeTruthy();
  expect(screen.queryByText('inventory.add')).toBeNull();
});
