import type { ListState } from '@nocobase/app-client';
import { useToaster } from '@nocobase/app-client';
import {
  useAuthorizationRevision,
  useCan,
} from '@nocobase/app-plugin-authorization/client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { useTranslation } from '@nocobase/i18n/client';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef, PaginationState } from '@tanstack/react-table';
import { PlusIcon, SlidersHorizontalIcon } from 'lucide-react';
import {
  useCallback,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { DataTable } from '#components/data-table/data-table';
import { DataTableSearch } from '#components/data-table/search';
import { PageContainer } from '#components/page-container';
import { PageHeader } from '#components/page-header';
import { StatusBadge } from '#components/status-badge';
import { Button } from '#components/ui/button';
import { Checkbox } from '#components/ui/checkbox';
import {
  emptyFilters,
  pageSize as defaultPageSize,
  warehouseResource,
  type BooleanFilter,
  type Warehouse,
  type WarehouseFilters,
  type WarehouseStatus,
  type WarehouseStatusFilter,
} from './model.js';

type ListResult = {
  data: Warehouse[];
  meta: { total: number; page: number; pageSize: number };
};

export default function WarehouseManagementPage(): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const revision = useAuthorizationRevision();
  const toaster = useToaster();
  const { can, isPending } = useCan({
    resource: warehouseResource,
    action: 'view',
  });
  const [filters, setFilters] = useState<WarehouseFilters>(emptyFilters);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: defaultPageSize,
  });

  const query = useQuery({
    // Cache rows per viewer revision, so a revoked grant cannot keep showing the previous page's data.
    queryKey: [
      'inventoryWarehouses',
      revision,
      filters,
      pagination.pageIndex,
      pagination.pageSize,
    ],
    enabled: can,
    queryFn: ({ signal }) =>
      api.request<ListResult>({
        path: 'warehouses',
        query: {
          q: filters.q || undefined,
          status: filters.status || undefined,
          enabled: filters.enabled || undefined,
          wmsEnabled: filters.wmsEnabled || undefined,
          syncToYicang: filters.syncToYicang || undefined,
          yicangThirdParty: filters.yicangThirdParty || undefined,
          page: pagination.pageIndex + 1,
          pageSize: pagination.pageSize,
        },
        signal,
      }),
  });

  const rows = can ? (query.data?.data ?? []) : [];
  const total = query.data?.meta.total ?? 0;
  const filtered = Object.values(filters).some(Boolean);

  const change = <K extends keyof WarehouseFilters>(
    key: K,
    value: WarehouseFilters[K],
  ) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  };

  const listState: ListState = !can
    ? 'forbidden'
    : query.isPending
      ? 'loading'
      : query.isError
        ? 'failed'
        : rows.length === 0
          ? filtered
            ? 'no-results'
            : 'empty'
          : 'ready';

  const yesNo = useCallback(
    (value: boolean) =>
      value ? t('inventory.warehouses.yes') : t('inventory.warehouses.no'),
    [t],
  );
  const text = (value: string) => value || '—';
  const formatCreatedAt = useCallback(
    (value: string | null) => {
      if (!value) return t('inventory.warehouses.notCreated');
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return '—';
      const pad = (part: number) => String(part).padStart(2, '0');
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
    },
    [t],
  );

  const columns = useMemo<ColumnDef<Warehouse>[]>(
    () => [
      {
        id: 'select',
        header: ({ table }) => (
          <Checkbox
            aria-label={t('inventory.warehouses.selectAll')}
            checked={table.getIsAllPageRowsSelected()}
            indeterminate={
              !table.getIsAllPageRowsSelected() &&
              table.getIsSomePageRowsSelected()
            }
            onCheckedChange={(checked) =>
              table.toggleAllPageRowsSelected(checked === true)
            }
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            aria-label={t('inventory.warehouses.selectRow')}
            checked={row.getIsSelected()}
            onCheckedChange={(checked) => row.toggleSelected(checked === true)}
          />
        ),
      },
      {
        id: 'code',
        header: t('inventory.warehouses.code'),
        cell: ({ row }) => row.original.code,
      },
      {
        id: 'name',
        header: t('inventory.warehouses.name'),
        cell: ({ row }) => row.original.name,
      },
      {
        id: 'yicangCode',
        header: t('inventory.warehouses.yicangCode'),
        cell: ({ row }) => text(row.original.yicangCode),
      },
      {
        id: 'status',
        header: t('inventory.warehouses.enabled'),
        cell: ({ row }) => (
          <StatusCell
            status={row.original.status}
            enabled={row.original.enabled}
          />
        ),
      },
      {
        id: 'company',
        header: t('inventory.warehouses.company'),
        cell: ({ row }) => text(row.original.company),
      },
      {
        id: 'factory',
        header: t('inventory.warehouses.factory'),
        cell: ({ row }) => text(row.original.factory),
      },
      {
        id: 'type',
        header: t('inventory.warehouses.type'),
        cell: ({ row }) => text(row.original.type),
      },
      {
        id: 'area',
        header: t('inventory.warehouses.area'),
        cell: ({ row }) => text(row.original.area),
      },
      {
        id: 'wmsEnabled',
        header: t('inventory.warehouses.wmsEnabled'),
        cell: ({ row }) => yesNo(row.original.wmsEnabled),
      },
      {
        id: 'syncToYicang',
        header: t('inventory.warehouses.syncToYicang'),
        cell: ({ row }) => yesNo(row.original.syncToYicang),
      },
      {
        id: 'yicangExternalPartner',
        header: t('inventory.warehouses.yicangExternalPartner'),
        cell: ({ row }) => yesNo(row.original.yicangExternalPartner),
      },
      {
        id: 'yicangThirdParty',
        header: t('inventory.warehouses.yicangThirdParty'),
        cell: ({ row }) => yesNo(row.original.yicangThirdParty),
      },
      {
        id: 'createdAt',
        header: t('inventory.warehouses.createdAt'),
        cell: ({ row }) => formatCreatedAt(row.original.createdAt),
      },
    ],
    [formatCreatedAt, t, yesNo],
  );

  const comingSoon = () =>
    toaster.show({
      type: 'info',
      title: t('inventory.warehouses.comingSoon'),
    });

  return (
    <PageContainer>
      <nav
        aria-label={t('inventory.warehouses.breadcrumb')}
        className='flex flex-wrap items-center gap-1 text-sm text-muted-foreground'
      >
        <span>{t('inventory.warehouses.home')}</span>
        <span aria-hidden='true'>/</span>
        <span>{t('inventory.warehouses.basicSettings')}</span>
        <span aria-hidden='true'>/</span>
        <span className='text-foreground'>
          {t('inventory.warehouses.title')}
        </span>
      </nav>
      <PageHeader
        title={t('inventory.warehouses.title')}
        actions={
          can ? (
            <>
              <Button variant='outline' onClick={comingSoon}>
                {t('inventory.warehouses.actions')}
              </Button>
              <Button onClick={comingSoon}>
                <PlusIcon data-icon='inline-start' />
                {t('inventory.warehouses.create')}
              </Button>
            </>
          ) : undefined
        }
      />
      {!can && !isPending ? (
        <p role='alert'>{t('inventory.warehouses.noAccess')}</p>
      ) : null}
      {can || isPending ? (
        <div className='flex flex-col items-stretch gap-4 sm:flex-row sm:items-start'>
          <aside
            aria-label={t('inventory.warehouses.filters')}
            className='w-full shrink-0 space-y-4 border-b pb-3 sm:w-48 sm:border-r sm:border-b-0 sm:pr-4 sm:pb-0'
          >
            <FilterGroup
              legend={t('inventory.warehouses.status')}
              value={filters.status}
              options={[
                ['', t('inventory.warehouses.all')],
                ['draft', t('inventory.warehouses.draft')],
                ['official', t('inventory.warehouses.official')],
              ]}
              onChange={(value) =>
                change('status', value as WarehouseStatusFilter)
              }
            />
            <FilterGroup
              legend={t('inventory.warehouses.enabled')}
              value={filters.enabled}
              options={booleanOptions(t)}
              onChange={(value) => change('enabled', value as BooleanFilter)}
            />
            <FilterGroup
              legend={t('inventory.warehouses.wmsEnabled')}
              value={filters.wmsEnabled}
              options={booleanOptions(t)}
              onChange={(value) => change('wmsEnabled', value as BooleanFilter)}
            />
            <FilterGroup
              legend={t('inventory.warehouses.syncToYicang')}
              value={filters.syncToYicang}
              options={booleanOptions(t)}
              onChange={(value) =>
                change('syncToYicang', value as BooleanFilter)
              }
            />
            <FilterGroup
              legend={t('inventory.warehouses.yicangThirdParty')}
              value={filters.yicangThirdParty}
              options={booleanOptions(t)}
              onChange={(value) =>
                change('yicangThirdParty', value as BooleanFilter)
              }
            />
          </aside>
          <div className='min-w-0 flex-1'>
            <DataTable
              columns={columns}
              data={rows}
              getRowId={(row) => row.id}
              listState={listState}
              loading={query.isFetching}
              onRetry={() => void query.refetch()}
              onClearFilters={() => {
                setFilters(emptyFilters);
                setPagination((current) => ({ ...current, pageIndex: 0 }));
              }}
              filtered={filtered}
              search={
                <DataTableSearch
                  label={t('inventory.warehouses.search')}
                  placeholder={t('inventory.warehouses.search')}
                  value={filters.q}
                  onSearch={(value) => change('q', value)}
                />
              }
              manualPagination
              rowCount={total}
              paginationState={pagination}
              onPaginationChange={setPagination}
              emptyMessage={t('inventory.warehouses.empty')}
              summary={t('inventory.warehouses.total', { count: total })}
            />
          </div>
        </div>
      ) : null}
    </PageContainer>
  );
}

