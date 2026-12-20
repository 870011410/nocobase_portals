import { ApiClientError, useSubmission } from '@nocobase/app-client';
import { useAuthentication } from '@nocobase/app-plugin-authentication/client';
import { useCan } from '@nocobase/app-plugin-authorization/client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { useTranslation } from '@nocobase/i18n/client';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactElement } from 'react';
import { Link, useNavigate } from 'react-router';
import { PageContainer } from '#components/page-container';
import { PageHeader } from '#components/page-header';
import { PendingButton } from '#components/pending-button';
import { Button } from '#components/ui/button';
import { Input } from '#components/ui/input';
import { Label } from '#components/ui/label';
import {
  batchResource,
  productionLotResource,
  type Batch,
  type Page,
  type ProductionLot,
} from './model.js';
import { UnsavedChangesQuestion } from './unsaved.js';
import {
  isPositiveDecimal,
  quantityPattern,
} from '@nocobase/app-portal-inventory/shared/batch-rules';

const pageSize = 20;

type LotForm = {
  productionNo: string;
  purchaseNo: string;
  lineNo: string;
  supplierShortName: string;
  sku: string;
  quantity: string;
};

const emptyLot: LotForm = {
  productionNo: '',
  purchaseNo: '',
  lineNo: '',
  supplierShortName: '',
  sku: '',
  quantity: '',
};

/** The batch a duplicate refusal names, when the server could show it to this person. */
function namedBatch(
  cause: ApiClientError,
): { id?: string; batchNo?: string } | undefined {
  const payload = cause.payload as
    | {
        error?: {
          metadata?: { batch?: { id?: unknown; batchNo?: unknown } };
        };
      }
    | undefined;
  const batch = payload?.error?.metadata?.batch;
  return typeof batch?.id === 'string' && typeof batch.batchNo === 'string'
    ? { id: batch.id, batchNo: batch.batchNo }
    : undefined;
}

const lotFields: ReadonlyArray<keyof LotForm> = [
  'productionNo',
  'purchaseNo',
  'lineNo',
  'supplierShortName',
  'sku',
  'quantity',
];

