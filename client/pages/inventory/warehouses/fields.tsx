import { useTranslation } from '@nocobase/i18n/client';
import type { ReactElement } from 'react';
import { Field, FieldLabel } from '#components/ui/field';
import { Input } from '#components/ui/input';
import { RadioGroup, RadioGroupItem } from '#components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#components/ui/select';
import type { WarehouseFieldSpec } from './field-specs.js';
import type { WarehouseForm, WarehouseFormKey } from './model.js';

export interface WarehouseFieldsGridProps {
  readonly fields: readonly WarehouseFieldSpec[];
  readonly form: WarehouseForm;
  readonly editing: boolean;
  readonly errors: Readonly<Record<string, string>>;
  readonly onChange: (
    key: WarehouseFormKey,
    value: string | boolean | null,
  ) => void;
}

/** One section's fields laid out in the prototype's three-column grid; read-only values render without inputs. */
export function WarehouseFieldsGrid({
  fields,
  form,
  editing,
  errors,
  onChange,
}: WarehouseFieldsGridProps): ReactElement {
  return (
    <div className='grid gap-x-4 gap-y-3 sm:grid-cols-2 xl:grid-cols-3'>
      {fields.map((spec) => (
        <WarehouseField
          key={spec.key}
          spec={spec}
          form={form}
          editing={editing}
          error={errors[spec.key]}
          onChange={onChange}
        />
      ))}
    </div>
  );
}

function WarehouseField({
  spec,
  form,
  editing,
  error,
  onChange,
}: {
  readonly spec: WarehouseFieldSpec;
  readonly form: WarehouseForm;
  readonly editing: boolean;
  readonly error?: string;
  readonly onChange: (
    key: WarehouseFormKey,
    value: string | boolean | null,
  ) => void;
}): ReactElement {
  const { t } = useTranslation();
  const label = t('warehouse.fields.' + spec.key);
  const id = 'warehouse-field-' + spec.key;
  const errorId = id + '-error';
  const value = form[spec.key];
  const describedBy = error ? errorId : undefined;
  return (
    <div className='grid content-start gap-1.5'>
      {spec.kind === 'boolean' ? (
        <span className='text-sm leading-none font-medium' id={id + '-label'}>
          {label}
          <RequiredMark when={spec.required} />
        </span>
      ) : (
        <label className='text-sm leading-none font-medium' htmlFor={id}>
          {label}
          <RequiredMark when={spec.required} />
        </label>
      )}
      {spec.kind === 'text' ? (
        editing ? (
          <Input
            id={id}
            name={spec.key}
            maxLength={spec.maxLength}
            placeholder={spec.placeholder ? t(spec.placeholder) : undefined}
            value={typeof value === 'string' ? value : ''}
            aria-required={spec.required || undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onChange={(event) => onChange(spec.key, event.target.value)}
          />
        ) : (
          <ReadOnlyValue value={typeof value === 'string' ? value : ''} />
        )
      ) : null}
      {spec.kind === 'select' ? (
        editing ? (
          <DictionarySelect
            id={id}
            fieldName={spec.key}
            label={label}
            value={typeof value === 'string' ? value : ''}
            options={spec.options ?? []}
            required={spec.required}
            placeholder={spec.placeholder ? t(spec.placeholder) : undefined}
            error={error}
            describedBy={describedBy}
            onChange={(next) => onChange(spec.key, next)}
          />
        ) : (
          <ReadOnlyValue value={typeof value === 'string' ? value : ''} />
        )
      ) : null}
      {spec.kind === 'boolean' ? (
        editing ? (
          <RadioGroup
            data-field-path={spec.key}
            aria-labelledby={id + '-label'}
            aria-required={spec.required || undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className='flex min-h-8 flex-wrap items-center gap-x-5 gap-y-1'
            value={
              typeof value === 'boolean' ? (value ? 'true' : 'false') : null
            }
            onValueChange={(next) => onChange(spec.key, next === 'true')}
          >
            <Field orientation='horizontal' className='w-auto'>
              <RadioGroupItem value='true' id={id + '-yes'} />
              <FieldLabel htmlFor={id + '-yes'} className='font-normal'>
                {t('warehouse.yes')}
              </FieldLabel>
            </Field>
            <Field orientation='horizontal' className='w-auto'>
              <RadioGroupItem value='false' id={id + '-no'} />
              <FieldLabel htmlFor={id + '-no'} className='font-normal'>
                {t('warehouse.no')}
              </FieldLabel>
            </Field>
          </RadioGroup>
        ) : (
          <ReadOnlyValue
            value={
              typeof value === 'boolean'
                ? value
                  ? t('warehouse.yes')
                  : t('warehouse.no')
                : ''
            }
          />
        )
      ) : null}
      {spec.kind === 'enabled' ? (
        <ReadOnlyValue
          value={
            form.enabled
              ? t('warehouse.enabledValue.true')
              : t('warehouse.enabledValue.false')
          }
        />
      ) : null}
      {error ? (
        <p
          className='text-sm text-destructive'
          data-slot='field-error'
          id={errorId}
          role='alert'
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

function RequiredMark({
  when,
}: {
  readonly when?: boolean;
}): ReactElement | null {
  return when ? (
    <span aria-hidden='true' className='ml-0.5 text-destructive'>
      *
    </span>
  ) : null;
}

function ReadOnlyValue({ value }: { readonly value: string }): ReactElement {
  return (
    <p className='min-h-8 py-1.5 text-sm break-words whitespace-pre-wrap'>
      {value ? value : '—'}
    </p>
  );
}

function DictionarySelect({
  id,
  fieldName,
  label,
  value,
  options,
  required,
  placeholder,
  error,
  describedBy,
  onChange,
}: {
  readonly id: string;
  readonly fieldName: string;
  readonly label: string;
  readonly value: string;
  readonly options: readonly string[];
  readonly required?: boolean;
  readonly placeholder?: string;
  readonly error?: string;
  readonly describedBy?: string;
  readonly onChange: (value: string) => void;
}): ReactElement {
  const { t } = useTranslation();
  const values =
    options.includes(value) || !value ? [...options] : [...options, value];
  const items = [
    ...(required ? [] : [{ value: '', label: t('warehouse.clearOption') }]),
    ...values.map((option) => ({ value: option, label: option })),
  ];
  return (
    <Select
      name={fieldName}
      items={items}
      value={value === '' ? null : value}
      onValueChange={(next) => onChange(next ?? '')}
    >
      <SelectTrigger
        id={id}
        className='w-full'
        aria-label={label}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      >
        <SelectValue
          placeholder={placeholder ?? t('warehouse.placeholders.select')}
        />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
