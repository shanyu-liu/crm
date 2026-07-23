# 招投标模块字段重构方案（待审批）

纯 mock 前端改造，一次性改完 6 个模块 + 状态字段重构。用户已确认：范围只这 6 个模块、状态重构本轮一起做、一次性全部改完。

---

## 模块 1：状态字段重构（最伤筋动骨，先做，其余模块依赖它）

**目标**：废除双字段 `stage`(1-6) + `result`(1-4)，改为单字段 `status`（字符串七值）：
`待立项 / 编标中 / 审核中 / 已投标 / 已中标 / 已废标 / 已流标`。「未中标」并入「已流标」（靠开标结果模块字段区分我方未中标 vs 招标方流标）。

**新增集中常量文件** `src/views/bidding/list/constants.ts`：导出 `STATUS_OPTIONS`、`statusTagMap`（消除现有三处本地重复）。列表页/详情页/编辑表单统一 import。

**数据迁移映射**（mock 种子数据逐条改写）：
- stage=1 → `待立项`
- stage=2 → `编标中`
- stage=3, result=null/3 → `已投标`
- stage=4/5, result=1 → `已中标`
- stage=4/5, result=2 → `已流标`
- stage=4/5, result=4 → `已废标`
- stage=4/5, result=3 → `已投标`
- stage=6（已合并）→ 新增独立布尔 `merged: true`（合并态从状态维度剥离，不占 status 值）

**改动点**（精确坐标见记忆）：
- `api/bidding.ts`：Bidding 接口 `stage`/`result` → `status: string` + `merged: boolean`；BiddingListParams 同步。
- `mock/bidding.ts`：enumMaps 改（@41-42）；30+ 条种子数据 stage/result → status（逐条）；getBiddingListMock 过滤 merged（@1618/1623-1625）；addBiddingMock 初始 `待立项`（@1657）；updateBiddingMock frozen 判定改为 status∈{已投标,已中标,已废标,已流标}（@1690）；deleteBiddingMock 判定改为 status==='已中标' && 有合同（@1709）；mergeBiddingsMock 改 merged=true（@1733）；registerResultMock 改写 status（@1929）；submitAttributionMock（@1966）。
- `list/index.vue`：删 STAGE_OPTIONS/RESULT_OPTIONS/stageTagMap/resultTagMap，改用常量文件；筛选合并为单个 status 下拉；列合并为「投标状态」单列。
- `BiddingDetail.vue`：stageTagMap/resultTagMap → statusTagMap；canRegister/showAttribution 依 status 重判。
- `BiddingInfoEdit.vue`：STAGE_OPTIONS→常量；状态下拉绑 status。

⚠️ 商机模块的同名 STAGE_OPTIONS/stageTagMap（`@/api/opportunity`）取值不同，**不动**。

---

## 模块 2：基础信息（decisions 2+3）

**移除 4 字段**（表单 + 详情 + 接口 + mock）：`bondAmount` 保证金、`agentFee` 招标代理费、`bidRequirement` 投标要求、`scoreRule` 评分规则。
- `BiddingInfoEdit.vue`：删表单项 @59-94、initialForm @158-161、fillForm @222-225、applyPrefill 里 bidRequirement @196。
- `BiddingDetail.vue`：删详情项（含招标代理费 @49）。
- `api/bidding.ts`、`mock/bidding.ts`：删字段 + 种子数据。

**新增 8 字段**：关联招标公告 `announcementId`、客户大类 `customerCategory`、项目类型 `projectType`（下拉：人力资源服务/工程劳务分包/其他）、项目所在区域 `region`、招标公告发布时间 `announceTime`（日期）、市场负责人 `marketOwner`、废标/流标原因 `failReason`（文本）、关联合同ID `contractId`。
- 表单加对应 ElFormItem；接口加字段；mock 种子补默认值（可空）。

---

## 模块 3：费用

**费用类型枚举改名**（2 项）：`招标文件费→投标报名费`、`招标代理费→投标代理费`（投标保证金/履约保证金不变）。改动点：
- `mock/biddingFee.ts`：种子数据 feeType 多处（@56/76/136/156/176/256/296/336/476/496/556/576/616）+ 模板数组 @1042。
- `views/bidding/fee/index.vue` FEE_TYPES@176、`FeeForm.vue` FEE_TYPES@132。
- `api/biddingFee.ts` 注释@10。
- 关联历史数据：`mock/reminder.ts`@42、`mock/auditSeed.ts`@213-214（改文案，或保留历史原样——建议改以保持一致）。

**费用状态枚举重定义**：现 `待缴纳/已缴纳/待回款/已回款/已核销`(5) → `已缴纳/履约中/已申请延期/已回款/已核销/已逾期`(6)。迁移：待缴纳→已缴纳、待回款→已回款（保守映射）。改动点：
- `mock/biddingFee.ts` 种子 status 多处 + 模板@1044 + addFeeMock 默认@1100。
- `index.vue` FEE_STATUS@177 + feeStatusTag@185-194（重做色值）。
- `FeeForm.vue` FEE_STATUS@133 + 默认@165。
- `BiddingDetail.vue` feeStatusTag@341-347。

**延期子表状态改名**：`通过/驳回→已通过/已驳回`（待审核不变）。改动点：
- `mock/biddingFee.ts` mockExtensions status 多处（@639/651/663/675…）。
- `ExtensionDialog.vue` statusTag@82-84。

**费用主表加字段** `updateTime`（现仅 createTime）：接口 + mock 种子 + updateFeeMock 写入。

**用印(Seal)**：截图未覆盖，本次不改（保持 审批中/已通过/已驳回）。

---

## 模块 4：开标质疑（几乎不动）

6 字段全对齐（content/submitTime/replyDeadline/replyContent/reviewer/status）。审核状态沿用 待审核/已回复/已关闭。**无需字段改动**，仅在状态重构后确认 ReviewTab 内引用不受影响。

---

## 模块 5：投标复盘（小扩展）

`api/biddingReview.ts` BiddingReview 接口 + `mock/biddingReview.ts` mockReviews + `ReviewForm.vue` 表单：
- **新增 4 字段**：`resultId`（关联开标结果ID，外键）、`reviewer`（评审人，下拉系统用户）、`reviewComment`（评审意见，文本）、`updateTime`（主表补齐）。
- **改进措施子表** `ImprovementItem` 加 `status`（完成状态，下拉：未开始/进行中/已完成），ReviewForm 子表@100-132 加列。
- 复盘类型/复盘状态枚举沿用现状。ReviewForm 表单补上接口已有但未渲染的字段（participants/startDate/actualEndDate/projectSummary/reportFile/remark）视需要，按截图对齐。

<!-- PLACEHOLDER-BIDFILE -->

