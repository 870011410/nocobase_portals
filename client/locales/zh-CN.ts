import fileUi from '../extensions/nocobase-file-component-ui/locales/zh-CN.js';
import type { AppResource } from './en-US.js';
import systemZhCN from './system/zh-CN.js';

const zhCN: AppResource = {
  // The template's own copy; see `./en-US.ts`.
  ...systemZhCN,
  ...fileUi,
  navigation: { ...systemZhCN.navigation, sales: '销售门户' },
  sales: {
    title: '销售工作台',
    description: '统一管理客户、商机和跟进记录。',
    refresh: '刷新',
    stageSummary: '商机阶段',
    customers: '客户',
    opportunities: '商机',
    followUps: '跟进记录',
    permission: {
      view: '查看所选范围内的销售记录。',
      create: '新增客户、商机和跟进记录。',
      edit: '更新商机阶段。',
    },
    name: '姓名',
    company: '公司',
    phone: '电话',
    email: '邮箱',
    addCustomer: '新增客户',
    opportunityTitle: '商机名称',
    amount: '金额',
    addOpportunity: '新增商机',
    unknownCustomer: '未知客户',
    followUpPlaceholder: '记录一次跟进',
    addFollowUp: '添加跟进',
    saved: '已保存',
    noAccess: '你没有查看销售记录的权限。',
    loading: '加载中…',
    loadError: '无法加载销售记录，请刷新重试。',
    saveError: '未能确认保存结果，请检查输入并用相同内容重试。',
    allStages: '全部阶段',
    noCustomers: '暂无客户。',
    noOpportunities: '暂无符合条件的商机。',
    noFollowUps: '暂无跟进记录。',
    relatedOpportunities: '关联商机',
    stage: '阶段',
    updateStage: '更新阶段',
    stages: {
      lead: '线索',
      qualified: '已确认',
      proposal: '方案',
      won: '赢单',
      lost: '输单',
    },
  },
};

export default zhCN;
