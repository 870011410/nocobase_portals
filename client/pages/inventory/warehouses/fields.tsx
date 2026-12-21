import { useTranslation } from '@nocobase/i18n/client';
import type { ReactElement } from 'react';
import { Input } from '#components/ui/input';
import type { WarehouseForm } from './model.js';
import type { FieldSpec } from './field-specs.js';

const selectClass =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-70';

export function FieldsGrid({
  fields,
  form,
  editing,
  fieldErrors,
  onChange,
}: {
  readonly fields: readonly FieldSpec[];
  readonly form: WarehouseForm;
  readonly editing: boolean;
  readonly fieldErrors: Readonly<Record<string, string>>;
  readonly onChange: (
    key: keyof WarehouseForm,
    value: string | boolean,
  ) => void;
}): ReactElement {
  return (
    <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
      {fields.map((field) => (
        <FieldControl
          key={field.key}
          field={field}
          form={form}
          editing={editing}
          error={fieldErrors[field.key]}
          onChange={onChange}
        />
      ))}
    </div>
  );
}

function FieldControl({
  field,
  form,
  editing,
  error,
  onChange,
}: {
  readonly field: FieldSpec;
  readonly form: WarehouseForm;
  readonly editing: boolean;
  readonly error?: string;
  readonly onChange: (
    key: keyof WarehouseForm,
    value: string | boolean,
  ) => void;
}): ReactElement {
  const { t } = useTranslation();
  const label = t('warehouse.fields.' + field.key);
  const id = 'warehouse-field-' + field.key;
  return (
    <div className='grid gap-1.5'>
      <label className='text-sm font-medium' htmlFor={id}>
        {label}
        {field.required && (
          <span aria-hidden='true' className='ml-0.5 text-destructive'>
            *
          </span>
        )}
      </label>
      {field.kind === 'text' && (
        <>
          {editing ? (
            <Input
              id={id}
              aria-label={label}
              aria-required={field.required || undefined}
              aria-invalid={error ? true : undefined}
              maxLength={field.maxLength}
              placeholder={field.placeholder ? t(field.placeholder) : undefined}
              value={form[field.key] as string}
              onChange={(event) => onChange(field.key, event.target.value)}
            />
          ) : (
            <ReadOnlyValue value={form[field.key] as string} />
          )}
        </>
      )}
      {field.kind === 'dictionary' && (
        <>
          {editing ? (
            <select
              id={id}
              aria-label={label}
              aria-required={field.required || undefined}
              aria-invalid={error ? true : undefined}
              className={selectClass}
              value={form[field.key] as string}
              onChange={(event) => onChange(field.key, event.target.value)}
            >
              <option value=''>{t('warehouse.pleaseSelect')}</option>
              {(field.options ?? []).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          ) : (
            <ReadOnlyValue value={form[field.key] as string} />
          )}
        </>
      )}
      {field.kind === 'enabled' && (
        <>
          {editing ? (
            <select
              id={id}
              aria-label={label}
              className={selectClass}
              value={form.enabled ? 'true' : 'false'}
              onChange={(event) =>
                onChange('enabled', event.target.value === 'true')
              }
            >
              <option value='true'>{t('warehouse.enabled')}</option>
              <option value='false'>{t('warehouse.disabled')}</option>
            </select>
          ) : (
            <ReadOnlyValue
              value={t(
                form.enabled ? 'warehouse.enabled' : 'warehouse.disabled',
              )}
            />
          )}
        </>
      )}
      {field.kind === 'boolean' && (
        <>
          {editing ? (
            <div className='flex h-9 items-center gap-4'>
              {[
                { value: true, label: t('warehouse.yes') },
                { value: false, label: t('warehouse.no') },
              ].map((option) => (
                <label
                  key={String(option.value)}
                  className='flex cursor-pointer items-center gap-1.5 text-sm'
                >
                  <input
                    type='radio'
                    name={id}
                    aria-label={label + ' ' + option.label}
                    checked={Boolean(form[field.key]) === option.value}
                    onChange={() => onChange(field.key, option.value)}
                  />
                  {option.label}
                </label>
              ))}
            </div>
          ) : (
            <ReadOnlyValue
              value={t(form[field.key] ? 'warehouse.yes' : 'warehouse.no')}
            />
          )}
        </>
      )}
      {error && (
        <span role='alert' className='text-sm text-destructive'>
          {error}
        </span>
      )}
    </div>
  );
}

function ReadOnlyValue({ value }: { readonly value: string }): ReactElement {
  return (
    <span className='min-h-9 py-2 text-sm break-words'>
      {value ? value : '—'}
    </span>
  );
}
