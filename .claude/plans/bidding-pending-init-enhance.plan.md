# 招投标待立项页增强：操作日志统一 + 立项状态区分 + 关联可见

## 背景
用户三点反馈（承接已交付的「招投标待立项」页）：
1. 「分配说明」按钮不统一，应与全系统一致改为「操作日志」，且上游「招投标立项分配」页一并统一。
2. 待立项页要区分任务「是否已立项」——建项目后不再消失，保留并标记「已立项」。
3. 商机与转化出的招投标项目要「关联可见」，可在三处看到并跳转。

## 三点决策（已与用户确认）
- 立项后：**保留该行并标记「已立项」**（不再从列表消失），状态列区分 + 可筛选。
- 操作日志统一：**待立项页 + 立项分配页一起改**。
- 关联可见位置：**①待立项页已立项行→跳项目 ②商机详情展示关联项目 ③招投标项目详情展示来源商机（已存在，仅核实）**。

## 现状要点（已核查）
- 立项分配 `assignBiddingOwnerMock` / 建项目回写 `markBiddingCreatedMock` **均未埋 opportunity 审计点**；「分配说明」现读独立的 `mockBiddingAssignRecords`，与全系统「操作日志」(auditLog) 不是同一套。
- 商机已有完整 `opportunity` 审计体系 + `OperationHistoryDrawer(entity-type/entity-id)` 多页在用。
- 招投标项目详情 `BiddingDetail` 已有「查看来源商机」入口（无需改）。
- 数据层 `bidding.opportunityId` 已关联，但缺「商机→招投标项目」正向可见/跳转。

## 实施方案（7 个文件）

### 数据模型
- `Opportunity` 增加 `biddingId?: number | null`（转化出的招投标项目 ID，驱动需求3前两处关联）。

### API 层 — src/api/opportunity.ts
- 回退先前给 `getBiddingAssignList` 加的 `assigneeId` 参数（改由独立接口承载，保持立项分配接口职责单一）。
- 新增 `getBiddingPendingInitList(params: { name?; customerName?; biddingAssignStatus?; assigneeId? })`：待立项页专用，返回当前登录人的「已分配 + 已立项」商机。JSDoc 标注真实后端应从会话解析登录人。
- `Opportunity` 接口补 `biddingId`。

### Mock 层
- src/mock/opportunity.ts
  - 回退 `getBiddingAssignListMock` 的 `assigneeId` 分支。
  - 新增 `getBiddingPendingInitListMock`：`stage===4 && biddingAssigneeId===assigneeId && biddingAssignStatus ∈ [已分配, 已立项]`，支持 name/customerName/状态筛选。
  - `assignBiddingOwnerMock` 补 `recordAudit({entityType:'opportunity', action:'assign', summary:'指定/改派立项负责人：X（分配说明：…）'})`。
  - `markBiddingCreatedMock(opportunityId, biddingId)`：回写 `opp.biddingId` + `recordAudit({action:'action', summary:'已创建招投标项目并立项（关联项目：…）'})`。
  - `addMock`/演示数据补 `biddingId` 默认 `null`。
- src/mock/bidding.ts：`addBiddingMock` 调用改为 `markBiddingCreatedMock(data.opportunityId, newBidding.id)`。
- src/mock/index.ts：注册 `GET /admin/crm/opportunity/bidding-pending-init/list`。

### 视图层
- src/views/bidding/pending-init/index.vue
  - 改用 `getBiddingPendingInitList`；`buildQuery` 支持立项状态筛选。
  - 状态列插槽按行值显示：已分配 warning / 已立项 success（去掉固定「已分配」）。
  - 筛选区加「立项状态」下拉（全部 / 已分配 / 已立项）。
  - 操作列：查看详情 ｜ 已分配→「创建招投标项目」/ 已立项→「查看项目」(跳 `BiddingList?detailId=biddingId`) ｜ 「操作日志」。
  - 「分配说明」抽屉 → `OperationHistoryDrawer entity-type="opportunity" :entity-id=行id`。
- src/views/bidding/assign-owner/index.vue
  - 「分配历史」按钮 → 「操作日志」+ `OperationHistoryDrawer(opportunity)`；移除本页 ElTimeline 历史抽屉。
  - 导出明细（分配历史 sheet）保留（数据快照，`getBiddingAssignHistory` 仍用于导出）。
- src/views/opportunity/list/components/OpportunityDetail.vue
  - 增加「关联招投标项目」展示项，`opp.biddingId` 存在时可点击跳 `BiddingList?detailId=biddingId`。

### 核实不改
- BiddingDetail「查看来源商机」按钮工作正常。

## 验证
- `npx eslint`（改动文件）、`npx vue-tsc --noEmit`、`npx vite build` 全部 exit 0。
- 逐条对照三点需求 + 演示数据链路（admin 登录待立项页有「已分配」，建项目后变「已立项」且可跳转，操作日志含分配+立项两条）。
- 改动后按 background 模式起 code-reviewer 分片审查。

## 影响面/风险
- 待立项页语义从「未立项队列」变为「本人立项任务全景（含已立项）」——符合用户意图。
- 两页操作日志内容依赖新埋的审计点，历史数据（种子）无这两条审计记录属正常。
- 导出明细仍保留分配历史数据，与页面按钮改名不冲突。
