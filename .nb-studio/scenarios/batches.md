---
function: 批次管理
---

```json
[
  {
    "key": "batches-create-from-manual-lot",
    "title": "操作员手工保存生产批号并建出批次",
    "expected": "批次详情显示系统生成的 BTX 批号，以及生产批号、采购单号、行号、供应商简称、SKU 和数量。"
  },
  {
    "key": "batches-duplicate-production-no",
    "title": "同一生产批号再次建批",
    "expected": "页面提示该生产批号已有批次，批次列表里这一生产批号仍只有一条批次。"
  },
  {
    "key": "batches-trace-by-production-no",
    "title": "只记得生产批号时按生产批号找回批次",
    "expected": "批次列表按生产批号精确查询后显示原 BTX 批号，并可打开详情查看采购来源。"
  },
  {
    "key": "batches-maintain-fba-warehouse-packaging",
    "title": "维护批次的 FBA、仓库与包装信息",
    "expected": "保存后重新打开批次，七项值仍显示上次保存的内容；清空后显示为空。"
  },
  {
    "key": "batches-reject-invalid-values",
    "title": "提交不合规的装箱与重量数值",
    "expected": "页面指出具体字段的错误，整单不保存，重新打开仍显示上次成功保存的内容。"
  },
  {
    "key": "batches-maintain-with-unavailable-warehouse",
    "title": "批次引用的仓库停用或无权查看时维护其他信息",
    "expected": "仍可保存 FNSKU 等其余六项，重新打开显示新值，要货仓库显示为已停用或不可用。"
  },
  {
    "key": "batches-permission-and-source-scope",
    "title": "不同权限的用户建批与查看批次",
    "expected": "建批候选只列出自己可建批的来源；越权提交被拒绝；没有批次查看权的人看不到批号与采购信息。",
    "permission": true
  },
  {
    "key": "batches-choose-warehouse-options",
    "title": "在批次详情里按编码或名称选择要货仓库",
    "expected": "仓库选项只出现可见且启用的仓库，翻到第二页也能选中；历史上已停用的仓库仍按权限显示为不可用。"
  },
  {
    "key": "batches-list-paging",
    "title": "浏览批次列表的后续页",
    "expected": "下一页显示后面的批次，回到上一页显示原来的那一页，末页的下一页不可点击。"
  }
]
```
