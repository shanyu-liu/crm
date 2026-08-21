# 四模块作废数据独立 Tab 承载

## 目标
线索、商机、合同、招投标四个模块，把「无效/作废/终止」的数据从主列表分离出来，用列表页顶部的独立 Tab 承载。作废区支持：查看详情、恢复/还原、导出 Excel（不做彻底删除）。

## 统一范式（四模块一致）
列表页顶部加 `ElTabs`（两个 Tab）：
- **Tab 1「进行中/有效」**（默认）：现有列表，过滤掉作废数据。
- **Tab 2「已作废」**：只显示作废数据；操作列 = 详情 / 恢复 / 操作日志；工具栏保留导出（按作废态过滤），去掉「新增」。

交互：切 Tab → 重置分页与筛选 → 重新拉列表（改传过滤参数）。

## 恢复落点（已定）
作废时把当前状态存入 `preVoidStatus`/`preVoidStage` 字段，恢复时还原到作废前状态（最符合"恢复=还原"预期）。线索沿用已有 restoreClue（回 validStatus=1，无需 preVoid 字段）。

## 各模块改动清单

### 1. 线索（最小，已有 voidClue/restoreClue/validStatus）
- `src/views/clue/list/index.vue`：加 Tab；有效 Tab 传 `validStatus=1`、作废 Tab 传 `validStatus=2`；作废 Tab 操作列只留详情/恢复/日志（隐藏转商机/标记无效）。
- `src/views/clue/list/exportConfig.ts`：`fetchAll` 补传 `validStatus`。
- mock 无需改（`filterClues` 已支持 validStatus）。

### 2. 商机（stage=8，现不可恢复）
- `src/api/opportunity.ts`：新增 `getVoidOpportunityList`、`restoreOpportunity`。
- `src/mock/opportunity.ts`：新增 `getVoidOpportunityListMock`(过滤 stage===8)、`restoreOpportunityMock`(还原 preVoidStage、清无效原因、放宽 stage===8 拦截)；作废(adjustStage→8)时记录 `preVoidStage`；`getOpportunityListMock` 保留 `stage!==8`。
- `src/mock/index.ts`：注册 GET void-list + POST restore 两条路由。
- `src/views/opportunity/list/index.vue`：加 Tab、作废 Tab 恢复按钮；作废 Tab 走 getVoidOpportunityList。
- `src/views/opportunity/list/exportConfig.ts`：作废 Tab 导出走作废接口。

### 3. 合同（改动最大，新增独立「已作废」态）
- `src/views/contract/list/constants.ts`：`STATUS_OPTIONS` + `statusTagMap` 增「已作废」；新增 `CONTRACT_VOID_REASON_OPTIONS`。
- `src/api/contract.ts`：`Contract` 加 `voidReason`/`voidReasonDesc`/`preVoidStatus`；新增 `voidContract`、`restoreContract`。
- `src/mock/contract.ts`：新增 `voidContractMock`/`restoreContractMock`；`getContractListMock` 默认排除「已作废」（除非显式传 status=已作废）。
- `src/mock/index.ts`：注册 2 条路由。
- `src/views/contract/list/index.vue`：加 Tab；操作列加「作废」按钮（弹抽屉填原因）；作废 Tab 加「恢复」。
- `src/views/contract/list/exportConfig.ts`：按 Tab 过滤。
- 若页面超 500 行，作废弹窗抽为独立子组件 `components/ContractVoidDrawer.vue`。

### 4. 招投标（已有「项目作废」态）
- `src/api/bidding.ts`：`Bidding` 加 `preVoidStatus`；新增 `restoreBidding`（包装 updateBidding）。
- `src/mock/bidding.ts`：`getBiddingListMock` 活跃 Tab 排除「项目作废」、作废 Tab 传 status=项目作废；作废时存 preVoidStatus、恢复还原。
- `src/mock/index.ts`：注册 restore 路由（若走独立函数）。
- `src/views/bidding/list/index.vue`：加 Tab、作废 Tab 恢复按钮。
- `src/views/bidding/list/exportConfig.ts`：按 Tab 过滤。

## 通用约定
- 恢复走二次确认（ElMessageBox），写操作日志（各模块已有 audit 埋点）。
- 作废 Tab 导出文件名带「-已作废」后缀。
- Tab 切换重置筛选 + 分页。
- 遵守单文件 ≤500 行、函数 ≤80 行；API 函数加 JSDoc。

## 验证
1. `npx vue-tsc --noEmit` 类型检查通过。
2. `npx vite build` 构建 exit 0。
3. 通过后按「风险+模块」分片并行起 code-reviewer 审查本轮改动文件。

## 改动规模
约 15-18 个文件（4 模块 × api/mock/view/export + mock/index + 常量 + 1 子组件）。
