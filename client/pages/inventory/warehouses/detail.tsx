import { ApiClientError, useSubmission } from '@nocobase/app-client';
import { useAuthentication } from '@nocobase/app-plugin-authentication/client';
import { useCan } from '@nocobase/app-plugin-authorization/client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { useTranslation } from '@nocobase/i18n/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRightIcon } from 'lucide-react';
import { useRef, useState, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate, useParams } from 'react-router';
import { DiscardScope } from '#components/discard-guard';
import { PageContainer } from '#components/page-container';
import { PendingButton } from '#components/pending-button';
import { StatusBadge } from '#components/status-badge';
import { Button } from '#components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '#components/ui/collapsible';
import { WarehouseBreadcrumb } from './breadcrumb.js';
import { addressFields, detailFields } from './field-specs.js';
import { FieldsGrid } from './fields.js';
import {
  emptyWarehouseForm,
  formatDateTime,
  sameForm,
  toWarehouseForm,
  warehouseResource,
  type Warehouse,
  type WarehouseForm,
} from './model.js';
import { warehouseRequiredFields } from '@nocobase/app-portal-inventory/shared/warehouse-fields';

export default function WarehouseDetailPage(): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const { session } = useAuthentication();
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canView = useCan({ resource: warehouseResource, action: 'view' }).can;
  const canCreate = useCan({
    resource: warehouseResource,
    action: 'create',
  }).can;
  const canEdit = useCan({ resource: warehouseResource, action: 'edit' }).can;
  const [editing, setEditing] = useState(!id);
  const [draft, setDraft] = useState<WarehouseForm>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const submission = useSubmission({
    scope: `${session?.user.id}:inventory:warehouse:${id ?? 'new'}`,
  });
  const warehouse = useQuery({
    queryKey: ['inventoryWarehouse', session?.user.id, id],
    enabled: Boolean(id && canView),
    queryFn: ({ signal }) =>
      api.request<{ data: Warehouse }>({ path: `warehouses/${id}`, signal }),
  });
  const record = warehouse.data?.data;
  const baseline = record ? toWarehouseForm(record) : emptyWarehouseForm;
  const form = draft ?? baseline;
  const canWrite = id ? canEdit : canCreate;
  const dirty = editing && !sameForm(form, baseline);

  function update(key: keyof WarehouseForm, value: string | boolean) {
    setDraft((current) => ({ ...(current ?? baseline), [key]: value }));
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    setSaveError('');
  }

  function reset() {
    setDraft(undefined);
    setFieldErrors({});
    setSaveError('');
    setEditing(false);
  }

  async function save() {
    if (!canWrite) return;
    const errors: Record<string, string> = {};
    for (const key of warehouseRequiredFields) {
      const value = form[key];
      if (key === 'enableWms') continue;
      if (typeof value === 'string' && !value.trim())
        errors[key] = t('warehouse.required', {
          field: t('warehouse.fields.' + key),
        });
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSaveError('');
    const payload: WarehouseForm = form;
    try {
      const result = await submission.run(payload, (key, signal, snapshot) =>
        api.request<{ data: { id: string } }>({
          path: id ? `warehouses/${id}` : 'warehouses',
          method: id ? 'PATCH' : 'POST',
          json: snapshot,
          headers: { 'Idempotency-Key': key },
          signal,
        }),
      );
      if (!result) return;
      // Reset the draft before leaving so the unsaved-changes guard sees a clean form.
      flushSync(() => setDraft(undefined));
      await queryClient.invalidateQueries({
        queryKey: ['inventoryWarehouses'],
      });
      if (id) {
        setEditing(false);
        await warehouse.refetch();
      } else {
        void navigate('/portals/inventory/warehouses/' + result.data.id, {
          replace: true,
        });
      }
    } catch (cause) {
      if (
        cause instanceof ApiClientError &&
        cause.reason === 'INVENTORY_WAREHOUSE_CODE_EXISTS'
      ) {
        setFieldErrors({ code: t('warehouse.duplicate') });
        return;
      }
      setSaveError(t('warehouse.saveError'));
    }
  }

  function scrollTo(section: 'detail' | 'address' | 'channel') {
    document
      .getElementById('warehouse-section-' + section)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const sections = [
    { id: 'detail' as const, label: 'warehouse.sections.detail' },
    { id: 'address' as const, label: 'warehouse.sections.address' },
    { id: 'channel' as const, label: 'warehouse.sections.channel' },
  ];

  if (!id && !canCreate) {
    return (
      <PageContainer>
        <WarehouseBreadcrumb current='new' />
        <p role='alert'>{t('warehouse.noCreateAccess')}</p>
      </PageContainer>
    );
  }
  if (id && !canView) {
    return (
      <PageContainer>
        <WarehouseBreadcrumb current='detail' />
        <p role='alert'>{t('warehouse.noAccess')}</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer className='space-y-4'>
      <WarehouseBreadcrumb current={id ? 'detail' : 'new'} />
      {id && warehouse.isPending ? (
        <p role='status'>{t('warehouse.loading')}</p>
      ) : id && warehouse.isError ? (
        <p role='alert' className='text-destructive'>
          {t('warehouse.loadError')}
        </p>
      ) : (
        <DiscardScope containerRef={containerRef} dirty={dirty}>
          <div ref={containerRef} className='space-y-4'>
            <div className='flex flex-wrap items-start justify-between gap-3 rounded-lg border bg-muted/40 p-4'>
              <div className='space-y-1'>
                <div className='flex items-center gap-2'>
                  <span className='text-sm text-muted-foreground'>
                    {t('warehouse.fields.code')}:
                  </span>
                  <span className='font-medium'>
                    {record?.code || form.code || '—'}
                  </span>
                  <StatusBadge
                    size='sm'
                    tone={
                      (record?.status ?? 'draft') === 'official'
                        ? 'success'
                        : 'info'
                    }
                  >
                    {t(
                      (record?.status ?? 'draft') === 'official'
                        ? 'warehouse.statusOfficial'
                        : 'warehouse.statusDraft',
                    )}
                  </StatusBadge>
                </div>
                {record && (
                  <div className='flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground'>
                    <span>
                      {t('warehouse.createdAt')}:{' '}
                      {formatDateTime(record.createdAt)}
                    </span>
                    <span>
                      {t('warehouse.creator')}: {record.createdBy || '—'}
                    </span>
                    <span>
                      {t('warehouse.updatedAt')}:{' '}
                      {formatDateTime(record.updatedAt)}
                    </span>
                    <span>
                      {t('warehouse.updater')}: {record.updatedBy || '—'}
                    </span>
                  </div>
                )}
              </div>
              <div className='flex items-center gap-2'>
                {id && canEdit && !editing && (
                  <Button onClick={() => setEditing(true)}>
                    {t('warehouse.edit')}
                  </Button>
                )}
                {editing && canWrite && (
                  <>
                    <PendingButton
                      busy={submission.submitting}
                      onClick={() => void save()}
                    >
                      {t('warehouse.save')}
                    </PendingButton>
                    <Button
                      variant='outline'
                      disabled={submission.submitting}
                      onClick={() => {
                        if (id) reset();
                        else void navigate('/portals/inventory/warehouses');
                      }}
                    >
                      {t('warehouse.cancel')}
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className='grid gap-4 lg:grid-cols-[1fr_auto]'>
              <div className='space-y-4'>
                <section
                  id='warehouse-section-detail'
                  className='space-y-3 rounded-lg border p-4'
                >
                  <h2 className='text-base font-semibold'>
                    {t('warehouse.sections.detail')}
                  </h2>
                  <FieldsGrid
                    fields={detailFields}
                    form={form}
                    editing={editing && canWrite}
                    fieldErrors={fieldErrors}
                    onChange={update}
                  />
                </section>
                <section
                  id='warehouse-section-address'
                  className='space-y-3 rounded-lg border p-4'
                >
                  <h2 className='text-base font-semibold'>
                    {t('warehouse.sections.address')}
                  </h2>
                  <FieldsGrid
                    fields={addressFields}
                    form={form}
                    editing={editing && canWrite}
                    fieldErrors={fieldErrors}
                    onChange={update}
                  />
                </section>
                <section
                  id='warehouse-section-channel'
                  className='rounded-lg border p-4'
                >
                  <Collapsible defaultOpen>
                    <CollapsibleTrigger className='flex items-center gap-1.5 text-base font-semibold'>
                      <ChevronRightIcon className='size-4' />
                      {t('warehouse.sections.channel')}
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <p className='mt-2 text-sm text-muted-foreground'>
                        {t('warehouse.channelHelp')}
                      </p>
                    </CollapsibleContent>
                  </Collapsible>
                </section>
              </div>
              <nav
                aria-label={t('warehouse.anchors')}
                className='flex gap-2 lg:sticky lg:top-4 lg:h-fit lg:flex-col'
              >
                {sections.map((section) => (
                  <Button
                    key={section.id}
                    variant='outline'
                    size='sm'
                    onClick={() => scrollTo(section.id)}
                  >
                    {t(section.label)}
                  </Button>
                ))}
              </nav>
            </div>
            {saveError && (
              <p role='alert' className='text-sm text-destructive'>
                {saveError}
              </p>
            )}
          </div>
        </DiscardScope>
      )}
    </PageContainer>
  );
}
