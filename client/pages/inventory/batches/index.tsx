import { useAuthentication } from '@nocobase/app-plugin-authentication/client';
import { useCan } from '@nocobase/app-plugin-authorization/client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { useTranslation } from '@nocobase/i18n/client';
import { useQuery } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { useState, type FormEvent, type ReactElement } from 'react';
import { Link } from 'react-router';
import { PageContainer } from '#components/page-container';
import { PageHeader } from '#components/page-header';
import { Button } from '#components/ui/button';
import { Input } from '#components/ui/input';
import { Label } from '#components/ui/label';
import { batchResource, type Batch, type Page } from './model.js';

const pageSize = 20;

export default function BatchesPage(): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const { session } = useAuthentication();
  const canView = useCan({ resource: batchResource, action: 'view' }).can;
  const canCreate = useCan({ resource: batchResource, action: 'create' }).can;
  const [filter, setFilter] = useState({ batchNo: '', productionNo: '' });
  const [applied, setApplied] = useState({ batchNo: '', productionNo: '' });
  const [cursors, setCursors] = useState<Array<string | undefined>>([
    undefined,
  ]);
  const cursor = cursors[cursors.length - 1];
  const batches = useQuery({
    queryKey: [
      'inventoryBatches',
      session?.user.id,
      applied.batchNo,
      applied.productionNo,
      cursor,
    ],
    enabled: canView,
    queryFn: ({ signal }) =>
      api.request<Page<Batch>>({
        path: 'batches',
        query: {
          batchNo: applied.batchNo || undefined,
          productionNo: applied.productionNo || undefined,
          cursor,
          pageSize,
        },
        signal,
      }),
  });

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApplied(filter);
    setCursors([undefined]);
  }

  function reset() {
    setFilter({ batchNo: '', productionNo: '' });
    setApplied({ batchNo: '', productionNo: '' });
    setCursors([undefined]);
  }

  const rows = batches.data?.data ?? [];
  const next = batches.data?.meta.nextCursor ?? null;
  return (
    <PageContainer>
      <PageHeader
        title={t('inventory.batches.title')}
        description={t('inventory.batches.description')}
        actions={
          canCreate && (
            <Button
              nativeButton={false}
              render={<Link to='/portals/inventory/batches/new' />}
            >
              <PlusIcon data-icon='inline-start' />
              {t('inventory.batches.new')}
            </Button>
          )
        }
      />
      {!canView && <p>{t('inventory.batches.noAccess')}</p>}
      {canView && (
        <>
          <form
            className='flex flex-col gap-3 sm:flex-row sm:items-end'
            onSubmit={search}
          >
            <Label className='grid flex-1 gap-1.5'>
              {t('inventory.batches.filterBatchNo')}
              <Input
                value={filter.batchNo}
                maxLength={32}
                onChange={(event) =>
                  setFilter({ ...filter, batchNo: event.target.value })
                }
              />
            </Label>
            <Label className='grid flex-1 gap-1.5'>
              {t('inventory.batches.filterProductionNo')}
              <Input
                value={filter.productionNo}
                maxLength={128}
                onChange={(event) =>
                  setFilter({ ...filter, productionNo: event.target.value })
                }
              />
            </Label>
            <div className='flex gap-2'>
              <Button type='submit'>{t('inventory.batches.search')}</Button>
              <Button type='button' variant='outline' onClick={reset}>
                {t('inventory.batches.clear')}
              </Button>
            </div>
          </form>
          {batches.isPending && (
            <p role='status'>{t('inventory.batches.loading')}</p>
          )}
          {batches.isError && (
            <p role='alert' className='text-destructive'>
              {t('inventory.batches.loadError')}
            </p>
          )}
          {batches.data && (
            <>
              {rows.length === 0 && (
                <div className='py-8 text-center text-muted-foreground'>
                  <p>
                    {applied.batchNo || applied.productionNo
                      ? t('inventory.batches.noResults')
                      : t('inventory.batches.empty')}
                  </p>
                  <p className='mt-1 text-sm'>
                    {t('inventory.batches.emptyHint')}
                  </p>
                </div>
              )}
              {rows.length > 0 && (
                <>
                  <div className='hidden overflow-x-auto rounded-md border md:block'>
                    <table className='w-full text-left text-sm'>
                      <thead className='bg-muted'>
                        <tr>
                          {(
                            [
                              'batchNo',
                              'productionNo',
                              'purchase',
                              'supplierShortName',
                              'sku',
                              'quantity',
                            ] as const
                          ).map((column) => (
                            <th className='px-4 py-3 font-medium' key={column}>
                              {t('inventory.batches.column.' + column)}
                            </th>
                          ))}
                          <th className='px-4 py-3' />
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((batch) => (
                          <tr className='border-t' key={batch.id}>
                            <td className='px-4 py-3 font-medium'>
                              {batch.batchNo}
                            </td>
                            <td className='px-4 py-3'>{batch.productionNo}</td>
                            <td className='px-4 py-3'>
                              {batch.purchaseNo} · {batch.lineNo}
                            </td>
                            <td className='px-4 py-3'>
                              {batch.supplierShortName}
                            </td>
                            <td className='px-4 py-3'>{batch.sku}</td>
                            <td className='px-4 py-3'>{batch.quantity}</td>
                            <td className='px-4 py-3 text-right'>
                              <Button
                                nativeButton={false}
                                variant='outline'
                                render={
                                  <Link
                                    to={`/portals/inventory/batches/${batch.id}`}
                                  />
                                }
                              >
                                {t('inventory.batches.view')}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul className='grid gap-3 md:hidden'>
                    {rows.map((batch) => (
                      <li
                        className='grid gap-2 rounded-md border p-4'
                        key={batch.id}
                      >
                        <div className='flex flex-wrap items-baseline justify-between gap-2'>
                          <strong>{batch.batchNo}</strong>
                          <span className='text-sm text-muted-foreground'>
                            {batch.productionNo}
                          </span>
                        </div>
                        <p className='text-sm'>
                          {batch.purchaseNo} · {batch.lineNo}
                        </p>
                        <p className='text-sm text-muted-foreground'>
                          {batch.supplierShortName} · {batch.sku} ·{' '}
                          {batch.quantity}
                        </p>
                        <Button
                          nativeButton={false}
                          variant='outline'
                          className='justify-self-start'
                          render={
                            <Link
                              to={`/portals/inventory/batches/${batch.id}`}
                            />
                          }
                        >
                          {t('inventory.batches.view')}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <div className='flex items-center justify-end gap-2'>
                <Button
                  variant='outline'
                  disabled={cursors.length === 1}
                  onClick={() => setCursors(cursors.slice(0, -1))}
                >
                  {t('inventory.batches.previous')}
                </Button>
                <span>{cursors.length}</span>
                <Button
                  variant='outline'
                  disabled={!next}
                  onClick={() => next && setCursors([...cursors, next])}
                >
                  {t('inventory.batches.next')}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </PageContainer>
  );
}
