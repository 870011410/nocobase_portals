import { useToaster } from '@nocobase/app-client';
import { resolveListState } from '@nocobase/app-client';
import { useCan } from '@nocobase/app-plugin-authorization/client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { useTranslation } from '@nocobase/i18n/client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { ChevronDownIcon, PlusIcon, SlidersHorizontalIcon } from 'lucide-react';
import { useMemo, useState, type ReactElement } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { DataTable } from '#components/data-table';
import { PageContainer } from '#components/page-container';
import { PageHeader } from '#components/page-header';
import { RecordLink } from '#components/record-link';
import { StatusBadge } from '#components/status-badge';
import { Button } from '#components/ui/button';
import { Checkbox } from '#components/ui/checkbox';
import { Field, FieldLabel } from '#components/ui/field';
import { RadioGroup, RadioGroupItem } from '#components/ui/radio-group';
import { useIsMobile } from '#hooks/use-mobile';
import { useListLocation } from '#hooks/use-list-location';
import {
  readTableUrlState,
  useTableUrlState,
} from '#hooks/use-table-url-state';
import { useUrlSearch } from '#hooks/use-url-search';
import { cn } from 'cn';
import { WarehouseBreadcrumb } from './breadcrumb.js';
import { formatDateTime, warehouseResource, type Warehouse } from './model.js';

interface WarehouseList {
  readonly data: Warehouse[];
  readonly meta: {
    readonly total: number;
    readonly page: number;
    readonly pageSize: number;
  };
}

const PAGE_SIZES = [10, 20, 50, 100] as const;

type FlagKey = 'enabled' | 'enableWms' | 'syncInventory' | 'thirdParty';

