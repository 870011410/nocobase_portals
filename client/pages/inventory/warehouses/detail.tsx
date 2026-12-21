import { ApiClientError, useSubmission } from '@nocobase/app-client';
import { useAuthentication } from '@nocobase/app-plugin-authentication/client';
import { useCan } from '@nocobase/app-plugin-authorization/client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { warehouseRequiredFields } from '@nocobase/app-portal-inventory/shared/warehouse-fields';
import { useTranslation } from '@nocobase/i18n/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDownIcon, InfoIcon } from 'lucide-react';
import { useState, type ReactElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigate, useParams } from 'react-router';
import { FeedbackForm } from '#components/feedback-form';
import { PageContainer } from '#components/page-container';
import { PendingButton } from '#components/pending-button';
import { StatusBadge } from '#components/status-badge';
import { Button } from '#components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '#components/ui/collapsible';
import { cn } from 'cn';
import { WarehouseBreadcrumb } from './breadcrumb.js';
import { addressFields, detailFields } from './field-specs.js';
import { WarehouseFieldsGrid } from './fields.js';
import {
  emptyWarehouseForm,
  formatDateTime,
  toWarehouseForm,
  warehouseResource,
  type Warehouse,
  type WarehouseForm,
  type WarehouseFormKey,
} from './model.js';

const FORM_ID = 'warehouse-form';

