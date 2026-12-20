import { ApiClientError, useSubmission } from '@nocobase/app-client';
import { useAuthentication } from '@nocobase/app-plugin-authentication/client';
import { useCan } from '@nocobase/app-plugin-authorization/client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { useTranslation } from '@nocobase/i18n/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactElement } from 'react';
import { useParams } from 'react-router';
import { PageContainer } from '#components/page-container';
import { PageHeader } from '#components/page-header';
import { PendingButton } from '#components/pending-button';
import { Button } from '#components/ui/button';
import { Input } from '#components/ui/input';
import { Label } from '#components/ui/label';
import {
  batchResource,
  warehouseResource,
  type Batch,
  type Page,
  type WarehouseOption,
} from './model.js';
import { UnsavedChangesQuestion } from './unsaved.js';

const pageSize = 20;

const snapshotFields = [
  'productionNo',
  'purchaseNo',
  'lineNo',
  'supplierShortName',
  'sku',
  'quantity',
] as const;

const maintenanceFields = [
  'fnsku',
  'fbaId',
  'sellerSku',
  'cartonSpec',
  'unitsPerCarton',
  'grossWeightKg',
] as const;
type MaintenanceKey = (typeof maintenanceFields)[number];

type Draft = Record<MaintenanceKey, string> & { warehouseId: string };

function draftOf(batch: Batch): Draft {
  return {
    fnsku: batch.fnsku ?? '',
    fbaId: batch.fbaId ?? '',
    sellerSku: batch.sellerSku ?? '',
    cartonSpec: batch.cartonSpec ?? '',
    unitsPerCarton: batch.unitsPerCarton ?? '',
    grossWeightKg: batch.grossWeightKg ?? '',
    warehouseId: batch.warehouseId ?? '',
  };
}

function violationsOf(cause: unknown): Record<string, string> {
  const payload = (cause as { payload?: unknown }).payload as
    { error?: { fieldViolations?: Array<{ field: string }> } } | undefined;
  const fields: Record<string, string> = {};
  for (const item of payload?.error?.fieldViolations ?? []) {
    fields[item.field.split('.')[0] ?? item.field] = 'invalid';
  }
  return fields;
}

