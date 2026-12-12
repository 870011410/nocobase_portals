import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import WarehousesPage from '../../client/pages/warehouses.js';

const state = vi.hoisted(() => ({
  can: true,
  pending: false,
  revision: 0,
  user: 'reader',
  request: vi.fn(),
}));
vi.mock('@nocobase/app-plugin-authorization/client', () => ({
  useAuthorizationRevision: () => state.revision,
  useCan: () => ({ can: state.can, isPending: state.pending }),
}));
vi.mock('@nocobase/app-plugin-multi-portal/client/layout', () => ({
  usePortalApi: () => ({
    request: state.request,
    portalQueryKey: (...parts: unknown[]) => [
      'portal',
      'inventory',
      state.user,
      ...parts,
    ],
  }),
}));
vi.mock('@nocobase/app-client', () => ({
  useSubmission: () => ({ submitting: false }),
}));
vi.mock('@nocobase/i18n/client', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { field: string }) =>
      values ? key + ':' + values.field : key,
  }),
}));

it('hides cached rows and the open edit form while view permission is checked and after revocation', () => {
  const queries = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  queries.setQueryData(
    ['portal', 'inventory', 'reader', 'warehouses', 0, ''],
    [
      {
        id: 'warehouse',
        code: 'WH',
        name: 'Warehouse',
        address: 'Private road',
        manager: 'Private manager',
        enabled: true,
      },
    ],
  );
  const page = () => (
    <QueryClientProvider client={queries}>
      <WarehousesPage />
    </QueryClientProvider>
  );
  const { rerender, unmount } = render(page());
  fireEvent.click(screen.getAllByRole('button', { name: 'warehouse.edit' })[0]);
  expect(screen.getByDisplayValue('Private road')).toBeTruthy();
  state.can = false;
  state.pending = true;
  rerender(page());
  expect(screen.getByRole('status').textContent).toBe('warehouse.loading');
  expect(screen.queryAllByText(/Private/)).toHaveLength(0);
  expect(screen.queryByDisplayValue('Private road')).toBeNull();
  state.pending = false;
  rerender(page());
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.queryAllByText(/Private/)).toHaveLength(0);
  state.can = true;
  state.user = 'other';
  state.request.mockResolvedValue({ data: [] });
  rerender(page());
  expect(screen.queryAllByText(/Private/)).toHaveLength(0);
  unmount();
});

it('keeps warehouses outside the narrowed scope hidden while the same user reloads', async () => {
  state.user = 'reader';
  state.revision = 0;
  const warehouseA = {
    id: 'a',
    code: 'A',
    name: 'Warehouse A',
    address: 'Address A',
    manager: 'Manager A',
    enabled: true,
  };
  const warehouseB = {
    ...warehouseA,
    id: 'b',
    code: 'B',
    name: 'Warehouse B',
    address: 'Address B',
    manager: 'Manager B',
  };
  state.request.mockResolvedValue({ data: [warehouseA, warehouseB] });
  const queries = new QueryClient();
  const page = () => (
    <QueryClientProvider client={queries}>
      <WarehousesPage />
    </QueryClientProvider>
  );
  const { rerender, unmount } = render(page());
  expect(await screen.findAllByText('Address B')).not.toHaveLength(0);
  expect(screen.getAllByText(/Manager B/)).not.toHaveLength(0);
  fireEvent.click(screen.getAllByRole('button', { name: 'warehouse.edit' })[1]);
  expect(screen.getByDisplayValue('Address B')).toBeTruthy();

  const response = Promise.withResolvers<{ data: (typeof warehouseA)[] }>();
  state.request.mockClear().mockReturnValue(response.promise);
  state.revision = 1;
  state.can = false;
  state.pending = true;
  rerender(page());
  expect(screen.queryAllByText(/Address B|Manager B/)).toHaveLength(0);
  expect(screen.queryByDisplayValue('Address B')).toBeNull();

  state.can = true;
  state.pending = false;
  rerender(page());
  expect(screen.queryAllByText(/Address B|Manager B/)).toHaveLength(0);
  expect(screen.queryByDisplayValue('Manager B')).toBeNull();
  expect(screen.getByRole('status').textContent).toBe('warehouse.loading');
  expect(state.request).toHaveBeenCalledTimes(1);

  response.resolve({ data: [warehouseA] });
  expect(await screen.findAllByText('Address A')).not.toHaveLength(0);
  expect(screen.queryAllByText(/Address B|Manager B/)).toHaveLength(0);
  unmount();
});

it('identifies whitespace-only required fields in both create and edit forms', () => {
  state.user = 'reader';
  state.revision = 0;
  state.request.mockClear();
  const queries = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  queries.setQueryData(
    ['portal', 'inventory', 'reader', 'warehouses', 0, ''],
    [
      {
        id: 'warehouse',
        code: 'WH',
        name: 'Warehouse',
        address: 'Road',
        manager: 'Manager',
        enabled: true,
      },
    ],
  );
  render(
    <QueryClientProvider client={queries}>
      <WarehousesPage />
    </QueryClientProvider>,
  );
  for (const [mode, field] of [
    ['new', 'code'],
    ['edit', 'manager'],
  ]) {
    fireEvent.click(
      screen.getAllByRole('button', { name: 'warehouse.' + mode })[0],
    );
    const input = screen.getByLabelText('warehouse.' + field);
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.submit(input.closest('form')!);
    expect(screen.getByRole('alert').textContent).toBe(
      'warehouse.required:warehouse.' + field,
    );
  }
  expect(state.request).not.toHaveBeenCalled();
});
