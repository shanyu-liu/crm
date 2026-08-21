# 全系统「列表 ↔ 详情 ↔ 字段配置」字段一致性排查修复

## 触发问题

线索公海池列表显示「进入公海时间」而无「创建时间」，详情里同一字段却叫「创建时间」。根因不是字段集不同，而是**同一个 `createTime` 字段在不同页面被显示成不同名字**，造成"缺列"错觉。

## 已确认口径（用户拍板）

**「同名 + 详情覆盖列表」**，两条硬规则：

1. **同名**：同一实体内，同一个 `dictCode` 在「列表列 / 详情 / 字段配置」三处的展示名称与含义全系统统一。
2. **详情覆盖列表**：某页列表能看到的每个字段，其详情都必须体现（不出现"列表有、详情没有"）。

## 关键机制（已核实）

- 列表列 = `fieldPlacements.ts` 中 `xxx/list_column` 位置的 `roCol()` 定义，`columnLabel` 为表头。
- 详情 = `xxx_detail` / `basic_info` 位置的 `field` 定义，`title` 为标签；`DynamicDetail` 对纯文本字段**自动渲染**，标签/映射/派生字段需页面注入 `tagMaps`/`valueMaps`/`#detail:` 插槽。
- **字段配置勾选清单由列表列动态生成**（`useDynamicColumnSettings.syncColumns`）→ 所以「字段配置 ↔ 列表」天然一致，**无需单独改**。实际只需保证 ①同名 ②详情覆盖列表。
- 改动**集中在 `src/mock/dict/fieldPlacements.ts` 一个文件**；仅当详情新增"标签/派生"类字段时，才需给对应详情 `.vue` 补 `tagMaps`/插槽。mock 数据字段已齐全，不用改。

## 待你确认的规则细节（覆盖口径）

线索详情里 `validStatus`(有效性)/`converted`(转化状态)/`assignStatus`(分配状态) 目前**已在抽屉顶部用状态标签展示**，只是不在字段描述项里。全系统同类情况很多（各详情顶部都有状态标签）。所以"覆盖"有两种执行力度：

- **A. 语义覆盖（推荐）**：列表字段只要在详情任意位置（标签区/标题/描述项）体现即算覆盖。改动小、不破坏现有详情版式。只补详情**完全没有**的字段（如公海池列表的 `createTime`→详情本就有，实际要补的是各详情缺失的少量字段）。
- **B. 结构覆盖**：列表每个字段必须在详情**描述项**里出现。顶部标签也要额外补一份描述项，改动大、详情会出现重复展示。

> 我按 **A（语义覆盖）** 制定下方清单。若你要 B，告诉我，工作量翻倍。

## 分批改动清单

### 第 1 批：线索 clue（用户痛点，先做样板）
`fieldPlacements.ts` 内：
- `clue_sea/list_column`：`createTime` 表头 `进入公海时间`→`创建时间`（消除异名，与详情统一）。
- `clue_crawler_audit/list_column`：`createTime` 表头 `抓取时间`→`创建时间`；`customerName` 表头 `客户单位`→`客户名称`；`source` 表头 `来源平台`→`线索来源`（与其余三个列表 + 详情统一）。
- `clue_detail`：补 `auditStatus`(审核状态) 字段——爬虫审核列表有此列，详情当前无（语义也无）。需给 `ClueDetailDrawer.vue` 补 `tagMaps` 或 `#detail:auditStatus` 插槽（仅爬虫线索有值）。
- 其余 `validStatus/converted/assignStatus/customerUnitName/sourceRef` 详情已语义覆盖（顶部标签 / customerId 插槽 / source 插槽），不改。

### 第 2 批：商机 opportunity
- `opportunity_sea/list_column`：`createTime` 表头 `进入公海时间`→`创建时间`。
- `opportunity_pending/list_column`：`customerName` 表头 `客户单位`→`客户名称`（与列表/详情统一）。
- 详情 `basic_info` 覆盖检查：列表独有的 `stage/ownerName/creatorName/nextFollowTime/createTime/updateTime` 是否需补入详情——商机详情另有阶段/负责人展示区，判定为语义覆盖，逐项复核后定。

### 第 3 批：客户 / 合同 / 招投标 / 组织·权限·系统配置
- 逐模块跑同字段异名扫描 + 列表↔详情差集，只处理"同实体异名"与"详情真缺字段"，跳过"跨实体复用同码"的合理异名（如 `customer::name` 的项目/线索/合同/商机名称）。
- 合同详情 `basic_info` 存在两个空 `dictCode`（分节容器 ctGroup），排查时排除。

## 执行方式

1. 先完整做第 1 批线索模块，`npx vite build` + `vue-tsc` 验证通过，作为样板。
2. 样板确认后，第 2/3 批按模块并行推进（起 code-reviewer 后台审查，符合 config background 模式）。
3. 每批附全局异名扫描脚本复验（`F:\tmp\scan_naming.mjs`），确保无回归。

## 验证

- `cd . && npx vite build`（构建通过）
- `npx vue-tsc --noEmit`（类型通过）
- 重跑 `scan_naming.mjs`：确认"同实体异名"归零，仅剩"跨实体复用"合理项。

