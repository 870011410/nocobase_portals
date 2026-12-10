---
function: 销售门户
---

```json
[
  {
    "key": "sales-portal-open",
    "title": "成员打开销售门户总览",
    "expected": "销售门户总览页打开并显示客户、商机和商机阶段汇总区域。"
  },
  {
    "key": "sales-view-workspace",
    "title": "成员查看销售工作区数据",
    "expected": "有查看权限的成员能看到可访问的客户列表、商机列表及其客户关联信息。",
    "permission": true
  },
  {
    "key": "sales-filter-opportunity-stage",
    "title": "成员按商机阶段筛选列表",
    "expected": "选择一个商机阶段后，商机列表只显示该阶段的记录，再次选择全部阶段后恢复完整列表。"
  },
  {
    "key": "sales-create-customer",
    "title": "成员创建客户",
    "expected": "提交客户名称、公司和可选联系方式后，新客户出现在客户列表中并被选中。",
    "permission": true
  },
  {
    "key": "sales-create-opportunity",
    "title": "成员为客户创建商机",
    "expected": "为选中的客户提交商机标题和金额后，新商机以线索阶段出现在关联商机列表中。",
    "permission": true
  },
  {
    "key": "sales-record-follow-up",
    "title": "成员记录商机跟进",
    "expected": "提交跟进内容后，该内容带有记录时间并出现在当前商机的跟进列表中。",
    "permission": true
  },
  {
    "key": "sales-update-stage",
    "title": "成员更新商机阶段",
    "expected": "为当前商机选择新阶段并提交后，商机显示新的阶段，阶段汇总数量同步更新。",
    "permission": true
  },
  {
    "key": "sales-denied-without-view",
    "title": "无查看权限的成员访问销售门户",
    "expected": "没有销售门户查看权限的成员看不到工作区数据，并看到无权访问提示。",
    "permission": true
  },
  {
    "key": "sales-denied-create",
    "title": "仅有查看权限的成员创建销售记录",
    "expected": "没有创建权限的成员看不到创建表单，直接提交创建请求也会被拒绝。",
    "permission": true
  },
  {
    "key": "sales-denied-edit",
    "title": "没有编辑权限的成员更新商机",
    "expected": "没有编辑权限的成员不能使用阶段更新操作，直接更新请求也会被拒绝。",
    "permission": true
  }
]
```
