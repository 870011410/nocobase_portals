import { useAuthentication } from '@nocobase/app-plugin-authentication/client';
import { useCan } from '@nocobase/app-plugin-authorization/client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { useTranslation } from '@nocobase/i18n/client';
import { useQuery } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { useState, type ReactElement } from 'react';
import { Link } from 'react-router';
import { PageContainer } from '#components/page-container';
import { PageHeader } from '#components/page-header';
import { Button } from '#components/ui/button';
import { Input } from '#components/ui/input';
import { supplierResource, type Supplier } from './model.js';

export default function SuppliersPage(): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const { session } = useAuthentication();
  const canView = useCan({ resource: supplierResource, action: 'view' }).can;
  const canCreate = useCan({
    resource: supplierResource,
    action: 'create',
  }).can;
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const suppliers = useQuery({
    queryKey: ['inventorySuppliers', session?.user.id, search, status, page],
    enabled: canView,
    queryFn: ({ signal }) =>
      api.request<{
        data: Supplier[];
        meta: { total: number; page: number; pageSize: number };
      }>({
        path: 'suppliers',
        query: { q: search, status: status || undefined, page, pageSize: 20 },
        signal,
      }),
  });
  return (
    <PageContainer>
      <PageHeader
        title={t('inventory.title')}
        actions={
          canCreate && (
            <Button
              nativeButton={false}
              render={<Link to='/portals/inventory/suppliers/new' />}
            >
              <PlusIcon data-icon='inline-start' />
              {t('inventory.add')}
            </Button>
          )
        }
      />
      {!canView && <p>{t('inventory.noAccess')}</p>}
      {canView && (
        <>
          <div className='flex flex-col gap-3 sm:flex-row'>
            <Input
              aria-label={t('inventory.search')}
              placeholder={t('inventory.search')}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <select
              aria-label={t('inventory.status')}
              className='h-9 rounded-md border border-input bg-background px-3 text-sm'
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value=''>{t('inventory.allStatuses')}</option>
              <option value='active'>{t('inventory.active')}</option>
              <option value='inactive'>{t('inventory.inactive')}</option>
            </select>
          </div>
          {suppliers.isPending && <p role='status'>{t('inventory.loading')}</p>}
          {suppliers.isError && (
            <p role='alert' className='text-destructive'>
              {t('inventory.loadError')}
            </p>
          )}
          {suppliers.data && (
            <>
              {!suppliers.data.data.length && (
                <p className='text-muted-foreground'>{t('inventory.empty')}</p>
              )}
              <ul className='divide-y border-y'>
                {suppliers.data.data.map((supplier) => (
                  <li
                    key={supplier.id}
                    className='flex flex-wrap items-center justify-between gap-3 py-3'
                  >
                    <div className='min-w-0'>
                      <p className='font-medium break-words'>{supplier.name}</p>
                      <p className='text-sm text-muted-foreground'>
                        {supplier.code} · {supplier.contact || '—'} ·{' '}
                        {supplier.phone || '—'} ·{' '}
                        {t(`inventory.${supplier.status}`)}
                      </p>
                    </div>
                    <Button
                      nativeButton={false}
                      variant='outline'
                      render={
                        <Link
                          to={`/portals/inventory/suppliers/${supplier.id}`}
                        />
                      }
                    >
                      {t('inventory.view')}
                    </Button>
                  </li>
                ))}
              </ul>
              <div className='flex items-center justify-end gap-2'>
                <Button
                  variant='outline'
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  {t('inventory.previous')}
                </Button>
                <span>{page}</span>
                <Button
                  variant='outline'
                  disabled={page * 20 >= suppliers.data.meta.total}
                  onClick={() => setPage(page + 1)}
                >
                  {t('inventory.next')}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </PageContainer>
  );
}
