# 全实体 ID 与创建/更新时间字段补齐

## 目标

所有业务实体(商机、招投标、客户、合同、拜访、爬虫等)及其关联子模块(待分配、爬虫审核、公海池、二次分配、冲突、信用等),在**列表**与**详情**中统一展示 ID、创建时间、更新时间。

## 已确认策略(用户答复)

- **ID**:所有列表/详情/全景页只要缺就补,无例外。
- **有业务专用时间字段的页面**(上传时间/转化时间/申请时间/冲突时间/发起-审批时间/抓取时间):保持现有时间呈现不变,**只补 ID**。
- **仅有通用创建时间、或完全无时间的普通列表/详情**:按「ID + 创建时间 + 更新时间」补齐。
- **数据层**:给追加型日志(商机跟进 mockFollows、提醒 mockReminders、关键人项目 mockKeyPersonProjects)补 updateTime 字段及生成逻辑;修复 mockChallenges 缺 updateTime。

## 一、数据层补齐(4 处)

| 文件 | 改动 |
|------|------|
| `src/mock/reminder.ts` | mockReminders 8 条补 updateTime(=createTime);`addReminderMock` 生成函数写入 updateTime |
| `src/mock/opportunity.ts` | mockFollows 7 条补 updateTime(=createTime) |
| `src/mock/customerKeyPerson.ts` | mockKeyPersonProjects 5 条补 createTime+updateTime;push 生成逻辑补写 |
| `src/mock/biddingReview.ts` | mockChallenges 基础 14 条补 updateTime,或补一段归一化(现只覆盖 mockReviews) |

> biddingFee 运行时已有归一化兜底、biddingMaterial 用业务字段(上传/审核时间),数据层不动。

## 二、列表页展示补齐

### A. 补「ID + 创建时间 + 更新时间」(普通列表)

| 列表 | 现状 | 补 |
|------|------|-----|
| `opportunity/pending-assign` | 有创建时间 | ID + 更新时间 |
| `opportunity/sea-pool` | 有创建时间 | ID + 更新时间 |
| `bidding/credit` → `BasicInfoTab.vue` | 有更新时间 | 信用ID + 创建时间 |

### B. 只补 ID(已有业务专用时间,时间列保持不变)

| 列表 | 已有业务时间 | 补 |
|------|------|-----|
| `opportunity/crawler-audit` | 抓取时间 | 商机ID |
| `opportunity/conflict` | 冲突时间 | 冲突记录ID |
| `bidding/assign-owner` | 转化时间 | 商机ID |
| `bidding/fee` | 申请时间 | 费用ID |
| `bidding/material` → `MaterialListPanel.vue` | 上传时间 | 材料ID |
| `contract/approval` | 发起/审批时间 | 合同ID(编号已有) |
| `contract/archive` | (编号) | 合同ID + 创建时间/更新时间(无业务时间,归 A 口径) |
| `crawler-config` | 抓取/更新时间 | 平台ID |

> `opportunity/assign` 是「地域分配规则配置」页,非实体列表 → 不动。

## 三、详情页展示补齐

参考已完整的 `OpportunityDetail.vue` 写法(`ElDescriptionsItem` 放在基本信息 `DetailSection` 内)。

| 详情组件 | 现状 | 补 |
|------|------|-----|
| `opportunity/.../CrawlerDetailDrawer.vue` | 仅抓取时间 | 商机ID + 更新时间 |
| `opportunity/.../SeaPoolDetailDrawer.vue` | 复用 OpportunityBasicInfo(无字段) | 在共享组件 `OpportunityBasicInfo.vue` 补 商机ID+创建时间+更新时间 |
| `crawler-config/.../PlatformDetailDrawer.vue` | 有创建/更新时间 | 平台ID |

> 已完整、无需改:OpportunityDetail、BiddingDetail、ContractDetail、CustomerDetailDrawer、VisitDetailDialog。

## 四、全景页(用户明确要求)

两页均为顶部 `customer-meta`/`meta-item` 摘要区,在其中加 meta-item。

| 页面 | 补 |
|------|-----|
| `customer-panorama/index.vue` | 客户ID + 创建时间 + 更新时间 |
| `contract-panorama/index.vue` | 合同ID + 创建时间 + 更新时间(编号已有) |

## 五、执行顺序与验证

1. 数据层 4 文件(先补数据,展示才有值)
2. 列表页(A 组 3 处 + B 组 8 处)
3. 详情组件(3 处,含共享 OpportunityBasicInfo)
4. 全景页(2 处)
5. **code-reviewer**:改动 > 8 文件,按模块并行分片后台审查(config=background)
6. **验证**:`npx vite build` + `npx vue-tsc --noEmit`,看到 exit 0 才报告完成

预计改动约 18-20 个文件。ID 列统一 `width` 较窄、`show-overflow-tooltip`;时间列 `width="160"`,与商机列表现有写法对齐。