export default function BatchDetail(): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const { session } = useAuthentication();
  const { id } = useParams();
  const queryClient = useQueryClient();
  const canView = useCan({ resource: batchResource, action: 'view' }).can;
  const canEdit = useCan({ resource: batchResource, action: 'edit' }).can;
  const canViewWarehouses = useCan({
    resource: warehouseResource,
    action: 'view',
  }).can;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [warehouseSearch, setWarehouseSearch] = useState('');
  const [warehouseCursors, setWarehouseCursors] = useState<
    Array<string | undefined>
  >([undefined]);
  const warehouseCursor = warehouseCursors[warehouseCursors.length - 1];
  const submission = useSubmission({
    scope: `${session?.user.id}:inventory:batch:${id ?? 'none'}`,
  });
  const batch = useQuery({
    queryKey: ['inventoryBatch', session?.user.id, id],
    enabled: Boolean(id && canView),
    // One quick retry for a blip; after that the page offers Retry itself.
    retry: 1,
    queryFn: ({ signal }) =>
      api.request<{ data: Batch }>({ path: `batches/${id}`, signal }),
  });
  const record = batch.data?.data;
  const warehouses = useQuery({
    queryKey: [
      'inventoryWarehouseOptions',
      session?.user.id,
      warehouseSearch,
      warehouseCursor,
    ],
    enabled: Boolean(editing && canViewWarehouses),
    queryFn: ({ signal }) =>
      api.request<Page<WarehouseOption>>({
        path: 'warehouses/options',
        query: {
          search: warehouseSearch || undefined,
          cursor: warehouseCursor,
          pageSize,
        },
        signal,
      }),
  });
  const form = draft ?? (record ? draftOf(record) : undefined);

  function startEditing() {
    if (!record) return;
    setDraft(draftOf(record));
    setFieldErrors({});
    setError('');
    setWarehouseCursors([undefined]);
    setWarehouseSearch('');
    setEditing(true);
  }

  function cancelEditing() {
    setDraft(undefined);
    setFieldErrors({});
    setError('');
    setEditing(false);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || !id || !record) return;
    setError('');
    setFieldErrors({});
    // Send only what changed: an untouched warehouse reference keeps the value
    // the batch already holds, even when it is disabled or hidden from this person.
    const before = draftOf(record);
    const values: Record<string, string | null> = {};
    for (const field of maintenanceFields) {
      const next = form[field].trim() === '' ? null : form[field].trim();
      const previous = before[field].trim() === '' ? null : before[field];
      if (next !== previous) values[field] = next;
    }
    const nextWarehouse = form.warehouseId || null;
    const previousWarehouse = before.warehouseId || null;
    if (nextWarehouse !== previousWarehouse) values.warehouseId = nextWarehouse;
    if (Object.keys(values).length === 0) {
      setDraft(undefined);
      setEditing(false);
      return;
    }
    try {
      await submission.run(
        { version: record.version, ...values },
        (key, signal, snapshot) =>
          api.request({
            path: `batches/${id}`,
            method: 'PATCH',
            json: snapshot,
            headers: { 'Idempotency-Key': key },
            signal,
          }),
      );
      setDraft(undefined);
      setEditing(false);
      await queryClient.invalidateQueries({ queryKey: ['inventoryBatches'] });
      await batch.refetch();
    } catch (cause) {
      if (
        cause instanceof ApiClientError &&
        cause.reason === 'INVENTORY_BATCH_VERSION_CONFLICT'
      ) {
        setError(t('inventory.batches.versionConflict'));
        return;
      }
      if (cause instanceof ApiClientError && cause.status === 400) {
        setFieldErrors(violationsOf(cause));
        setError(t('inventory.batches.fieldInvalid'));
        return;
      }
      if (
        cause instanceof ApiClientError &&
        cause.reason === 'INVENTORY_WAREHOUSE_UNAVAILABLE'
      ) {
        setFieldErrors({ warehouseId: 'invalid' });
        setError(t('inventory.batches.warehouseUnavailable'));
        return;
      }
      setError(t('inventory.batches.saveError'));
    }
  }

  const readOnly = !editing;
  const dirty = Boolean(
    editing &&
    draft &&
    record &&
    (Object.keys(draftOf(record)) as Array<keyof Draft>).some(
      (field) => draft[field] !== draftOf(record)[field],
    ),
  );
  return (
    <PageContainer>
      <UnsavedChangesQuestion dirty={dirty} />
      <PageHeader
        title={record?.batchNo ?? t('inventory.batches.detailTitle')}
        description={t('inventory.batches.detailDescription')}
        actions={
          canEdit &&
          record &&
          !editing && (
            <Button onClick={startEditing}>
              {t('inventory.batches.edit')}
            </Button>
          )
        }
      />
      {!canView && <p>{t('inventory.batches.noAccess')}</p>}
      {canView && batch.isPending && (
        <p role='status'>{t('inventory.batches.loading')}</p>
      )}
      {canView && batch.isError && (
        <div
          role='alert'
          className='flex flex-wrap items-center gap-3 text-destructive'
        >
          <p>{t('inventory.batches.loadError')}</p>
          <Button
            type='button'
            variant='outline'
            onClick={() => void batch.refetch()}
          >
            {t('inventory.batches.retry')}
          </Button>
        </div>
      )}
      {canView && record && (
        <>
          <section className='space-y-2 rounded-md border p-4'>
            <h2 className='text-lg font-semibold'>
              {t('inventory.batches.snapshot')}
            </h2>
            <dl className='grid gap-2 text-sm sm:grid-cols-3'>
              <div>
                <dt className='text-muted-foreground'>
                  {t('inventory.batches.column.batchNo')}
                </dt>
                <dd>{record.batchNo}</dd>
              </div>
              {snapshotFields.map((field) => (
                <div key={field}>
                  <dt className='text-muted-foreground'>
                    {t('inventory.batches.lot.' + field)}
                  </dt>
                  <dd>{record[field]}</dd>
                </div>
              ))}
            </dl>
            <p className='text-sm text-muted-foreground'>
              {t('inventory.batches.snapshotHint')}
            </p>
          </section>

          <form
            className='grid max-w-2xl gap-4'
            onSubmit={(event) => {
              event.preventDefault();
              void save(event);
            }}
          >
            <h2 className='text-lg font-semibold'>
              {t('inventory.batches.maintenance')}
            </h2>
            {error && (
              <p role='alert' className='text-sm text-destructive'>
                {error}
              </p>
            )}
            {form &&
              maintenanceFields.map((field) => (
                <Label className='grid gap-1.5' key={field}>
                  {t('inventory.batches.maintenanceField.' + field)}
                  <Input
                    value={form[field]}
                    disabled={readOnly}
                    maxLength={
                      field === 'unitsPerCarton'
                        ? 9
                        : field === 'grossWeightKg'
                          ? 16
                          : 128
                    }
                    inputMode={
                      field === 'unitsPerCarton' || field === 'grossWeightKg'
                        ? 'decimal'
                        : undefined
                    }
                    aria-invalid={Boolean(fieldErrors[field])}
                    onChange={(event) =>
                      setDraft({ ...form, [field]: event.target.value })
                    }
                  />
                  {field === 'grossWeightKg' && (
                    <span className='text-sm text-muted-foreground'>
                      {t('inventory.batches.unitKg')}
                    </span>
                  )}
                  {fieldErrors[field] && (
                    <span role='alert' className='text-sm text-destructive'>
                      {t('inventory.batches.fieldInvalidOne')}
                    </span>
                  )}
                </Label>
              ))}
            {form && (
              <div className='grid gap-1.5'>
                <Label htmlFor='batch-warehouse'>
                  {t('inventory.batches.maintenanceField.warehouseId')}
                </Label>
                {readOnly ? (
                  <p className='text-sm'>
                    {record.warehouse
                      ? `${record.warehouse.code} · ${record.warehouse.name}${
                          record.warehouse.enabled === false
                            ? ' · ' + t('inventory.batches.warehouseDisabled')
                            : ''
                        }`
                      : record.warehouseId
                        ? t('inventory.batches.warehouseUnavailableShort')
                        : t('inventory.batches.none')}
                  </p>
                ) : canViewWarehouses ? (
                  <>
                    <div className='flex gap-2'>
                      <Input
                        aria-label={t('inventory.batches.searchWarehouses')}
                        placeholder={t('inventory.batches.searchWarehouses')}
                        value={warehouseSearch}
                        onChange={(event) => {
                          setWarehouseSearch(event.target.value);
                          setWarehouseCursors([undefined]);
                        }}
                      />
                      <Button
                        type='button'
                        variant='outline'
                        disabled={warehouseCursors.length === 1}
                        onClick={() =>
                          setWarehouseCursors(warehouseCursors.slice(0, -1))
                        }
                      >
                        {t('inventory.batches.previous')}
                      </Button>
                      <Button
                        type='button'
                        variant='outline'
                        disabled={!warehouses.data?.meta.nextCursor}
                        onClick={() =>
                          setWarehouseCursors([
                            ...warehouseCursors,
                            warehouses.data?.meta.nextCursor ?? undefined,
                          ])
                        }
                      >
                        {t('inventory.batches.next')}
                      </Button>
                    </div>
                    <select
                      id='batch-warehouse'
                      className='h-9 rounded-md border border-input bg-background px-3 text-sm'
                      value={form.warehouseId}
                      aria-invalid={Boolean(fieldErrors.warehouseId)}
                      onChange={(event) =>
                        setDraft({ ...form, warehouseId: event.target.value })
                      }
                    >
                      <option value=''>{t('inventory.batches.none')}</option>
                      {form.warehouseId &&
                        !warehouses.data?.data.some(
                          (item) => item.id === form.warehouseId,
                        ) && (
                          <option value={form.warehouseId}>
                            {record.warehouse
                              ? `${record.warehouse.code} · ${record.warehouse.name}`
                              : record.warehouseId}
                          </option>
                        )}
                      {(warehouses.data?.data ?? []).map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.code} · {option.name}
                        </option>
                      ))}
                    </select>
                    {warehouses.isError && (
                      <span role='alert' className='text-sm text-destructive'>
                        {t('inventory.batches.loadWarehousesError')}
                      </span>
                    )}
                    {fieldErrors.warehouseId && (
                      <span role='alert' className='text-sm text-destructive'>
                        {t('inventory.batches.warehouseUnavailable')}
                      </span>
                    )}
                  </>
                ) : (
                  <p className='text-sm text-muted-foreground'>
                    {t('inventory.batches.noWarehouseAccess')}
                  </p>
                )}
              </div>
            )}
            {editing && form && (
              <div className='flex gap-2'>
                <PendingButton type='submit' busy={submission.submitting}>
                  {t('inventory.batches.save')}
                </PendingButton>
                <Button type='button' variant='outline' onClick={cancelEditing}>
                  {t('inventory.batches.cancel')}
                </Button>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => {
                    setDraft(undefined);
                    setFieldErrors({});
                    setError('');
                    void batch.refetch();
                  }}
                >
                  {t('inventory.batches.reload')}
                </Button>
              </div>
            )}
          </form>
        </>
      )}
    </PageContainer>
  );
}