export default function NewBatchPage(): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const { session } = useAuthentication();
  const navigate = useNavigate();
  const canBuild = useCan({ resource: batchResource, action: 'create' }).can;
  const canViewLots = useCan({
    resource: productionLotResource,
    action: 'view',
  }).can;
  const canCreateLot = useCan({
    resource: productionLotResource,
    action: 'create',
  }).can;
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [cursors, setCursors] = useState<Array<string | undefined>>([
    undefined,
  ]);
  const cursor = cursors[cursors.length - 1];
  const [selected, setSelected] = useState<ProductionLot>();
  const [autoSelect, setAutoSelect] = useState<string>();
  const [manualOpen, setManualOpen] = useState(false);
  const [manual, setManual] = useState<LotForm>(emptyLot);
  const [manualErrors, setManualErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [duplicate, setDuplicate] = useState<{
    batchNo?: string;
    id?: string;
  }>();

  const candidates = useQuery({
    queryKey: [
      'inventoryProductionLots',
      session?.user.id,
      appliedSearch,
      cursor,
    ],
    enabled: canBuild && canViewLots,
    queryFn: ({ signal }) =>
      api.request<Page<ProductionLot>>({
        path: 'productionLots',
        query: {
          search: appliedSearch || undefined,
          cursor,
          pageSize,
        },
        signal,
      }),
  });
  const submission = useSubmission({
    scope: `${session?.user.id}:inventory:batch:new`,
  });
  const manualSubmission = useSubmission({
    scope: `${session?.user.id}:inventory:productionLots:new`,
  });

  // A record saved from this page is selected as soon as the reloaded page shows it.
  const current =
    selected ??
    (autoSelect
      ? candidates.data?.data.find((lot) => lot.id === autoSelect)
      : undefined);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedSearch(search);
    setCursors([undefined]);
    setSelected(undefined);
    setDuplicate(undefined);
    setError('');
  }

  function changePage(next: string | undefined) {
    if (!next) return;
    setCursors([...cursors, next]);
    setSelected(undefined);
    setDuplicate(undefined);
  }

  async function build() {
    if (!current) return;
    setError('');
    setNotice('');
    setDuplicate(undefined);
    try {
      const result = await submission.run(
        { productionLotId: current.id },
        (key, signal, snapshot) =>
          api.request<{
            data: {
              created: true;
              batch?: { id: string; batchNo: string };
            };
          }>({
            path: 'batches',
            method: 'POST',
            json: snapshot,
            headers: { 'Idempotency-Key': key },
            signal,
          }),
      );
      if (!result) return;
      const batch = result.data.batch;
      if (batch) {
        void navigate(`/portals/inventory/batches/${batch.id}`);
        return;
      }
      setNotice(t('inventory.batches.buildSavedNoView'));
    } catch (cause) {
      if (
        cause instanceof ApiClientError &&
        cause.reason === 'INVENTORY_BATCH_EXISTS'
      ) {
        setError(t('inventory.batches.duplicate'));
        // The refusal names the existing batch when this person may open it;
        // an older answer without it is looked up once more.
        const named = namedBatch(cause);
        if (named) {
          setDuplicate(named);
          return;
        }
        try {
          const existing = await api.request<Page<Batch>>({
            path: 'batches',
            query: { productionLotId: current.id },
          });
          const batch = existing.data[0];
          if (batch) setDuplicate({ batchNo: batch.batchNo, id: batch.id });
        } catch {
          setDuplicate({});
        }
        return;
      }
      if (
        cause instanceof ApiClientError &&
        cause.reason === 'INVENTORY_PRODUCTION_LOT_OUT_OF_SCOPE'
      ) {
        setError(t('inventory.batches.outOfScope'));
        return;
      }
      setError(t('inventory.batches.buildUnknown'));
    }
  }

  async function saveLot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    for (const field of lotFields) {
      if (!manual[field].trim())
        errors[field] = t('inventory.batches.required', {
          field: t('inventory.batches.lot.' + field),
        });
    }
    if (
      !errors.quantity &&
      !(
        quantityPattern.test(manual.quantity.trim()) &&
        isPositiveDecimal(manual.quantity.trim())
      )
    )
      errors.quantity = t('inventory.batches.quantityInvalid');
    setManualErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setError('');
    setNotice('');
    try {
      const result = await manualSubmission.run(
        manual,
        (key, signal, snapshot) =>
          api.request<{ data: { created: true; id?: string } }>({
            path: 'productionLots',
            method: 'POST',
            json: snapshot,
            headers: { 'Idempotency-Key': key },
            signal,
          }),
      );
      if (!result) return;
      setManual(emptyLot);
      setManualOpen(false);
      if (result.data.id) {
        const productionNo = manual.productionNo.trim();
        setSearch(productionNo);
        setAppliedSearch(productionNo);
        setCursors([undefined]);
        setAutoSelect(result.data.id);
        setNotice(t('inventory.batches.lotSavedSelected'));
        return;
      }
      setNotice(t('inventory.batches.lotSavedNotSelected'));
    } catch (cause) {
      if (
        cause instanceof ApiClientError &&
        cause.reason === 'INVENTORY_PRODUCTION_NO_EXISTS'
      ) {
        setManualErrors({
          productionNo: t('inventory.batches.productionNoExists'),
        });
        return;
      }
      setError(t('inventory.batches.lotSaveError'));
    }
  }

  const rows = candidates.data?.data ?? [];
  const next = candidates.data?.meta.nextCursor ?? null;
  const dirty =
    manualOpen && lotFields.some((field) => manual[field].trim() !== '');
  return (
    <PageContainer>
      <UnsavedChangesQuestion dirty={dirty} />
      <PageHeader
        title={t('inventory.batches.new')}
        description={t('inventory.batches.newDescription')}
        actions={
          <Button
            nativeButton={false}
            variant='outline'
            render={<Link to='/portals/inventory/batches' />}
          >
            {t('inventory.batches.backToList')}
          </Button>
        }
      />
      {notice && (
        <p role='status' className='text-sm'>
          {notice}
        </p>
      )}
      {error && (
        <div role='alert' className='text-sm text-destructive'>
          <p>{error}</p>
          {duplicate &&
            (duplicate.id && duplicate.batchNo ? (
              <p className='mt-1'>
                {t('inventory.batches.duplicateBatch')}{' '}
                <Link
                  className='underline'
                  to={`/portals/inventory/batches/${duplicate.id}`}
                >
                  {duplicate.batchNo}
                </Link>
              </p>
            ) : (
              <p className='mt-1'>{t('inventory.batches.duplicateHidden')}</p>
            ))}
        </div>
      )}

      {canBuild && canViewLots && (
        <section className='space-y-3'>
          <h2 className='text-lg font-semibold'>
            {t('inventory.batches.chooseLot')}
          </h2>
          <form
            className='flex flex-col gap-2 sm:flex-row'
            onSubmit={applySearch}
          >
            <Input
              aria-label={t('inventory.batches.searchLots')}
              placeholder={t('inventory.batches.searchLots')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Button type='submit'>{t('inventory.batches.search')}</Button>
          </form>
          {candidates.isPending && (
            <p role='status'>{t('inventory.batches.loadingLots')}</p>
          )}
          {candidates.isError && (
            <p role='alert' className='text-destructive'>
              {t('inventory.batches.loadLotsError')}
            </p>
          )}
          {candidates.data && rows.length === 0 && (
            <p className='text-muted-foreground'>
              {t('inventory.batches.noLots')}
              {canCreateLot && ' ' + t('inventory.batches.noLotsHint')}
            </p>
          )}
          {rows.length > 0 && (
            <ul className='divide-y border-y'>
              {rows.map((lot) => (
                <li key={lot.id} className='py-2'>
                  <label className='flex items-start gap-3'>
                    <input
                      type='radio'
                      className='mt-1'
                      name='productionLot'
                      checked={current?.id === lot.id}
                      onChange={() => {
                        setSelected(lot);
                        setError('');
                      }}
                    />
                    <span className='min-w-0'>
                      <span className='block font-medium'>
                        {lot.productionNo}
                      </span>
                      <span className='block text-sm text-muted-foreground'>
                        {lot.purchaseNo} · {lot.lineNo} ·{' '}
                        {lot.supplierShortName} · {lot.sku} · {lot.quantity}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <div className='flex items-center justify-end gap-2'>
            <Button
              variant='outline'
              disabled={cursors.length === 1}
              onClick={() => {
                setCursors(cursors.slice(0, -1));
                setSelected(undefined);
                setDuplicate(undefined);
              }}
            >
              {t('inventory.batches.previous')}
            </Button>
            <span>{cursors.length}</span>
            <Button
              variant='outline'
              disabled={!next}
              onClick={() => changePage(next ?? undefined)}
            >
              {t('inventory.batches.next')}
            </Button>
          </div>

          {current && (
            <section className='space-y-2 rounded-md border p-4'>
              <h3 className='font-medium'>
                {t('inventory.batches.selectedLot')}
              </h3>
              <dl className='grid gap-2 text-sm sm:grid-cols-2'>
                {lotFields.map((field) => (
                  <div key={field}>
                    <dt className='text-muted-foreground'>
                      {t('inventory.batches.lot.' + field)}
                    </dt>
                    <dd>{current[field]}</dd>
                  </div>
                ))}
              </dl>
              <PendingButton
                type='button'
                busy={submission.submitting}
                onClick={() => void build()}
              >
                {t('inventory.batches.build')}
              </PendingButton>
            </section>
          )}
        </section>
      )}

      {canBuild && !canViewLots && (
        <p className='text-sm text-muted-foreground'>
          {t('inventory.batches.buildWithoutSourceView')}
        </p>
      )}

      {canCreateLot && (
        <section className='space-y-3'>
          {!manualOpen ? (
            <Button
              type='button'
              variant='outline'
              onClick={() => setManualOpen(true)}
            >
              {t('inventory.batches.createLot')}
            </Button>
          ) : (
            <form
              className='grid max-w-2xl gap-4 rounded-md border p-4'
              onSubmit={(event) => {
                event.preventDefault();
                void saveLot(event);
              }}
            >
              <h2 className='text-lg font-semibold'>
                {t('inventory.batches.createLot')}
              </h2>
              {lotFields.map((field) => (
                <Label className='grid gap-1.5' key={field}>
                  {t('inventory.batches.lot.' + field)}
                  <Input
                    value={manual[field]}
                    maxLength={field === 'quantity' ? 19 : 128}
                    aria-invalid={Boolean(manualErrors[field])}
                    onChange={(event) => {
                      setManual({ ...manual, [field]: event.target.value });
                      setManualErrors({ ...manualErrors, [field]: '' });
                    }}
                  />
                  {manualErrors[field] && (
                    <span role='alert' className='text-sm text-destructive'>
                      {manualErrors[field]}
                    </span>
                  )}
                </Label>
              ))}
              <p className='text-sm text-muted-foreground'>
                {t('inventory.batches.lotHint')}
              </p>
              <div className='flex gap-2'>
                <PendingButton type='submit' busy={manualSubmission.submitting}>
                  {t('inventory.batches.saveLot')}
                </PendingButton>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => {
                    setManualOpen(false);
                    setManual(emptyLot);
                    setManualErrors({});
                  }}
                >
                  {t('inventory.batches.cancel')}
                </Button>
              </div>
            </form>
          )}
        </section>
      )}

      {!canBuild && !canCreateLot && <p>{t('inventory.batches.noAccess')}</p>}
    </PageContainer>
  );
}
