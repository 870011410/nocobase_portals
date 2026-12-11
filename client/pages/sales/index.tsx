import { useSubmission, type Submission } from '@nocobase/app-client';
import { usePortalApi } from '@nocobase/app-plugin-multi-portal/client/layout';
import { useAuthentication } from '@nocobase/app-plugin-authentication/client';
import { useCan } from '@nocobase/app-plugin-authorization/client';
import { useTranslation } from '@nocobase/i18n/client';
import { useQuery } from '@tanstack/react-query';
import { ChevronRightIcon, PlusIcon, RefreshCwIcon } from 'lucide-react';
import { useState, type ReactElement } from 'react';
import { PageContainer } from '#components/page-container';
import { PageHeader } from '#components/page-header';
import { PendingButton } from '#components/pending-button';
import { Button } from '#components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '#components/ui/card';
import { Input } from '#components/ui/input';
import { Label } from '#components/ui/label';
import { Textarea } from '#components/ui/textarea';

const stages = ['lead', 'qualified', 'proposal', 'won', 'lost'] as const;
type Stage = (typeof stages)[number];
type Customer = {
  id: string;
  name: string;
  company: string;
  phone?: string;
  email?: string;
};
type Opportunity = {
  id: string;
  customerId: string;
  title: string;
  amount: number | string;
  stage: Stage;
};
type FollowUp = { id: string; content: string; followedAt: string };
type Workspace = {
  customers: Customer[];
  opportunities: Opportunity[];
  customerNames: Record<string, string>;
  stageCounts: Partial<Record<Stage, number>>;
  customer?: Customer;
  opportunity?: Opportunity;
  related: Opportunity[];
  moreCustomers: boolean;
  moreOpportunities: boolean;
  moreRelated: boolean;
};
const resource = { type: 'composite', id: 'sales.portal' };
const emptyCustomer = { name: '', company: '', phone: '', email: '' };
const customerFields = ['name', 'company', 'phone', 'email'] as const;
const selectStyle =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm';

function Pagination({
  page,
  more,
  onChange,
  label,
}: {
  page: number;
  more: boolean;
  onChange: (page: number) => void;
  label: string;
}) {
  const { t } = useTranslation();
  if (page === 1 && !more) return null;
  return (
    <nav aria-label={label} className='flex items-center gap-2 pt-2'>
      <Button
        variant='outline'
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
      >
        {t('dataTable.previousPage')}
      </Button>
      <span>{page}</span>
      <Button
        variant='outline'
        disabled={!more}
        onClick={() => onChange(page + 1)}
      >
        {t('dataTable.nextPage')}
      </Button>
    </nav>
  );
}

