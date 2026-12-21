import { useTranslation } from '@nocobase/i18n/client';
import type { ReactElement } from 'react';
import { Link } from 'react-router';

export function WarehouseBreadcrumb({
  current,
}: {
  readonly current: 'list' | 'new' | 'detail';
}): ReactElement {
  const { t } = useTranslation();
  const separator = (
    <span aria-hidden='true' className='text-muted-foreground/60'>
      /
    </span>
  );
  return (
    <nav
      aria-label={t('warehouse.breadcrumb.label')}
      className='flex flex-wrap items-center gap-1.5 text-sm'
    >
      <Link
        className='text-muted-foreground hover:text-foreground'
        to='/portals/inventory'
      >
        {t('warehouse.breadcrumb.home')}
      </Link>
      {separator}
      <span className='text-muted-foreground'>
        {t('warehouse.breadcrumb.basicSettings')}
      </span>
      {separator}
      {current === 'list' ? (
        <span className='text-foreground'>
          {t('warehouse.breadcrumb.warehouses')}
        </span>
      ) : (
        <>
          <Link
            className='text-muted-foreground hover:text-foreground'
            to='/portals/inventory/warehouses'
          >
            {t('warehouse.breadcrumb.warehouses')}
          </Link>
          {separator}
          <span className='text-foreground'>
            {current === 'new'
              ? t('warehouse.newTitle')
              : t('warehouse.breadcrumb.detail')}
          </span>
        </>
      )}
    </nav>
  );
}
