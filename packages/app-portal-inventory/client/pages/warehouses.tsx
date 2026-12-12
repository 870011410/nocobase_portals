import { ApiClientError, useSubmission } from '@nocobase/app-client';
import {
  useAuthorizationRevision,
  useCan,
} from '@nocobase/app-plugin-authorization/client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { useTranslation } from '@nocobase/i18n/client';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactElement } from 'react';

type Warehouse = {
  id: string;
  code: string;
  name: string;
  address: string;
  manager: string;
  enabled: boolean;
};
type Fields = Omit<Warehouse, 'id' | 'enabled'>;
const emptyFields: Fields = { code: '', name: '', address: '', manager: '' };
const requiredFields = ['code', 'name', 'address', 'manager'] as const;
const resource = { type: 'composite', id: 'inventory.warehouses' };

export default function WarehousesPage(): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const revision = useAuthorizationRevision();
  const { can, isPending } = useCan({ resource, action: 'view' });
  if (!can)
    return (
      <p role={isPending ? 'status' : 'alert'}>
        {t(isPending ? 'warehouse.loading' : 'warehouse.loadError')}
      </p>
    );
  return (
    <WarehouseList
      key={JSON.stringify(api.portalQueryKey('warehouses', revision))}
      revision={revision}
    />
  );
}

