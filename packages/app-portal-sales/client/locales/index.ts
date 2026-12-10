import type { LocaleLoaders } from '@nocobase/i18n';
const locales: LocaleLoaders = {
  'en-US': async () => ({ default: { overview: 'Overview' } }),
  'zh-CN': async () => ({ default: { overview: '概览' } }),
};
export default locales;