function StatusCell({
  status,
  enabled,
}: {
  readonly status: WarehouseStatus;
  readonly enabled: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className='flex flex-col items-start gap-0.5'>
      <StatusBadge tone={status === 'official' ? 'success' : 'info'} size='sm'>
        {t('inventory.warehouses.' + status)}
      </StatusBadge>
      <span className='text-xs text-muted-foreground'>
        {t(
          enabled
            ? 'inventory.warehouses.enabledOn'
            : 'inventory.warehouses.enabledOff',
        )}
      </span>
    </div>
  );
}

function booleanOptions(t: (key: string) => string) {
  return [
    ['', t('inventory.warehouses.all')],
    ['true', t('inventory.warehouses.yes')],
    ['false', t('inventory.warehouses.no')],
  ] as const;
}

function FilterGroup({
  legend,
  value,
  options,
  onChange,
}: {
  readonly legend: ReactNode;
  readonly value: string;
  readonly options: ReadonlyArray<readonly [string, ReactNode]>;
  readonly onChange: (value: string) => void;
}): ReactElement {
  return (
    <fieldset className='space-y-1'>
      <legend className='mb-1 flex items-center gap-1 text-xs font-medium text-muted-foreground'>
        <SlidersHorizontalIcon aria-hidden='true' className='size-3.5' />
        {legend}
      </legend>
      {options.map(([option, label]) => (
        <Button
          key={option}
          variant={value === option ? 'secondary' : 'ghost'}
          size='sm'
          aria-pressed={value === option}
          className='w-full justify-start'
          onClick={() => onChange(option)}
        >
          {label}
        </Button>
      ))}
    </fieldset>
  );
}