export default function WarehousesPage(): ReactElement {
  const { t } = useTranslation();
  const toaster = useToaster();
  const api = usePortalApi();
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const { active, params } = useListLocation();
  const canView = useCan({ resource: warehouseResource, action: 'view' });
  const canCreate = useCan({ resource: warehouseResource, action: 'create' });
  const searchBox = useUrlSearch({ resetParams: ['page'] });
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = (params.get('q') ?? '').trim();
  const statusParam = params.get('status');
  const status =
    statusParam === 'draft' || statusParam === 'official' ? statusParam : '';
  const flag = (key: FlagKey): '' | 'true' | 'false' => {
    const value = params.get(key);
    return value === 'true' || value === 'false' ? value : '';
  };
  const enabled = flag('enabled');
  const enableWms = flag('enableWms');
  const syncInventory = flag('syncInventory');
  const thirdParty = flag('thirdParty');
  const hasFilters = Boolean(
    q || status || enabled || enableWms || syncInventory || thirdParty,
  );
  const activeFilterCount = [
    status,
    enabled,
    enableWms,
    syncInventory,
    thirdParty,
  ].filter(Boolean).length;

  const parsedTable = readTableUrlState(params, {
    defaultPageSize: 20,
    pageSizeOptions: PAGE_SIZES,
    sortColumns: [],
  });
  const page = parsedTable.paginationState.pageIndex + 1;
  const pageSize = parsedTable.paginationState.pageSize;

  const listQuery = useQuery({
    queryKey: api.portalQueryKey('warehouses', {
      q,
      status,
      enabled,
      enableWms,
      syncInventory,
      thirdParty,
      page,
      pageSize,
    }),
    enabled: active && canView.can,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      api.request<WarehouseList>({
        path: 'warehouses',
        query: {
          ...(q ? { q } : {}),
          ...(status ? { status } : {}),
          ...(enabled ? { enabled } : {}),
          ...(enableWms ? { enableWms } : {}),
          ...(syncInventory ? { syncInventory } : {}),
          ...(thirdParty ? { thirdParty } : {}),
          page,
          pageSize,
        },
        signal,
      }),
  });

  const current =
    listQuery.data && !listQuery.isPlaceholderData ? listQuery.data : undefined;
  const rows = listQuery.data?.data ?? [];
  const total = current?.meta.total ?? 0;
  const listState = resolveListState(
    {
      data: listQuery.data,
      error: listQuery.error,
      isPending: listQuery.isPending,
      isFetching: listQuery.isFetching,
      isPlaceholderData: listQuery.isPlaceholderData,
    },
    total,
    hasFilters,
  );
  const tableState = useTableUrlState({
    active,
    revision: listQuery.dataUpdatedAt,
    defaultPageSize: 20,
    pageSizeOptions: PAGE_SIZES,
    sortColumns: [],
    rowCount: current && !listQuery.error ? current.meta.total : undefined,
  });

  function updateFilter(name: string, value: string): void {
    searchBox.updateParams((next) => {
      if (value) next.set(name, value);
      else next.delete(name);
      next.delete('page');
    });
  }

  function clearFilters(): void {
    searchBox.clear((next) => {
      next.delete('status');
      next.delete('enabled');
      next.delete('enableWms');
      next.delete('syncInventory');
      next.delete('thirdParty');
    });
  }

  const statusLabel = (value: Warehouse['status']): string =>
    value === 'official'
      ? t('warehouse.status.official')
      : t('warehouse.status.draft');
  const yesNo = (value: boolean): string =>
    value ? t('warehouse.yes') : t('warehouse.no');
  const enabledLabel = (value: boolean): string =>
    value
      ? t('warehouse.enabledValue.true')
      : t('warehouse.enabledValue.false');

  const columns = useMemo<ColumnDef<Warehouse>[]>(
    () => [
      {
        id: 'select',
        header: ({ table }) => (
          <span onClick={(event) => event.stopPropagation()}>
            <Checkbox
              checked={table.getIsAllPageRowsSelected()}
              indeterminate={
                table.getIsSomePageRowsSelected() &&
                !table.getIsAllPageRowsSelected()
              }
              onCheckedChange={(checked) =>
                table.toggleAllPageRowsSelected(checked === true)
              }
              aria-label={t('warehouse.columns.selectAll')}
            />
          </span>
        ),
        cell: ({ row }) => (
          <span onClick={(event) => event.stopPropagation()}>
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(checked) =>
                row.toggleSelected(checked === true)
              }
              aria-label={t('warehouse.columns.selectRow', {
                name: row.original.name || row.original.code,
              })}
            />
          </span>
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        accessorKey: 'status',
        header: () => t('warehouse.columns.status'),
        cell: ({ row }) => (
          <StatusBadge
            size='sm'
            tone={row.original.status === 'official' ? 'success' : 'info'}
          >
            {statusLabel(row.original.status)}
          </StatusBadge>
        ),
      },
      {
        accessorKey: 'code',
        header: () => t('warehouse.columns.code'),
        cell: ({ row }) => (
          <RecordLink
            to={{
              pathname: `/portals/inventory/warehouses/${row.original.id}`,
              search: location.search,
            }}
            onClick={(event) => event.stopPropagation()}
            className='whitespace-nowrap'
          >
            {row.original.code}
          </RecordLink>
        ),
      },
      {
        accessorKey: 'name',
        header: () => t('warehouse.columns.name'),
        cell: ({ row }) => (
          <span
            className='block min-w-36 max-w-64 truncate'
            title={row.original.name}
          >
            {row.original.name}
          </span>
        ),
      },
      {
        accessorKey: 'easyWarehouseCode',
        header: () => t('warehouse.columns.easyWarehouseCode'),
        cell: ({ row }) => (
          <span className='whitespace-nowrap'>
            {row.original.easyWarehouseCode || '—'}
          </span>
        ),
      },
      {
        accessorKey: 'enabled',
        header: () => t('warehouse.columns.enabled'),
        cell: ({ row }) => (
          <span className='whitespace-nowrap'>
            {enabledLabel(row.original.enabled)}
          </span>
        ),
      },
      {
        accessorKey: 'company',
        header: () => t('warehouse.columns.company'),
        cell: ({ row }) => (
          <span className='whitespace-nowrap'>
            {row.original.company || '—'}
          </span>
        ),
      },
      {
        accessorKey: 'factory',
        header: () => t('warehouse.columns.factory'),
        cell: ({ row }) => (
          <span className='whitespace-nowrap'>
            {row.original.factory || '—'}
          </span>
        ),
      },
      {
        accessorKey: 'type',
        header: () => t('warehouse.columns.type'),
        cell: ({ row }) => (
          <span className='whitespace-nowrap'>{row.original.type || '—'}</span>
        ),
      },
      {
        accessorKey: 'region',
        header: () => t('warehouse.columns.region'),
        cell: ({ row }) => <span>{row.original.region || '—'}</span>,
      },
      {
        accessorKey: 'enableWms',
        header: () => t('warehouse.columns.enableWms'),
        cell: ({ row }) => <span>{yesNo(row.original.enableWms)}</span>,
      },
      {
        accessorKey: 'syncInventory',
        header: () => t('warehouse.columns.syncInventory'),
        cell: ({ row }) => (
          <span className='whitespace-nowrap'>
            {yesNo(row.original.syncInventory)}
          </span>
        ),
      },
      {
        accessorKey: 'externalPartner',
        header: () => t('warehouse.columns.externalPartner'),
        cell: ({ row }) => (
          <span className='whitespace-nowrap'>
            {yesNo(row.original.externalPartner)}
          </span>
        ),
      },
      {
        accessorKey: 'thirdParty',
        header: () => t('warehouse.columns.thirdParty'),
        cell: ({ row }) => (
          <span className='whitespace-nowrap'>
            {yesNo(row.original.thirdParty)}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: () => t('warehouse.columns.createdAt'),
        cell: ({ row }) => (
          <span className='whitespace-nowrap'>
            {formatDateTime(row.original.createdAt) || '—'}
          </span>
        ),
      },
    ],
    // statusLabel / yesNo / enabledLabel close over `t` only; location.search keeps the list's query on links.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, location.search],
  );

  if (canView.isPending) {
    return (
      <PageContainer>
        <WarehouseBreadcrumb current='list' />
        <p role='status' className='text-sm text-muted-foreground'>
          {t('warehouse.loading')}
        </p>
        <Outlet />
      </PageContainer>
    );
  }

  if (!canView.can) {
    return (
      <PageContainer>
        <WarehouseBreadcrumb current='list' />
        <p role='alert' className='text-sm text-destructive'>
          {t('warehouse.noAccess')}
        </p>
        <Outlet />
      </PageContainer>
    );
  }

  const filterGroups: readonly {
    readonly name: string;
    readonly label: string;
    readonly value: string;
    readonly options: readonly {
      readonly value: string;
      readonly label: string;
    }[];
  }[] = [
    {
      name: 'status',
      label: t('warehouse.filters.status'),
      value: status,
      options: [
        { value: '', label: t('warehouse.filter.all') },
        { value: 'draft', label: t('warehouse.status.draft') },
        { value: 'official', label: t('warehouse.status.official') },
      ],
    },
    {
      name: 'enabled',
      label: t('warehouse.filters.enabled'),
      value: enabled,
      options: [
        { value: '', label: t('warehouse.filter.all') },
        { value: 'true', label: t('warehouse.enabledValue.true') },
        { value: 'false', label: t('warehouse.enabledValue.false') },
      ],
    },
    {
      name: 'enableWms',
      label: t('warehouse.filters.enableWms'),
      value: enableWms,
      options: [
        { value: '', label: t('warehouse.filter.all') },
        { value: 'true', label: t('warehouse.yes') },
        { value: 'false', label: t('warehouse.no') },
      ],
    },
    {
      name: 'syncInventory',
      label: t('warehouse.filters.syncInventory'),
      value: syncInventory,
      options: [
        { value: '', label: t('warehouse.filter.all') },
        { value: 'true', label: t('warehouse.yes') },
        { value: 'false', label: t('warehouse.no') },
      ],
    },
    {
      name: 'thirdParty',
      label: t('warehouse.filters.thirdParty'),
      value: thirdParty,
      options: [
        { value: '', label: t('warehouse.filter.all') },
        { value: 'true', label: t('warehouse.yes') },
        { value: 'false', label: t('warehouse.no') },
      ],
    },
  ];

  const showFilterGroups = !isMobile || filtersOpen;

  return (
    <PageContainer>
      <WarehouseBreadcrumb current='list' />
      <PageHeader
        title={t('warehouse.title')}
        actions={
          <>
            {canCreate.can && (
              <Button
                nativeButton={false}
                render={
                  <Link
                    to={{
                      pathname: '/portals/inventory/warehouses/new',
                      search: location.search,
                    }}
                  />
                }
              >
                <PlusIcon data-icon='inline-start' />
                {t('warehouse.new')}
              </Button>
            )}
            <Button
              variant='outline'
              onClick={() =>
                toaster.show({
                  title: t('warehouse.comingSoon'),
                  type: 'info',
                })
              }
            >
              {t('warehouse.actions')}
              <ChevronDownIcon data-icon='inline-end' />
            </Button>
          </>
        }
      />
      <div className='flex flex-col gap-4 lg:flex-row lg:items-start'>
        <aside
          aria-label={t('warehouse.quickFilters')}
          className='rounded-lg border bg-card p-3 lg:sticky lg:top-4 lg:w-56 lg:shrink-0'
        >
          <div className='flex items-center justify-between gap-2'>
            <h2 className='flex items-center gap-1.5 text-sm font-semibold'>
              <SlidersHorizontalIcon aria-hidden='true' className='size-4' />
              {t('warehouse.quickFilters')}
            </h2>
            {hasFilters && (
              <Button variant='ghost' size='xs' onClick={clearFilters}>
                {t('warehouse.clearFilters')}
              </Button>
            )}
          </div>
          <Button
            variant='outline'
            size='sm'
            className='mt-2 w-full justify-between lg:hidden'
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <span>
              {t('warehouse.quickFilters')}
              {activeFilterCount > 0 ? ` · ${activeFilterCount}` : ''}
            </span>
            <ChevronDownIcon
              className={cn(
                'size-4 transition-transform',
                filtersOpen && 'rotate-180',
              )}
            />
          </Button>
          <div
            className={cn(
              'mt-3 space-y-3',
              showFilterGroups ? 'block' : 'hidden',
            )}
          >
            {filterGroups.map((group, index) => (
              <fieldset
                key={group.name}
                className={cn('space-y-1.5', index > 0 && 'border-t pt-3')}
              >
                <legend className='text-sm font-medium'>{group.label}</legend>
                <RadioGroup
                  aria-label={group.label}
                  value={group.value}
                  onValueChange={(next) =>
                    updateFilter(
                      group.name,
                      typeof next === 'string' ? next : '',
                    )
                  }
                  className='gap-1.5'
                >
                  {group.options.map((option) => {
                    const id =
                      'warehouse-filter-' +
                      group.name +
                      '-' +
                      (option.value || 'all');
                    return (
                      <Field key={option.value} orientation='horizontal'>
                        <RadioGroupItem value={option.value} id={id} />
                        <FieldLabel htmlFor={id} className='font-normal'>
                          {option.label}
                        </FieldLabel>
                      </Field>
                    );
                  })}
                </RadioGroup>
              </fieldset>
            ))}
          </div>
        </aside>
        <section className='min-w-0 flex-1 space-y-2'>
          <DataTable
            columns={columns}
            data={rows}
            getRowId={(row) => row.id}
            manualPagination
            rowCount={
              current && !listQuery.error ? current.meta.total : undefined
            }
            paginationState={tableState.paginationState}
            onPaginationChange={tableState.onPaginationChange}
            pageSizeOptions={PAGE_SIZES}
            listState={listState}
            loading={listQuery.isFetching}
            loadingIdentity={listQuery.dataUpdatedAt}
            onRetry={() => void listQuery.refetch()}
            filtered={hasFilters}
            onClearFilters={clearFilters}
            searchBox={{
              value: searchBox.search,
              onSearch: (value) =>
                searchBox.updateParams((next) => {
                  if (value) next.set('q', value);
                  else next.delete('q');
                }),
              label: t('warehouse.search'),
              placeholder: t('warehouse.searchPlaceholder'),
            }}
            summary={
              current
                ? t('warehouse.total', { total: current.meta.total })
                : undefined
            }
            emptyMessage={t('warehouse.empty')}
            onRowClick={(row) => {
              void navigate({
                pathname: `/portals/inventory/warehouses/${row.original.id}`,
                search: location.search,
              });
            }}
            actionsColumnId={null}
            selectionColumnId='select'
            renderCard={(row) => {
              const warehouse = row.original;
              return (
                <div className='grid gap-2 rounded-lg border p-4'>
                  <div className='flex items-start justify-between gap-2'>
                    <div className='flex min-w-0 items-start gap-2'>
                      <Checkbox
                        checked={row.getIsSelected()}
                        onCheckedChange={(checked) =>
                          row.toggleSelected(checked === true)
                        }
                        aria-label={t('warehouse.columns.selectRow', {
                          name: warehouse.name || warehouse.code,
                        })}
                      />
                      <div className='grid min-w-0 gap-1'>
                        <RecordLink
                          to={{
                            pathname: `/portals/inventory/warehouses/${warehouse.id}`,
                            search: location.search,
                          }}
                          className='break-words'
                        >
                          {warehouse.name}
                        </RecordLink>
                        <span className='text-sm text-muted-foreground'>
                          {warehouse.code}
                        </span>
                      </div>
                    </div>
                    <StatusBadge
                      size='sm'
                      tone={
                        warehouse.status === 'official' ? 'success' : 'info'
                      }
                    >
                      {statusLabel(warehouse.status)}
                    </StatusBadge>
                  </div>
                  <dl className='grid grid-cols-2 gap-x-3 gap-y-1 text-sm'>
                    <div>
                      <dt className='text-muted-foreground'>
                        {t('warehouse.columns.type')}
                      </dt>
                      <dd>{warehouse.type || '—'}</dd>
                    </div>
                    <div>
                      <dt className='text-muted-foreground'>
                        {t('warehouse.columns.region')}
                      </dt>
                      <dd>{warehouse.region || '—'}</dd>
                    </div>
                    <div>
                      <dt className='text-muted-foreground'>
                        {t('warehouse.columns.enabled')}
                      </dt>
                      <dd>{enabledLabel(warehouse.enabled)}</dd>
                    </div>
                    <div>
                      <dt className='text-muted-foreground'>
                        {t('warehouse.columns.createdAt')}
                      </dt>
                      <dd>{formatDateTime(warehouse.createdAt) || '—'}</dd>
                    </div>
                  </dl>
                </div>
              );
            }}
          />
        </section>
      </div>
      <Outlet />
    </PageContainer>
  );
}
