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
const warehouses: Record<string, string> = {
  'en-US': 'Warehouses',
  'zh-CN': '仓库管理',
  'zh-TW': '倉庫管理',
  'ja-JP': '倉庫管理',
  'es-ES': 'Almacenes',
  'pt-BR': 'Armazéns',
  'fr-FR': 'Entrepôts',
  'de-DE': 'Lager',
  'vi-VN': 'Kho hàng',
  'id-ID': 'Gudang',
};
const en = {
  suppliers: 'Suppliers',
  addSupplier: 'Add supplier',
  supplierDetails: 'Supplier details',
  addWarehouse: 'Add warehouse',
  warehouseDetails: 'Warehouse details',
};
const zh = {
  suppliers: '供应商',
  addSupplier: '新增供应商',
  supplierDetails: '供应商详情',
  addWarehouse: '新增仓库',
  warehouseDetails: '仓库管理详情',
};
const locale = (key: string) => async () => ({
  default: {
    overview: overview[key],
    warehouses: warehouses[key],
    ...(key === 'zh-CN' ? zh : en),
  },
});
const locales: LocaleLoaders = {
  'en-US': locale('en-US'),
  'zh-CN': locale('zh-CN'),
  'zh-TW': locale('zh-TW'),
  'ja-JP': locale('ja-JP'),
  'de-DE': locale('de-DE'),
  'es-ES': locale('es-ES'),
  'fr-FR': locale('fr-FR'),
  'pt-BR': locale('pt-BR'),
  'vi-VN': locale('vi-VN'),
  'id-ID': locale('id-ID'),
};
export default locales;
