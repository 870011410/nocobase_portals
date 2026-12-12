---
id: checklist-nocobase-portals
title: NocoBase 3 多门户本地开发环境 Checklist
asset_type: checklist
stage: 40-development
status: active
version: V0.1.0
owner: 待确认
source_type: manual
source_node_id: 无
imported_at: 2026-12-09
applies_to: nocobase_portals 本地开发环境搭建
reviewed_at:
notes: 按团队开发 Checklist 模板裁剪，仅覆盖本次本地环境创建与启动
---

# 团队开发 Checklist

## 基本信息

| 项目 | 内容 |
|---|---|
| 项目/仓库 | `nocobase_portals` |
| 需求名称 | 创建 NocoBase 3 多门户本地开发应用 |
| 需求来源 | 用户会话 2026-12-09 |
| 负责人 | 待确认 |
| 分支 | 未创建 |
| PRD 链接 | N/A |
| 开始日期 | 2026-12-09 |

## 当前状态

- 当前阶段：开发环境准备完成
- 下一阶段：按业务需求创建门户和页面
- 阻塞项：无
- 最近更新：2026-12-09

## 开发环境

- [x] 环境版本满足要求
  - 证据：Node `24.21.0`，pnpm `11.28.5`
- [x] 创建 NocoBase 3 `multi-portal` 项目
  - 证据：create-app 返回 `ok: true`，`dependenciesInstalled: true`
- [x] 配置 MySQL 数据库
  - 证据：MySQL `8.0.28`，目标库 `nocobase_portals` 初始化前为空，字符集 `utf8mb4`
- [x] 配置仅本机访问
  - 证据：`127.0.0.1`，固定端口 `13002`，`.env.local` 已忽略
- [x] 配置检查通过
  - 证据：`pnpm nocobase config check --json` 返回 `ok: true`，MySQL 连接状态 `ok`
- [x] 开发服务启动
  - 证据：`Local: http://127.0.0.1:13002/main/`
- [x] 页面和登录验证
  - 证据：首页 HTTP `200`，管理员登录 HTTP `200`，会话返回 `admin@nocobase.com` / `nocobase`
- [x] 多门户能力验证
  - 证据：`GET /main/api/portalCenter/portals` 返回 HTTP `200` 和空目录
- [x] 新增库存门户首页
  - 证据：`packages/app-portal-inventory` 已生成并注册，门户已安装；管理员从“我的门户”进入 `/main/portals/inventory`，页面返回 HTTP `200`，截图见 `.run/portal-center.png`、`.run/inventory-home.png`
  - 验证：`pnpm --filter @nocobase/app-portal-inventory check` 通过

## 外部节点

| 节点 | 状态 | 负责人/链接 | 备注 |
|---|---|---|---|
| 原型 | N/A |  | 本次仅创建开发环境 |
| 方案推演 | N/A |  | 本次仅创建开发环境 |
| 设计评审 | N/A |  | 本次仅创建开发环境 |
| 发布 | N/A |  | 本次仅创建开发环境 |
| 复盘 | N/A |  | 本次仅创建开发环境 |

## 阶段记录

| 日期 | 阶段 | 状态 | 证据或说明 |
|---|---|---|---|
| 2026-12-09 | 开发环境准备 | 完成 | 项目创建、MySQL 配置、启动和登录验证通过 |
| 2026-12-09 | 库存门户首页 | 完成 | 门户创建、注册、安装，管理员可从我的门户进入首页 |
