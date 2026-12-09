import type { ReactElement } from 'react';
import {
  PortalLayout,
  PortalSwitcher,
  usePortal,
  usePortalText,
} from '@nocobase/app-plugin-multi-portal/client/layout';
import { Logo } from './assets/logo.js';

/**
 * The portal's own frame. PortalLayout builds the sidebar from the routes' `navigation` in client/routes.ts and hides
 * the pages the user may not open; `navigation='top'` puts the links in the header instead, and `sidebar` or
 * `topNav` replaces them. It also renders the header actions the application shares (`headerActions`: all by
 * default, `{ include }`, `{ exclude }` or `false`), the account menu and the matched page.
 */
export default function Layout(): ReactElement | null {
  const portal = usePortal()?.portal;
  const { title } = usePortalText(portal);
  if (!portal) return null;
  return (
    <PortalLayout logo={<Logo title={title} />} switcher={<PortalSwitcher />} />
  );
}
