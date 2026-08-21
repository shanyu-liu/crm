# 招投标立项分配 / 待立项页 —— 关联「立项名称 + 链接」

## 目标

让「招投标立项分配」页和「招投标待立项」页都能显示**立项名称**列，并可点击跳转到招投标列表对应项目详情，数据与招投标列表的立项项目完全打通（同一份 `biddingId`/`biddingName`）。

## 现状

- `Opportunity` 已有 `biddingId`（立项后回写的招投标项目 ID）；待立项页有「查看项目」按钮跳转，但**无立项名称列**；立项分配页**完全没有**关联展示与跳转。
- 缺 `biddingName` 字段：列表要展示名称文本，不能只靠 ID。
- 立项分配页当前只过滤「待分配/已分配」两态，已立项记录进不了列表（用户已确认：**纳入已立项三态**）。

## 改动清单（8 文件）

### 1. `src/api/opportunity.ts`
- `Opportunity` 接口在 `biddingId` 下新增：`biddingName?: string | null`（立项后回写的招投标项目名称，与 `biddingId` 配对，未立项为 null）。
- `getBiddingAssignList` 的 JSDoc/参数注释补充「含已立项态」。

### 2. `src/mock/opportunity.ts`
- `normalizeOpportunity`（约 1013-1017）：`if (opp.biddingName === undefined) opp.biddingName = null`。
- seed id=11 记录（约 328-332）：补 `biddingName: '中广核核电站辐射监测数据平台'`（对应 bidding 种子 #21）。
- `getBiddingAssignListMock`（约 1821-1824）：过滤态由 `待分配|已分配` 扩为 `待分配|已分配|已立项`。
- `markBiddingCreatedMock` 改签名 `(opportunityId, biddingId, biddingName)`：新增回写 `if (biddingName != null) opp.biddingName = biddingName`。

### 3. `src/mock/bidding.ts`
- `addBiddingMock` 的 `markBiddingCreatedMock(data.opportunityId, newBidding.id)` → 追加第三参 `newBidding.name`。

### 4. `src/mock/dict/fields/opportunityBidding.ts`
- PART_ASSIGN2 占位处新增字段定义：`{ id: 1053, dictCode: 'biddingName', dictName: '立项名称', ...loc('bidding','bidding_assign','assign_basic'), fieldType: 'text', status: 1, ... }`。

### 5. `src/mock/dict/fieldPlacements.ts`
- `BIDDING_ASSIGN_LIST`（list_column，约 2021-2029）：在 `biddingAssignStatus`(order 7) 后、`updateTime`(order 8) 前插入 `biddingName`「立项名称」列（center, minWidth 200），后续列 orderNum 顺延（updateTime→9）。id 用未占用值（如 1364，并把原 updateTime 的 1363 顺延或直接新增 1364 给 biddingName，updateTime 保持 1363 但 order 改 9）。
- `assign_basic`（详情位置，约 1742-1743）：`biddingAssignStatus` 后加 `biddingName` roCol（供详情/编排画布，order 顺延）。

### 6. `src/views/bidding/assign-owner/index.vue`
- 引入 `useRouter`。
- 状态筛选下拉加 `<ElOption label="已立项" value="已立项" />`。
- `#col:biddingAssignStatus` 插槽：已立项 → `success`（现为 已分配 success / 待分配 warning，改为 已立项/已分配 success、待分配 warning）。
- 新增 `#col:biddingName` 插槽：`row.biddingId != null` → 可点击链接（`ElButton link` 或 `<a>`）文本为 `row.biddingName`，点击 `router.push({ name:'BiddingList', query:{ detailId:String(row.biddingId) } })`；否则显示 `-`。
- 操作列：已立项行不再显示「改派」，改为「查看项目」（点击同上跳转）；待分配/已分配保持「指定立项人/改派」。

### 7. `src/views/bidding/pending-init/index.vue`
- 新增 `#col:biddingName` 插槽（逻辑同 assign-owner：有 biddingId 显示链接跳转，否则 `-`）；复用已有 `viewBidding`。

### 8. `src/views/bidding/shared/assignExportColumns.ts`
- `assignExportColumns` 在 `biddingAssignStatus` 后加 `{ prop: 'biddingName', label: '立项名称' }`。

## 关键约定 / 陷阱
- 名称 + 链接双字段（`biddingName` 文本 + `biddingId` 跳转键）成对回写，缺一不可。
- `markBiddingCreatedMock` 仅 `addBiddingMock` 一处调用，第三参可选、不传不覆盖，向后兼容。
- 立项分配页纳入已立项后，「已立项」态是终态：操作列不给改派，只给查看项目。
- 跳转复用招投标列表已有 `route.query.detailId` 消费逻辑（list/index.vue:391），route name = `BiddingList`。
- 列编排两页共用 `bidding_assign/list_column` 位置，改一处两页同时生效。

## 验证
- `cd F:/Crm && npx vue-tsc --noEmit`（类型检查，过滤既有 useExcelExport 断链）
- `npx vite build`
- code-reviewer 审查本轮改动文件（按 config.json mode）
