import { useTranslation } from '@nocobase/i18n/client';
import type { ReactElement } from 'react';
import { Link, useLocation } from 'react-router';

export type WarehouseBreadcrumbPage = 'list' | 'new' | 'detail';

/** 首页 / 基础设置 / 仓库管理, plus the record page when this is the detail or create page. */
export function WarehouseBreadcrumb({
  current,
}: {
  readonly current: WarehouseBreadcrumbPage;
}): ReactElement {
  const { t } = useTranslation();
  const location = useLocation();
  // The list's search, filters and page travel with the link back, so returning shows the same rows.
  const listSearch = current === 'list' ? '' : location.search;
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
        <span aria-current='page' className='text-foreground'>
          {t('warehouse.breadcrumb.warehouses')}
        </span>
      ) : (
        <>
          <Link
            className='text-muted-foreground hover:text-foreground'
            to={{
              pathname: '/portals/inventory/warehouses',
              search: listSearch,
            }}
          >
            {t('warehouse.breadcrumb.warehouses')}
          </Link>
          {separator}
          <span aria-current='page' className='text-foreground'>
            {current === 'new'
              ? t('warehouse.breadcrumb.new')
              : t('warehouse.breadcrumb.detail')}
          </span>
        </>
      )}
    </nav>
  );
}
