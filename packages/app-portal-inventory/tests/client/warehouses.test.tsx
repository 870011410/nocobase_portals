import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import WarehousesPage from '../../client/pages/warehouses.js';

const state = vi.hoisted(() => ({
  can: true,
  pending: false,
  user: 'reader',
  request: vi.fn(),
}));
vi.mock('@nocobase/app-plugin-authorization/client', () => ({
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
    ['portal', 'inventory', 'reader', 'warehouses', ''],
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

it('identifies whitespace-only required fields in both create and edit forms', () => {
  state.user = 'reader';
  state.request.mockClear();
  const queries = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  queries.setQueryData(
    ['portal', 'inventory', 'reader', 'warehouses', ''],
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
