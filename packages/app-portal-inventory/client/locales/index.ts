import type { LocaleLoaders } from '@nocobase/i18n';

const overview: Record<string, string> = { 'en-US': 'Overview', 'zh-CN': '概览', 'zh-TW': '總覽', 'ja-JP': '概要', 'es-ES': 'Resumen', 'pt-BR': 'Visão geral', 'fr-FR': 'Vue d’ensemble', 'de-DE': 'Übersicht', 'vi-VN': 'Tổng quan', 'id-ID': 'Ringkasan' };
const warehouses: Record<string, string> = { 'en-US': 'Warehouses', 'zh-CN': '仓库管理', 'zh-TW': '倉庫管理', 'ja-JP': '倉庫管理', 'es-ES': 'Almacenes', 'pt-BR': 'Armazéns', 'fr-FR': 'Entrepôts', 'de-DE': 'Lager', 'vi-VN': 'Kho hàng', 'id-ID': 'Gudang' };
const en = { title: 'Warehouse management', description: 'Maintain warehouse details and availability.', new: 'New warehouse', edit: 'Edit', code: 'Code', name: 'Name', address: 'Address', manager: 'Manager', status: 'Status', enabled: 'Enabled', disabled: 'Disabled', enable: 'Enable', disable: 'Disable', search: 'Search warehouses', searchPlaceholder: 'Search by code or name', clear: 'Clear', cancel: 'Cancel', save: 'Save', loading: 'Loading warehouses…', loadError: 'Unable to load warehouses.', noResults: 'No results.', empty: 'No warehouses yet.', duplicate: 'This warehouse code already exists.', saveError: 'Unable to save the warehouse. Check the fields and try again.' };
const zh = { title: '仓库管理', description: '维护仓库档案并管理仓库状态。', new: '新建仓库', edit: '编辑', code: '仓库编码', name: '仓库名称', address: '地址', manager: '负责人', status: '状态', enabled: '启用', disabled: '停用', enable: '启用', disable: '停用', search: '搜索仓库', searchPlaceholder: '按编码或名称搜索', clear: '清空', cancel: '取消', save: '保存', loading: '正在加载仓库…', loadError: '仓库加载失败。', noResults: '没有匹配结果。', empty: '暂无仓库。', duplicate: '仓库编码已存在。', saveError: '保存失败，请检查填写内容后重试。' };
const locale = (key: string, text: Record<string, string>) => async () => ({ default: { overview: overview[key], warehouses: warehouses[key], warehouse: text } });
const locales: LocaleLoaders = {
  'en-US': locale('en-US', en), 'zh-CN': locale('zh-CN', zh), 'zh-TW': locale('zh-TW', en), 'ja-JP': locale('ja-JP', en), 'de-DE': locale('de-DE', en),
  'es-ES': locale('es-ES', en), 'fr-FR': locale('fr-FR', en), 'pt-BR': locale('pt-BR', en), 'vi-VN': locale('vi-VN', en), 'id-ID': locale('id-ID', en),
};
export default locales;