function WarehouseList({ revision }: { revision: number }): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const canCreate = useCan({ resource, action: 'create' }).can;
  const canEdit = useCan({ resource, action: 'edit' }).can;
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<Fields>(emptyFields);
  const [editing, setEditing] = useState<Warehouse | undefined>();
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const list = useQuery({
    queryKey: api.portalQueryKey('warehouses', revision, search),
    placeholderData: undefined,
    queryFn: async ({ signal }) =>
      (
        await api.request<{ data: Warehouse[] }>({
          path: 'warehouses',
          query: { search },
          signal,
        })
      ).data,
  });
  const submission = useSubmission({ scope: 'inventory:warehouses' });

  function startCreate() {
    setEditing(undefined);
    setForm(emptyFields);
    setError('');
    setFormOpen(true);
  }

  function startEdit(warehouse: Warehouse) {
    setEditing(warehouse);
    setForm({
      code: warehouse.code,
      name: warehouse.name,
      address: warehouse.address,
      manager: warehouse.manager,
    });
    setError('');
    setFormOpen(true);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing ? !canEdit : !canCreate) return;
    const missing = requiredFields.find((field) => !form[field].trim());
    if (missing) {
      setError(t('warehouse.required', { field: t('warehouse.' + missing) }));
      return;
    }
    setError('');
    try {
      await submission.run(form, (key, signal, snapshot) =>
        api.request({
          path: editing
            ? `warehouses/${encodeURIComponent(editing.id)}`
            : 'warehouses',
          method: editing ? 'PATCH' : 'POST',
          json: snapshot,
          signal,
          headers: { 'Idempotency-Key': key },
        }),
      );
      setFormOpen(false);
      await list.refetch();
    } catch (cause) {
      setError(
        cause instanceof ApiClientError &&
          cause.reason === 'INVENTORY_WAREHOUSE_CODE_EXISTS'
          ? t('warehouse.duplicate')
          : t('warehouse.saveError'),
      );
    }
  }

  async function setEnabled(warehouse: Warehouse) {
    const next = !warehouse.enabled;
    try {
      await submission.run(
        { id: warehouse.id, enabled: next },
        (key, signal, snapshot) =>
          api.request({
            path: `warehouses/${encodeURIComponent(snapshot.id)}`,
            method: 'PATCH',
            json: { enabled: snapshot.enabled },
            signal,
            headers: { 'Idempotency-Key': key },
          }),
      );
      await list.refetch();
    } catch {
      setError(t('warehouse.saveError'));
    }
  }

  const rows = list.data ?? [];
  return (
    <main className='mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6'>
      <header className='flex flex-wrap items-start justify-between gap-4'>
        <div>
          <h1 className='text-2xl font-semibold'>{t('warehouse.title')}</h1>
          <p className='mt-1 text-sm text-muted-foreground'>
            {t('warehouse.description')}
          </p>
        </div>
        {canCreate && (
          <button
            type='button'
            className='rounded-md bg-primary px-4 py-2 text-primary-foreground'
            onClick={startCreate}
          >
            {t('warehouse.new')}
          </button>
        )}
      </header>
      <section className='space-y-4'>
        <div className='flex flex-wrap gap-2'>
          <input
            aria-label={t('warehouse.search')}
            className='h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 sm:max-w-sm'
            placeholder={t('warehouse.searchPlaceholder')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search && (
            <button
              className='rounded-md border px-3 py-2'
              type='button'
              onClick={() => setSearch('')}
            >
              {t('warehouse.clear')}
            </button>
          )}
        </div>
        {error && (
          <p role='alert' className='text-sm text-destructive'>
            {error}
          </p>
        )}
        {formOpen && (
          <form
            className='grid gap-3 rounded-md border p-4 sm:grid-cols-2'
            onSubmit={(event) => void save(event)}
          >
            <h2 className='text-lg font-medium sm:col-span-2'>
              {editing ? t('warehouse.edit') : t('warehouse.new')}
            </h2>
            {(['code', 'name', 'address', 'manager'] as const).map((field) => (
              <label className='grid gap-1 text-sm' key={field}>
                {t(`warehouse.${field}`)}
                <input
                  className='h-10 rounded-md border border-input bg-background px-3'
                  required
                  value={form[field]}
                  onChange={(event) =>
                    setForm({ ...form, [field]: event.target.value })
                  }
                />
              </label>
            ))}
            <div className='flex justify-end gap-2 sm:col-span-2'>
              <button
                type='button'
                className='rounded-md border px-4 py-2'
                onClick={() => setFormOpen(false)}
              >
                {t('warehouse.cancel')}
              </button>
              <button
                type='submit'
                disabled={submission.submitting}
                className='rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50'
              >
                {t('warehouse.save')}
              </button>
            </div>
          </form>
        )}
        {list.isLoading ? (
          <p role='status'>{t('warehouse.loading')}</p>
        ) : list.isError ? (
          <p role='alert'>{t('warehouse.loadError')}</p>
        ) : rows.length === 0 ? (
          <p className='py-8 text-center text-muted-foreground'>
            {search ? t('warehouse.noResults') : t('warehouse.empty')}
          </p>
        ) : (
          <>
            <div className='hidden overflow-x-auto rounded-md border md:block'>
              <table className='w-full text-left text-sm'>
                <thead className='bg-muted'>
                  <tr>
                    {(
                      ['code', 'name', 'address', 'manager', 'status'] as const
                    ).map((field) => (
                      <th className='px-4 py-3 font-medium' key={field}>
                        {t(`warehouse.${field}`)}
                      </th>
                    ))}
                    <th className='px-4 py-3' />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((warehouse) => (
                    <tr className='border-t' key={warehouse.id}>
                      <td className='px-4 py-3'>{warehouse.code}</td>
                      <td className='px-4 py-3'>{warehouse.name}</td>
                      <td className='px-4 py-3'>{warehouse.address}</td>
                      <td className='px-4 py-3'>{warehouse.manager}</td>
                      <td className='px-4 py-3'>
                        {t(
                          warehouse.enabled
                            ? 'warehouse.enabled'
                            : 'warehouse.disabled',
                        )}
                      </td>
                      <td className='px-4 py-3 text-right'>
                        {canEdit && (
                          <>
                            <button
                              type='button'
                              className='mr-3 underline'
                              onClick={() => startEdit(warehouse)}
                            >
                              {t('warehouse.edit')}
                            </button>
                            <button
                              type='button'
                              className='underline'
                              disabled={submission.submitting}
                              onClick={() => void setEnabled(warehouse)}
                            >
                              {t(
                                warehouse.enabled
                                  ? 'warehouse.disable'
                                  : 'warehouse.enable',
                              )}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className='grid gap-3 md:hidden'>
              {rows.map((warehouse) => (
                <li
                  className='grid gap-2 rounded-md border p-4'
                  key={warehouse.id}
                >
                  <div className='flex justify-between gap-3'>
                    <strong>{warehouse.name}</strong>
                    <span>
                      {t(
                        warehouse.enabled
                          ? 'warehouse.enabled'
                          : 'warehouse.disabled',
                      )}
                    </span>
                  </div>
                  <p className='text-sm text-muted-foreground'>
                    {warehouse.code}
                  </p>
                  <p className='text-sm'>{warehouse.address}</p>
                  <p className='text-sm'>
                    {t('warehouse.manager')}: {warehouse.manager}
                  </p>
                  {canEdit && (
                    <div className='flex gap-4 border-t pt-2'>
                      <button
                        type='button'
                        className='underline'
                        onClick={() => startEdit(warehouse)}
                      >
                        {t('warehouse.edit')}
                      </button>
                      <button
                        type='button'
                        className='underline'
                        disabled={submission.submitting}
                        onClick={() => void setEnabled(warehouse)}
                      >
                        {t(
                          warehouse.enabled
                            ? 'warehouse.disable'
                            : 'warehouse.enable',
                        )}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  );
}