export default function WarehouseDetailPage(): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const { session } = useAuthentication();
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isNew = !id;
  const canView = useCan({ resource: warehouseResource, action: 'view' });
  const canCreate = useCan({ resource: warehouseResource, action: 'create' });
  const canEdit = useCan({ resource: warehouseResource, action: 'edit' });
  const [editing, setEditing] = useState(isNew);
  const [draft, setDraft] = useState<WarehouseForm | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const submission = useSubmission({
    scope: `${session?.user.id}:inventory:warehouse:${id ?? 'new'}`,
  });

  const query = useQuery({
    queryKey: api.portalQueryKey('warehouse', id),
    enabled: Boolean(id) && canView.can,
    queryFn: ({ signal }) =>
      api.request<{ data: Warehouse }>({
        path: `warehouses/${id}`,
        signal,
      }),
  });
  const record = isNew ? undefined : query.data?.data;
  const baseline = record ? toWarehouseForm(record) : emptyWarehouseForm;
  const form = draft ?? baseline;
  const status = record?.status ?? 'draft';
  const statusLabel =
    status === 'official'
      ? t('warehouse.status.official')
      : t('warehouse.status.draft');

  function updateField(
    key: WarehouseFormKey,
    value: string | boolean | null,
  ): void {
    setDraft((current) => ({ ...(current ?? baseline), [key]: value }));
    setFieldErrors((current) => {
      if (!Object.hasOwn(current, key)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function startEdit(): void {
    if (!record) return;
    setDraft(toWarehouseForm(record));
    setFieldErrors({});
    setEditing(true);
  }

  function cancel(): void {
    if (isNew) {
      void navigate({
        pathname: '/portals/inventory/warehouses',
        search: location.search,
      });
      return;
    }
    setDraft(null);
    setFieldErrors({});
    setEditing(false);
  }

  async function save(): Promise<void> {
    if (isNew ? !canCreate.can : !canEdit.can) return;
    const errors: Record<string, string> = {};
    for (const key of warehouseRequiredFields) {
      if (key === 'enableWms') {
        if (typeof form.enableWms !== 'boolean') {
          errors.enableWms = t('warehouse.requiredSelect', {
            field: t('warehouse.fields.enableWms'),
          });
        }
        continue;
      }
      const value = form[key];
      if (typeof value === 'string' && value.trim() === '') {
        errors[key] = t('warehouse.required', {
          field: t('warehouse.fields.' + key),
        });
      }
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload = { ...form, enableWms: form.enableWms === true };
    try {
      const result = await submission.run(payload, (key, signal, snapshot) =>
        api.request<{ data: { id: string } }>({
          path: isNew ? 'warehouses' : `warehouses/${id}`,
          method: isNew ? 'POST' : 'PATCH',
          json: snapshot,
          headers: { 'Idempotency-Key': key },
          signal,
        }),
      );
      if (!result) return;
      await queryClient.invalidateQueries({
        queryKey: api.portalQueryKey('warehouses'),
      });
      if (isNew) {
        flushSync(() => {
          setDraft(null);
          setEditing(false);
        });
        void navigate(`/portals/inventory/warehouses/${result.data.id}`, {
          replace: true,
        });
        return;
      }
      await query.refetch();
      setDraft(null);
      setFieldErrors({});
      setEditing(false);
    } catch (failure) {
      if (
        failure instanceof ApiClientError &&
        failure.reason === 'INVENTORY_WAREHOUSE_CODE_EXISTS'
      ) {
        setFieldErrors({ code: t('warehouse.duplicate') });
        return;
      }
      throw failure;
    }
  }

  function scrollToSection(sectionId: string): void {
    document
      .getElementById(sectionId)
      ?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  const anchors = [
    { id: 'warehouse-section-detail', label: t('warehouse.sections.detail') },
    { id: 'warehouse-section-address', label: t('warehouse.sections.address') },
    {
      id: 'warehouse-section-channel',
      label: t('warehouse.sections.channel'),
    },
  ];

  if (isNew && !canCreate.isPending && !canCreate.can) {
    return (
      <PageContainer>
        <WarehouseBreadcrumb current='new' />
        <p role='alert' className='text-sm text-destructive'>
          {t('warehouse.noCreateAccess')}
        </p>
      </PageContainer>
    );
  }
  if (!isNew && !canView.isPending && !canView.can) {
    return (
      <PageContainer>
        <WarehouseBreadcrumb current='detail' />
        <p role='alert' className='text-sm text-destructive'>
          {t('warehouse.noAccess')}
        </p>
      </PageContainer>
    );
  }

  const sections = (
    <>
      <DetailSection
        id='warehouse-section-detail'
        title={t('warehouse.sections.detail')}
      >
        <WarehouseFieldsGrid
          fields={detailFields}
          form={form}
          editing={editing}
          errors={fieldErrors}
          onChange={updateField}
        />
      </DetailSection>
      <DetailSection
        id='warehouse-section-address'
        title={t('warehouse.sections.address')}
      >
        <WarehouseFieldsGrid
          fields={addressFields}
          form={form}
          editing={editing}
          errors={fieldErrors}
          onChange={updateField}
        />
      </DetailSection>
      <DetailSection
        id='warehouse-section-channel'
        title={t('warehouse.sections.channel')}
        help={t('warehouse.sections.channelHelp')}
      >
        <p className='text-sm text-muted-foreground'>
          {t('warehouse.sections.channelHelp')}
        </p>
      </DetailSection>
    </>
  );

  return (
    <PageContainer className='space-y-4'>
      <WarehouseBreadcrumb current={isNew ? 'new' : 'detail'} />
      {!isNew && query.isPending ? (
        <p role='status' className='text-sm text-muted-foreground'>
          {t('warehouse.loadingDetail')}
        </p>
      ) : !isNew && query.isError ? (
        <p role='alert' className='text-sm text-destructive'>
          {t('warehouse.loadDetailError')}
        </p>
      ) : (
        <>
          <header className='flex flex-wrap items-start justify-between gap-3 border-b pb-3'>
            <div className='grid gap-1.5'>
              <div className='flex flex-wrap items-center gap-2'>
                <h1 className='font-heading text-xl font-semibold tracking-[-0.02em]'>
                  {isNew
                    ? t('warehouse.newTitle')
                    : t('warehouse.header.code', { code: record?.code ?? '' })}
                </h1>
                <StatusBadge
                  size='sm'
                  tone={status === 'official' ? 'success' : 'info'}
                >
                  {statusLabel}
                </StatusBadge>
              </div>
              {!isNew && record ? (
                <dl className='flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground sm:text-sm'>
                  <div className='flex gap-1'>
                    <dt>{t('warehouse.header.createdAt')}:</dt>
                    <dd>{formatDateTime(record.createdAt) || '—'}</dd>
                  </div>
                  <div className='flex gap-1'>
                    <dt>{t('warehouse.header.createdBy')}:</dt>
                    <dd>{record.createdBy || '—'}</dd>
                  </div>
                  <div className='flex gap-1'>
                    <dt>{t('warehouse.header.updatedAt')}:</dt>
                    <dd>{formatDateTime(record.updatedAt) || '—'}</dd>
                  </div>
                  <div className='flex gap-1'>
                    <dt>{t('warehouse.header.updatedBy')}:</dt>
                    <dd>{record.updatedBy || '—'}</dd>
                  </div>
                </dl>
              ) : null}
            </div>
            <div className='flex flex-wrap items-center gap-2'>
              {editing ? (
                <>
                  <Button
                    type='button'
                    variant='outline'
                    disabled={submission.submitting}
                    onClick={cancel}
                  >
                    {t('warehouse.cancel')}
                  </Button>
                  <PendingButton
                    type='submit'
                    form={FORM_ID}
                    busy={submission.submitting}
                  >
                    {t('warehouse.save')}
                  </PendingButton>
                </>
              ) : canEdit.can && record ? (
                <Button type='button' onClick={startEdit}>
                  {t('warehouse.edit')}
                </Button>
              ) : null}
            </div>
          </header>
          <div className='flex flex-col gap-4 lg:flex-row lg:items-start'>
            <div className='order-2 min-w-0 flex-1 space-y-4 lg:order-1'>
              {editing ? (
                <FeedbackForm
                  id={FORM_ID}
                  noValidate
                  className='space-y-4'
                  submitting={submission.submitting}
                  values={() => form}
                  savedValues={baseline}
                  onSubmit={() => save()}
                >
                  {sections}
                </FeedbackForm>
              ) : (
                <div className='space-y-4'>{sections}</div>
              )}
            </div>
            <nav
              aria-label={t('warehouse.sections.anchors')}
              className='order-1 flex flex-wrap gap-1 lg:sticky lg:top-4 lg:order-2 lg:flex-col'
            >
              {anchors.map((anchor) => (
                <Button
                  key={anchor.id}
                  type='button'
                  variant='ghost'
                  size='sm'
                  className='justify-start text-primary'
                  onClick={() => scrollToSection(anchor.id)}
                >
                  {anchor.label}
                </Button>
              ))}
            </nav>
          </div>
        </>
      )}
    </PageContainer>
  );
}

function DetailSection({
  id,
  title,
  help,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly help?: string;
  readonly children: ReactNode;
}): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <section
      id={id}
      className='scroll-mt-4 rounded-lg border bg-card'
      aria-label={title}
    >
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className='flex items-center gap-2 px-4 py-3'>
          <CollapsibleTrigger className='flex items-center gap-1.5 text-sm font-semibold'>
            <ChevronDownIcon
              aria-hidden='true'
              className={cn(
                'size-4 transition-transform',
                !open && '-rotate-90',
              )}
            />
            {title}
            {help ? (
              <InfoIcon
                aria-hidden='true'
                className='size-4 text-muted-foreground'
              />
            ) : null}
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent className='border-t px-4 py-4'>
          {children}
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
