import { useAuthentication } from '@nocobase/app-plugin-authentication/client';
import { useCan } from '@nocobase/app-plugin-authorization/client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { useTranslation } from '@nocobase/i18n/client';
import { cn } from 'cn';
import { useQuery } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { useMemo, useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router';
import { PageContainer } from '#components/page-container';
import { PageHeader } from '#components/page-header';
import { StatusBadge } from '#components/status-badge';
import { Button } from '#components/ui/button';
import { Input } from '#components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#components/ui/table';
import { WarehouseBreadcrumb } from './breadcrumb.js';
import {
  formatDateTime,
  warehouseResource,
  type Warehouse,
  type WarehouseStatus,
} from './model.js';

type Filters = {
  status: '' | WarehouseStatus;
  enabled: '' | 'true' | 'false';
  enableWms: '' | 'true' | 'false';
  syncInventory: '' | 'true' | 'false';
  thirdParty: '' | 'true' | 'false';
};

const emptyFilters: Filters = {
  status: '',
  enabled: '',
  enableWms: '',
  syncInventory: '',
  thirdParty: '',
};

const filterGroups: ReadonlyArray<{
  key: keyof Filters;
  label: string;
  options: ReadonlyArray<{ value: string; label: string }>;
}> = [
  {
    key: 'status',
    label: 'warehouse.filterStatus',
    options: [
      { value: '', label: 'warehouse.all' },
      { value: 'draft', label: 'warehouse.statusDraft' },
      { value: 'official', label: 'warehouse.statusOfficial' },
    ],
  },
  {
    key: 'enabled',
    label: 'warehouse.filterEnabled',
    options: [
      { value: '', label: 'warehouse.all' },
      { value: 'true', label: 'warehouse.enabled' },
      { value: 'false', label: 'warehouse.disabled' },
    ],
  },
  {
    key: 'enableWms',
    label: 'warehouse.filterEnableWms',
    options: [
      { value: '', label: 'warehouse.all' },
      { value: 'true', label: 'warehouse.yes' },
      { value: 'false', label: 'warehouse.no' },
    ],
  },
  {
    key: 'syncInventory',
    label: 'warehouse.filterSyncInventory',
    options: [
      { value: '', label: 'warehouse.all' },
      { value: 'true', label: 'warehouse.yes' },
      { value: 'false', label: 'warehouse.no' },
    ],
  },
  {
    key: 'thirdParty',
    label: 'warehouse.filterThirdParty',
    options: [
      { value: '', label: 'warehouse.all' },
      { value: 'true', label: 'warehouse.yes' },
      { value: 'false', label: 'warehouse.no' },
    ],
  },
];

const pageSize = 20;

export default function WarehousesPage(): ReactElement {
  const { t } = useTranslation();
  const { can, isPending } = useCan({
    resource: warehouseResource,
    action: 'view',
  });
  if (!can) {
    return (
      <PageContainer>
        <WarehouseBreadcrumb current='list' />
        <p
          role={isPending ? 'status' : 'alert'}
          className='text-muted-foreground'
        >
          {t(isPending ? 'warehouse.loading' : 'warehouse.noAccess')}
        </p>
      </PageContainer>
    );
  }
  return <WarehouseList />;
}

function WarehouseList(): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const { session } = useAuthentication();
  const navigate = useNavigate();
  const canCreate = useCan({
    resource: warehouseResource,
    action: 'create',
  }).can;
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hint, setHint] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const query = useMemo(
    () => ({
      search: search.trim() || undefined,
      status: filters.status || undefined,
      enabled: filters.enabled || undefined,
      enableWms: filters.enableWms || undefined,
      syncInventory: filters.syncInventory || undefined,
      thirdParty: filters.thirdParty || undefined,
      page,
      pageSize,
    }),
    [search, filters, page],
  );
  const filtered =
    Boolean(search.trim()) || Object.values(filters).some(Boolean);
  const list = useQuery({
    queryKey: ['inventoryWarehouses', session?.user.id, query],
    queryFn: ({ signal }) =>
      api.request<{
        data: Warehouse[];
        meta: { total: number; page: number; pageSize: number };
      }>({ path: 'warehouses', query, signal }),
  });
  const rows = list.data?.data ?? [];
  const total = list.data?.meta.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const allSelected =
    rows.length > 0 && rows.every((row) => selected.has(row.id));

  function updateFilter(key: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  function clearAll() {
    setSearch('');
    setFilters(emptyFilters);
    setPage(1);
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(rows.map((row) => row.id)));
  }

  function toggleRow(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const columns = [
    'status',
    'code',
    'name',
    'warehouseCode',
    'enabled',
    'company',
    'factory',
    'type',
    'region',
    'enableWms',
    'syncInventory',
    'externalPartner',
    'thirdParty',
    'createdAt',
  ] as const;

  return (
    <PageContainer className='space-y-4'>
      <WarehouseBreadcrumb current='list' />
      <PageHeader
        title={t('warehouse.title')}
        description={t('warehouse.description')}
        actions={
          <>
            {canCreate && (
              <Button
                onClick={() => {
                  void navigate('/portals/inventory/warehouses/new');
                }}
              >
                <PlusIcon data-icon='inline-start' />
                {t('warehouse.new')}
              </Button>
            )}
            <Button
              variant='outline'
              onClick={() => setHint(t('warehouse.operationsUnavailable'))}
            >
              {t('warehouse.operations')}
            </Button>
          </>
        }
      />
      {hint && (
        <p
          role='status'
          className='rounded-md border border-border bg-muted px-3 py-2 text-sm'
        >
          {hint}
        </p>
      )}
      <div className='flex flex-col gap-4 lg:flex-row'>
        <aside
          className={cn('shrink-0 lg:w-56 lg:block', !filtersOpen && 'hidden')}
          aria-label={t('warehouse.filters')}
        >
          <h2 className='mb-2 text-sm font-medium'>{t('warehouse.filters')}</h2>
          <div className='space-y-4'>
            {filterGroups.map((group) => (
              <fieldset key={group.key}>
                <legend className='mb-1 text-sm text-muted-foreground'>
                  {t(group.label)}
                </legend>
                <div className='space-y-1'>
                  {group.options.map((option) => (
                    <label
                      key={option.value || 'all'}
                      className='flex cursor-pointer items-center gap-2 text-sm'
                    >
                      <input
                        type='radio'
                        name={'warehouse-filter-' + group.key}
                        value={option.value}
                        checked={filters[group.key] === option.value}
                        onChange={() => updateFilter(group.key, option.value)}
                      />
                      {t(option.label)}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        </aside>
        <div className='min-w-0 flex-1 space-y-3'>
          <div className='flex flex-wrap items-center gap-2'>
            <Input
              aria-label={t('warehouse.search')}
              placeholder={t('warehouse.searchPlaceholder')}
              value={search}
              className='max-w-sm'
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <Button
              variant='outline'
              className='lg:hidden'
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              {t('warehouse.filters')}
            </Button>
            {(filtered || search) && (
              <Button variant='outline' onClick={clearAll}>
                {t('warehouse.clear')}
              </Button>
            )}
            <span className='ml-auto text-sm text-muted-foreground'>
              {t('warehouse.total', { total })}
            </span>
          </div>
          {list.isPending ? (
            <p role='status' className='py-8 text-center text-muted-foreground'>
              {t('warehouse.loading')}
            </p>
          ) : list.isError ? (
            <p role='alert' className='py-8 text-center text-destructive'>
              {t('warehouse.loadError')}
            </p>
          ) : rows.length === 0 ? (
            <p className='py-8 text-center text-muted-foreground'>
              {filtered ? t('warehouse.noResults') : t('warehouse.empty')}
            </p>
          ) : (
            <>
              <div className='overflow-x-auto rounded-md border'>
                <Table className='min-w-[1100px] text-sm'>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-10'>
                        <input
                          type='checkbox'
                          aria-label={t('warehouse.columns.select')}
                          checked={allSelected}
                          onChange={toggleAll}
                        />
                      </TableHead>
                      {columns.map((column) => (
                        <TableHead key={column} className='whitespace-nowrap'>
                          {t('warehouse.columns.' + column)}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow
                        key={row.id}
                        tabIndex={0}
                        className='cursor-pointer'
                        onClick={() => {
                          void navigate(
                            '/portals/inventory/warehouses/' + row.id,
                          );
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter')
                            void navigate(
                              '/portals/inventory/warehouses/' + row.id,
                            );
                        }}
                      >
                        <TableCell onClick={(event) => event.stopPropagation()}>
                          <input
                            type='checkbox'
                            aria-label={
                              t('warehouse.columns.select') + ' ' + row.code
                            }
                            checked={selected.has(row.id)}
                            onChange={() => toggleRow(row.id)}
                          />
                        </TableCell>
                        <TableCell>
                          <StatusBadge
                            size='sm'
                            tone={
                              row.status === 'official' ? 'success' : 'info'
                            }
                          >
                            {t(
                              row.status === 'official'
                                ? 'warehouse.statusOfficial'
                                : 'warehouse.statusDraft',
                            )}
                          </StatusBadge>
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {row.code}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {row.name}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {row.warehouseCode || '—'}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {t(
                            row.enabled
                              ? 'warehouse.enabled'
                              : 'warehouse.disabled',
                          )}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {row.company || '—'}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {row.factory || '—'}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {row.type || '—'}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {row.region || '—'}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {t(row.enableWms ? 'warehouse.yes' : 'warehouse.no')}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {t(
                            row.syncInventory
                              ? 'warehouse.yes'
                              : 'warehouse.no',
                          )}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {t(
                            row.externalPartner
                              ? 'warehouse.yes'
                              : 'warehouse.no',
                          )}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {t(row.thirdParty ? 'warehouse.yes' : 'warehouse.no')}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {formatDateTime(row.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <span className='text-sm text-muted-foreground'>
                  {t('warehouse.pageInfo', { page, pages })}
                </span>
                <div className='flex gap-2'>
                  <Button
                    variant='outline'
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    {t('warehouse.previous')}
                  </Button>
                  <Button
                    variant='outline'
                    disabled={page >= pages}
                    onClick={() => setPage(page + 1)}
                  >
                    {t('warehouse.next')}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
