import { ApiClientError, useSubmission } from '@nocobase/app-client';
import { useAuthentication } from '@nocobase/app-plugin-authentication/client';
import { useCan } from '@nocobase/app-plugin-authorization/client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { useTranslation } from '@nocobase/i18n/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageContainer } from '#components/page-container';
import { PageHeader } from '#components/page-header';
import { PendingButton } from '#components/pending-button';
import { Button } from '#components/ui/button';
import { Input } from '#components/ui/input';
import { Label } from '#components/ui/label';
import { supplierResource, type Supplier } from './model.js';

type Form = Omit<Supplier, 'id'>;
const empty: Form = {
  name: '',
  code: '',
  contact: '',
  phone: '',
  status: 'active',
};

export default function SupplierDetail(): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const { session } = useAuthentication();
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canView = useCan({ resource: supplierResource, action: 'view' }).can;
  const canCreate = useCan({
    resource: supplierResource,
    action: 'create',
  }).can;
  const canEdit = useCan({ resource: supplierResource, action: 'edit' }).can;
  const [editing, setEditing] = useState(!id);
  const [form, setForm] = useState<Form>(empty);
  const [error, setError] = useState('');
  const submission = useSubmission({
    scope: `${session?.user.id}:inventory:supplier:${id ?? 'new'}`,
  });
  const supplier = useQuery({
    queryKey: ['inventorySupplier', session?.user.id, id],
    enabled: Boolean(id && canView),
    queryFn: ({ signal }) =>
      api.request<{ data: Supplier }>({ path: `suppliers/${id}`, signal }),
  });
  useEffect(() => {
    if (supplier.data) {
      const { name, code, contact, phone, status } = supplier.data.data;
      setForm({ name, code, contact, phone, status });
    }
  }, [supplier.data]);
  async function save() {
    setError('');
    try {
      const result = await submission.run(form, (key, signal, snapshot) =>
        api.request<{ data: { id: string } }>({
          path: id ? `suppliers/${id}` : 'suppliers',
          method: id ? 'PATCH' : 'POST',
          json: snapshot,
          headers: { 'Idempotency-Key': key },
          signal,
        }),
      );
      if (result) {
        await queryClient.invalidateQueries({
          queryKey: ['inventorySuppliers'],
        });
        if (id) {
          setEditing(false);
          await supplier.refetch();
        } else {
          setEditing(false);
          void navigate(`/portals/inventory/suppliers/${result.data.id}`, {
            replace: true,
          });
        }
      }
    } catch (failure) {
      setError(
        failure instanceof ApiClientError &&
          failure.reason === 'INVENTORY_SUPPLIER_CODE_EXISTS'
          ? 'codeExists'
          : 'saveError',
      );
    }
  }
  const canWrite = id ? canEdit : canCreate;
  return (
    <PageContainer>
      <PageHeader
        title={t(id ? 'inventory.details' : 'inventory.add')}
        actions={
          id &&
          canEdit &&
          !editing && (
            <Button onClick={() => setEditing(true)}>
              {t('inventory.edit')}
            </Button>
          )
        }
      />
      {id && !canView && <p>{t('inventory.noAccess')}</p>}
      {id && canView && supplier.isPending && (
        <p role='status'>{t('inventory.loading')}</p>
      )}
      {supplier.isError && (
        <p role='alert' className='text-destructive'>
          {t('inventory.loadError')}
        </p>
      )}
      {(!id ? canCreate : canView && supplier.data) && (
        <form
          className='grid max-w-2xl gap-4'
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          {(['name', 'code', 'contact', 'phone'] as const).map((field) => (
            <Label key={field} className='grid gap-1.5'>
              {t(`inventory.${field}`)}
              <Input
                required={field === 'name' || field === 'code'}
                maxLength={field === 'name' ? 255 : field === 'code' ? 64 : 100}
                disabled={!editing || !canWrite || submission.submitting}
                value={form[field]}
                aria-invalid={field === 'code' && error === 'codeExists'}
                onChange={(event) =>
                  setForm({ ...form, [field]: event.target.value })
                }
              />
              {field === 'code' && error === 'codeExists' && (
                <span role='alert' className='text-destructive'>
                  {t('inventory.codeExists')}
                </span>
              )}
            </Label>
          ))}
          <Label className='grid gap-1.5'>
            {t('inventory.status')}
            <select
              className='h-9 rounded-md border border-input bg-background px-3 text-sm'
              disabled={!editing || !canWrite || submission.submitting}
              value={form.status}
              onChange={(event) =>
                setForm({
                  ...form,
                  status: event.target.value as Form['status'],
                })
              }
            >
              <option value='active'>{t('inventory.active')}</option>
              <option value='inactive'>{t('inventory.inactive')}</option>
            </select>
          </Label>
          {error && error !== 'codeExists' && (
            <p role='alert' className='text-destructive'>
              {t('inventory.saveError')}
            </p>
          )}
          {editing && canWrite && (
            <div className='flex gap-2'>
              <PendingButton type='submit' busy={submission.submitting}>
                {t('inventory.save')}
              </PendingButton>
              <Button
                type='button'
                variant='outline'
                onClick={() => {
                  if (!id) {
                    void navigate('/portals/inventory/suppliers');
                    return;
                  }
                  if (supplier.data) {
                    const { name, code, contact, phone, status } =
                      supplier.data.data;
                    setForm({ name, code, contact, phone, status });
                  }
                  setError('');
                  setEditing(false);
                }}
              >
                {t('inventory.cancel')}
              </Button>
            </div>
          )}
        </form>
      )}
    </PageContainer>
  );
}
