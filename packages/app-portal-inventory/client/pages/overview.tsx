import type { ReactElement } from 'react';
import { useTranslation } from '@nocobase/i18n/client';
import { PortalPage } from '@nocobase/app-plugin-multi-portal/client/page';
import { usePortal } from '@nocobase/app-plugin-multi-portal/client/layout';

export default function Page(): ReactElement | null {
  const { t } = useTranslation();
  const portal = usePortal()?.portal;
  if (!portal) return null;
  return <PortalPage portal={portal} title={t('overview')} />;
}
