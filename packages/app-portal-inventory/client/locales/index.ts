import type { LocaleLoaders } from '@nocobase/i18n';
const overview: Record<string, string> = {
  'en-US': 'Overview',
  'zh-CN': '概览',
  'zh-TW': '總覽',
  'ja-JP': '概要',
  'es-ES': 'Resumen',
  'pt-BR': 'Visão geral',
  'fr-FR': 'Vue d’ensemble',
  'de-DE': 'Übersicht',
  'vi-VN': 'Tổng quan',
  'id-ID': 'Ringkasan',
};
const locales: LocaleLoaders = {
  'en-US': async () => ({ default: { overview: overview['en-US'] } }),
  'zh-CN': async () => ({ default: { overview: overview['zh-CN'] } }),
  'zh-TW': async () => ({ default: { overview: overview['zh-TW'] } }),
  'ja-JP': async () => ({ default: { overview: overview['ja-JP'] } }),
  'de-DE': async () => ({ default: { overview: overview['de-DE'] } }),
  'es-ES': async () => ({ default: { overview: overview['es-ES'] } }),
  'fr-FR': async () => ({ default: { overview: overview['fr-FR'] } }),
  'pt-BR': async () => ({ default: { overview: overview['pt-BR'] } }),
  'vi-VN': async () => ({ default: { overview: overview['vi-VN'] } }),
  'id-ID': async () => ({ default: { overview: overview['id-ID'] } }),
};
export default locales;