export default function SalesPage(): ReactElement {
  const { t } = useTranslation();
  const api = usePortalApi();
  const { session } = useAuthentication();
  const userId = session?.user.id;
  const canView = useCan({ resource, action: 'view' }).can;
  const canCreate = useCan({ resource, action: 'create' }).can;
  const canEdit = useCan({ resource, action: 'edit' }).can;
  const [stage, setStage] = useState<Stage>();
  const [customerId, setCustomerId] = useState('');
  const [opportunityId, setOpportunityId] = useState('');
  const [customerForm, setCustomerForm] = useState(emptyCustomer);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [nextStage, setNextStage] = useState<Stage>();
  const [message, setMessage] = useState<{ text: string; error: boolean }>();

  const [customerPage, setCustomerPage] = useState(1);
  const [opportunityPage, setOpportunityPage] = useState(1);
  const [relatedPage, setRelatedPage] = useState(1);
  const query = {
    customerPage,
    opportunityPage,
    relatedPage,
    stage,
    customerId: customerId || undefined,
    opportunityId: opportunityId || undefined,
  };
  const workspace = useQuery({
    queryKey: api.portalQueryKey('workspace', query),
    enabled: canView,
    queryFn: ({ signal }) =>
      api.request<{ data: Workspace }>({ path: 'workspace', query, signal }),
  });
  const customers = workspace.data?.data.customers ?? [];
  const visible = workspace.data?.data.opportunities ?? [];
  const { customer, opportunity, related = [] } = workspace.data?.data ?? {};
  const followUps = useQuery({
    queryKey: ['salesFollowUps', userId, opportunityId],
    enabled: canView && Boolean(opportunity),
    queryFn: ({ signal }) =>
      api.request<{ data: FollowUp[] }>({
        path: `opportunities/${opportunityId}/followUps`,
        signal,
      }),
  });
  const customerSubmission = useSubmission({
    scope: `${userId}:sales:customer`,
  });
  const opportunitySubmission = useSubmission({
    scope: `${userId}:sales:opportunity:${customerId}`,
  });
  const followUpSubmission = useSubmission({
    scope: `${userId}:sales:followUp:${opportunityId}`,
  });
  const stageSubmission = useSubmission({
    scope: `${userId}:sales:stage:${opportunityId}`,
  });

  async function save<T>(
    submission: Submission,
    path: string,
    json: T,
    onSaved: (id: string) => void,
    method: 'POST' | 'PATCH' = 'POST',
  ) {
    setMessage(undefined);
    try {
      const result = await submission.run(json, (key, signal, snapshot) =>
        api.request<{ data: { id: string } }>({
          path,
          method,
          json: snapshot,
          signal,
          headers: { 'Idempotency-Key': key },
        }),
      );
      if (result) {
        onSaved(result.data.id);
        setMessage({ text: t('sales.saved'), error: false });
      }
    } catch {
      setMessage({ text: t('sales.saveError'), error: true });
    }
  }

  function openCustomer(id: string) {
    setCustomerId(id);
    setRelatedPage(1);
    setOpportunityId('');
    setTitle('');
    setAmount('');
    setFollowUp('');
    setNextStage(undefined);
  }

  function filterStage(value?: Stage) {
    setStage(value);
    setOpportunityPage(1);
  }

  function openOpportunity(item: Opportunity) {
    if (item.customerId !== customerId) openCustomer(item.customerId);
    setOpportunityId(item.id);
    setFollowUp('');
    setNextStage(undefined);
  }

  return (
    <PageContainer>
      <PageHeader
        title={t('sales.title')}
        description={t('sales.description')}
        actions={
          canView && (
            <Button
              variant='outline'
              onClick={() => {
                void workspace.refetch();
                if (opportunity) void followUps.refetch();
              }}
            >
              <RefreshCwIcon data-icon='inline-start' />
              {t('sales.refresh')}
            </Button>
          )
        }
      />
      {!canView && (
        <p className='text-muted-foreground'>{t('sales.noAccess')}</p>
      )}
      {canView && workspace.isPending && (
        <p role='status'>{t('sales.loading')}</p>
      )}
      {workspace.isError && (
        <p role='alert' className='text-destructive'>
          {t('sales.loadError')}
        </p>
      )}
      {message && (
        <p
          role={message.error ? 'alert' : 'status'}
          className={
            message.error ? 'text-destructive' : 'text-muted-foreground'
          }
        >
          {message.text}
        </p>
      )}
      {canView && workspace.data && (
        <>
          <section
            aria-label={t('sales.stageSummary')}
            className='grid grid-cols-2 gap-3 md:grid-cols-5'
          >
            {stages.map((item) => (
              <Button
                type='button'
                key={item}
                variant={stage === item ? 'secondary' : 'outline'}
                aria-pressed={stage === item}
                className='h-auto min-h-20 flex-col items-start gap-1 whitespace-normal px-4 py-3 text-left'
                onClick={() => filterStage(stage === item ? undefined : item)}
              >
                <span>{t(`sales.stages.${item}`)}</span>
                <span className='text-2xl font-semibold tabular-nums'>
                  {workspace.data?.data.stageCounts[item] ?? 0}
                </span>
              </Button>
            ))}
          </section>

          <div className='grid items-start gap-4 lg:grid-cols-2'>
            <Card>
              <CardHeader>
                <CardTitle>{t('sales.customers')}</CardTitle>
              </CardHeader>
              <CardContent className='space-y-4'>
                {canCreate && (
                  <form
                    className='space-y-3'
                    onSubmit={(event) => {
                      event.preventDefault();
                      void save(
                        customerSubmission,
                        'customers',
                        customerForm,
                        (id) => {
                          setCustomerForm(emptyCustomer);
                          openCustomer(id);
                          void workspace.refetch();
                        },
                      );
                    }}
                  >
                    <div className='grid gap-3 sm:grid-cols-2'>
                      {customerFields.map((field) => (
                        <Label key={field} className='grid gap-1.5'>
                          {t(`sales.${field}`)}
                          <Input
                            type={
                              field === 'email'
                                ? 'email'
                                : field === 'phone'
                                  ? 'tel'
                                  : 'text'
                            }
                            required={field === 'name' || field === 'company'}
                            maxLength={field === 'phone' ? 100 : 255}
                            value={customerForm[field]}
                            disabled={customerSubmission.submitting}
                            onChange={(event) =>
                              setCustomerForm({
                                ...customerForm,
                                [field]: event.target.value,
                              })
                            }
                          />
                        </Label>
                      ))}
                    </div>
                    <PendingButton
                      type='submit'
                      busy={customerSubmission.submitting}
                    >
                      <PlusIcon data-icon='inline-start' />
                      {t('sales.addCustomer')}
                    </PendingButton>
                  </form>
                )}
                {!customers.length && (
                  <p className='text-sm text-muted-foreground'>
                    {t('sales.noCustomers')}
                  </p>
                )}
                <ul className='divide-y'>
                  {customers.map((item) => (
                    <li key={item.id}>
                      <Button
                        type='button'
                        variant={customerId === item.id ? 'secondary' : 'ghost'}
                        aria-pressed={customerId === item.id}
                        className='h-auto w-full justify-between whitespace-normal py-2 text-left'
                        onClick={() => openCustomer(item.id)}
                      >
                        <span className='min-w-0 break-words'>
                          {item.name}
                          <span className='block text-muted-foreground'>
                            {item.company}
                          </span>
                        </span>
                        <ChevronRightIcon />
                      </Button>
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={customerPage}
                  more={workspace.data.data.moreCustomers}
                  onChange={setCustomerPage}
                  label={t('sales.customers')}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle role='heading' aria-level={2}>
                  {t('sales.opportunities')}
                  {stage && ` · ${t(`sales.stages.${stage}`)}`}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {stage && (
                  <Button
                    variant='ghost'
                    onClick={() => filterStage(undefined)}
                  >
                    {t('sales.allStages')}
                  </Button>
                )}
                {!visible.length && (
                  <p className='text-sm text-muted-foreground'>
                    {t('sales.noOpportunities')}
                  </p>
                )}
                <ul className='divide-y'>
                  {visible.map((item) => (
                    <li key={item.id}>
                      <Button
                        type='button'
                        variant='ghost'
                        className='h-auto w-full justify-between whitespace-normal py-2 text-left'
                        onClick={() => openOpportunity(item)}
                      >
                        <span className='min-w-0 break-words'>
                          {item.title}
                          <span className='block text-muted-foreground'>
                            {workspace.data?.data.customerNames[
                              item.customerId
                            ] ?? t('sales.unknownCustomer')}
                          </span>
                        </span>
                        <span className='shrink-0 text-muted-foreground'>
                          {t(`sales.stages.${item.stage}`)}
                        </span>
                      </Button>
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={opportunityPage}
                  more={workspace.data.data.moreOpportunities}
                  onChange={setOpportunityPage}
                  label={t('sales.opportunities')}
                />
              </CardContent>
            </Card>
          </div>

          {customer && (
            <section aria-labelledby='sales-customer-detail'>
              <Card>
                <CardHeader>
                  <CardTitle id='sales-customer-detail'>
                    {customer.name}
                  </CardTitle>
                  <p className='break-words text-sm text-muted-foreground'>
                    {[customer.company, customer.phone, customer.email]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <h2 className='font-medium'>
                    {t('sales.relatedOpportunities')}
                  </h2>
                  {canCreate && (
                    <form
                      className='grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]'
                      onSubmit={(event) => {
                        event.preventDefault();
                        void save(
                          opportunitySubmission,
                          'opportunities',
                          { title, amount: Number(amount), customerId },
                          (id) => {
                            setTitle('');
                            setAmount('');
                            setOpportunityId(id);
                            setFollowUp('');
                            setNextStage(undefined);
                            void workspace.refetch();
                          },
                        );
                      }}
                    >
                      <Label className='grid gap-1.5'>
                        {t('sales.opportunityTitle')}
                        <Input
                          required
                          maxLength={255}
                          value={title}
                          disabled={opportunitySubmission.submitting}
                          onChange={(event) => setTitle(event.target.value)}
                        />
                      </Label>
                      <Label className='grid gap-1.5'>
                        {t('sales.amount')}
                        <Input
                          required
                          type='number'
                          min='0'
                          max='9999999999.99'
                          step='0.01'
                          value={amount}
                          disabled={opportunitySubmission.submitting}
                          onChange={(event) => setAmount(event.target.value)}
                        />
                      </Label>
                      <PendingButton
                        type='submit'
                        busy={opportunitySubmission.submitting}
                      >
                        {t('sales.addOpportunity')}
                      </PendingButton>
                    </form>
                  )}
                  {!related.length && (
                    <p className='text-sm text-muted-foreground'>
                      {t('sales.noOpportunities')}
                    </p>
                  )}
                  <ul className='divide-y'>
                    {related.map((item) => (
                      <li key={item.id}>
                        <Button
                          type='button'
                          variant={
                            opportunityId === item.id ? 'secondary' : 'ghost'
                          }
                          aria-pressed={opportunityId === item.id}
                          className='h-auto w-full justify-between whitespace-normal py-2 text-left'
                          onClick={() => openOpportunity(item)}
                        >
                          <span className='min-w-0 break-words'>
                            {item.title}
                          </span>
                          <span className='shrink-0 text-muted-foreground'>
                            {t(`sales.stages.${item.stage}`)}
                          </span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                  <Pagination
                    page={relatedPage}
                    more={workspace.data.data.moreRelated}
                    onChange={setRelatedPage}
                    label={t('sales.relatedOpportunities')}
                  />
                  {opportunity && (
                    <section
                      aria-labelledby='sales-opportunity-detail'
                      className='space-y-4 border-t pt-4'
                    >
                      <div>
                        <h3
                          id='sales-opportunity-detail'
                          className='break-words font-medium'
                        >
                          {opportunity.title}
                        </h3>
                        <p className='text-sm text-muted-foreground'>
                          {t(`sales.stages.${opportunity.stage}`)} ·{' '}
                          {t('sales.amount')} {opportunity.amount}
                        </p>
                      </div>
                      {canEdit && (
                        <form
                          className='flex flex-wrap items-end gap-2'
                          onSubmit={(event) => {
                            event.preventDefault();
                            if (!nextStage) return;
                            void save(
                              stageSubmission,
                              `opportunities/${opportunity.id}`,
                              { stage: nextStage },
                              () => {
                                setNextStage(undefined);
                                void workspace.refetch();
                              },
                              'PATCH',
                            );
                          }}
                        >
                          <Label className='grid grow gap-1.5 sm:grow-0'>
                            {t('sales.stage')}
                            <select
                              className={selectStyle}
                              aria-label={t('sales.stage')}
                              value={nextStage ?? opportunity.stage}
                              disabled={stageSubmission.submitting}
                              onChange={(event) =>
                                setNextStage(
                                  stages.find(
                                    (item) => item === event.target.value,
                                  ),
                                )
                              }
                            >
                              {stages.map((item) => (
                                <option key={item} value={item}>
                                  {t(`sales.stages.${item}`)}
                                </option>
                              ))}
                            </select>
                          </Label>
                          <PendingButton
                            type='submit'
                            busy={stageSubmission.submitting}
                            disabled={
                              !nextStage || nextStage === opportunity.stage
                            }
                          >
                            {t('sales.updateStage')}
                          </PendingButton>
                        </form>
                      )}
                      <h4 className='font-medium'>{t('sales.followUps')}</h4>
                      {canCreate && (
                        <form
                          className='space-y-2'
                          onSubmit={(event) => {
                            event.preventDefault();
                            void save(
                              followUpSubmission,
                              `opportunities/${opportunity.id}/followUps`,
                              { content: followUp },
                              () => {
                                setFollowUp('');
                                void followUps.refetch();
                              },
                            );
                          }}
                        >
                          <Textarea
                            required
                            aria-label={t('sales.followUpPlaceholder')}
                            placeholder={t('sales.followUpPlaceholder')}
                            maxLength={5000}
                            value={followUp}
                            disabled={followUpSubmission.submitting}
                            onChange={(event) =>
                              setFollowUp(event.target.value)
                            }
                          />
                          <PendingButton
                            type='submit'
                            busy={followUpSubmission.submitting}
                          >
                            {t('sales.addFollowUp')}
                          </PendingButton>
                        </form>
                      )}
                      {followUps.isPending && (
                        <p role='status'>{t('sales.loading')}</p>
                      )}
                      {followUps.isError && (
                        <p role='alert' className='text-destructive'>
                          {t('sales.loadError')}
                        </p>
                      )}
                      {followUps.data?.data.length === 0 && (
                        <p className='text-sm text-muted-foreground'>
                          {t('sales.noFollowUps')}
                        </p>
                      )}
                      <ul className='divide-y'>
                        {followUps.data?.data
                          .toSorted((a, b) =>
                            b.followedAt.localeCompare(a.followedAt),
                          )
                          .map((item) => (
                            <li key={item.id} className='py-2 text-sm'>
                              <p className='whitespace-pre-wrap break-words'>
                                {item.content}
                              </p>
                              <time
                                className='text-xs text-muted-foreground'
                                dateTime={item.followedAt}
                              >
                                {new Date(item.followedAt).toLocaleString()}
                              </time>
                            </li>
                          ))}
                      </ul>
                    </section>
                  )}
                </CardContent>
              </Card>
            </section>
          )}
        </>
      )}
    </PageContainer>
  );
}
