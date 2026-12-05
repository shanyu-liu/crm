# 招投标「标的性质」（新标/续标）+ 前期合同关联

## 已定调的业务口径

| # | 口径 | 来源 |
|---|------|------|
| 1 | 只有需要**重新走招标程序**的才立招投标项目；客户直接续签走合同侧（`contractFlow` 的 renew/extend），不在招投标模块记录 | 用户定调 |
| 2 | 投过但未中标、重新投同一个标 → 算**新标**（无在手业绩，本质二次获客） | 用户定调 |
| 3 | 续标凭据**只能是合同**一种类型（口径 2 排掉了「前期招投标项目」这个凭据类型） | 由 1+2 推导 |
| 4 | **严格挂库**：挂不上系统内合同的一律按新标算，不开人工填写例外档 | 采纳建议 |
| 5 | 断档时间窗默认 **12 个月**，可配置，超窗**软提示不硬拦** | 采纳建议 |
| 6 | 标的范围变化按「主要标的延续」从宽认定，差异写备注，不在字段层面细分 | 采纳建议 |

## 字段设计

`Bidding` 新增 5 字段：

| 字段 | 中文标签 | 类型 | 口径 |
|------|---------|------|------|
| `bidType` | 标的性质 | `string` | 新标 / 续标，必填，默认「新标」 |
| `originalContractId` | 原合同 | `number \| null` | 原合同主键，续标必填 |
| `originalContractName` | 原合同名称 | `string \| null` | **落快照**（合同名可编辑，反查会在改名后静默过期） |
| `originalContractCode` | 原合同编号 | `string` | **实时反查**（编号由纯函数派生且不可改，反查恒等于现值） |
| `originalContractExpiryDate` | 原合同到期日 | `string \| null` | **落快照**（合同续签/顺延会改 `expiryDate`，反查会让「立项时的断档判断」被事后改写） |

落快照的另一重收益：原合同**立项后被作废**（`status='已作废'`）时，名称与到期日快照仍在，续标这个历史事实不会被追溯性抹掉。写入时校验非作废态、写入后不再跟随——这是「立项时的既成事实」应有的行为。

**「原合同」这个措辞不是自造**：`RenewDialog.vue:5` / `ExtendDialog.vue:5` 已用它指同一语义（被延续的那份旧合同）。续标与续签是同一关系的两条路径（重新招标 vs 直接续签），共用叫法反而强化这层平行关系。

**命名雷区**：`Bidding.contractId` 已被占用（语义是「中标后关联的合同 / 业绩归档」）。原合同字段必须独立命名 —— 一个是投标结果的产出，一个是立项理由的来源，方向相反，不可复用也不可近似命名。

## 落地要点（按机制而非按文件）

### A. 条件显隐用引擎原生联动，不手写

`src/components/DynamicForm/linkageEngine.ts` 已支持 `hide`/`show`/`require`/`optional`。照 `dictionaryLinkage.ts` 里 `seedHideUnless` + `seedRequire` 的既有组合（标书审核处理那两条，规则 12-15）加种子规则：

- `bidType ≠ 续标` → hide 原合同三字段（源为空时同样命中，故初始即隐藏）
- `bidType = 续标` → require `originalContractId`

规则引用的是 **placementId** 而非 dictCode，需先定编排 id 再回填规则。

### B. `addBiddingMock` 必须显式写入新字段

`addBiddingMock` 逐字段组装、不 spread `data`，所以新字段必须显式列进去，否则表单提交的值在新建时被静默丢弃。

> **本节初版有误，已更正**：初版称 `bidderUnit`/`targetAmount` 存在「新建时被丢弃」的既有缺陷并计划顺带修掉。该结论出自一次过期读取——工作区里这两个字段本就已在 `addBiddingMock` 的组装列表中，不存在此缺陷，无需附带修复。落地时只加了本功能的字段。

### C. `originalContractName` 必须真派生

**既有缺陷**：`exportConfig.ts` 的 formatter 读 `row.contractName`，但 mock 层从未派生此键，导出恒走 `合同#${id}` 兜底。`originalContractName` 落快照 + `originalContractCode` 在读取时派生（落点：`withBiddingOwnerCode`，`src/mock/bidding.ts:1616` 那个浅拷贝函数），不重复这个坑。

### D. 校验 10/11 的承载方式

`scripts/check-field-consistency.ts`（接进 `npm run build`）13 条校验中：

- **校验 10**：编排 dictCode 必须是 `Bidding` 接口的数据键 → 5 字段都进接口即可
- **校验 11**：接口声明 + 页面访问 + 编排无承载 三者同时成立才报 → `originalContractId` 走 `aliases: { originalContractId: 'originalContractName' }`（`coveredKeysOf` 双向覆盖），`originalContractCode`/`originalContractExpiryDate` 各自编排承载
- **校验 12/13**：id 唯一 → 字段定义表用 **1199-1203**（现最大 1198），编排表用 **1841+**（现最大 1840）

两张表 id 空间独立，不可混算。

### E. 自动预填与演示样本

链路已通：合同到期线索（`sourceType=3`）→ 商机（`sourceRefType=3` + `sourceRefId`=合同主键，`src/api/opportunity.ts:151-158`）→ 立项。两个预填入口都要传：

- `src/views/bidding/pending-init/index.vue:247` `openCreate(row)` —— row 已是完整 Opportunity
- `src/views/bidding/list/index.vue:318` `openConvertForm()` —— 走 `getOpportunityDetail`

**缺演示样本**：`sourceRefType` 只在线索转商机时写入（`src/mock/clue.ts:949`），种子商机压根没这个字段。自动预填的代码会对但**跑不出来**。照 id=68 那条「线索转化商机」种子的形态，补一条 `sourceRefType=3` + `sourceRefId` 指向真实合同的种子商机。

### F. 系统配置单例

照 `contractExpiryClue.ts` 全套模板（api + mock + 配置页 + 路由 + 审计注册）新增「续标认定窗口（月）」：

- 服务端最终防线校验取值范围（防绕过前端写非法值使规则失效）
- `registerEntityFields` 注册审计字段中文名（未注册的 `diffFields` 会静默跳过 = 改了不记）
- 布尔字段必须给 `enumMaps`（否则日志记成 `true → false`）
- `registerAuditBaseline` 单例基线，时间用模块常量而非 `new Date()`
- `src/config/auditEntities.ts` 加实体注册（`check-audit-entries.ts` 六条校验会查入口数）

### G. 四处展示同步

列表列 / 筛选项 / 详情 / 导出：

- 列表列：`bidType` + `originalContractName` + `originalContractCode`（编号列紧随名称列，既有惯例）
- 筛选：`bidType` 下拉，`BiddingListParams` 加字段，mock `getBiddingListMock` 加过滤
- 详情：`BiddingDetail.vue` 的 `basic_info` 段加 `#detail:` 插槽（原合同可点击跳转）
- 导出：主表列跟随编排自动生效，只需加 `originalContractId` 的 formatter

**筛选↔导出参数漂移**：本页参数在两处各内联一份 —— `index.vue` 的 `fetchList()`（约 241 行）和 `exportConfig.ts` 的 `useBiddingExport()`（约 154 行），当前同构但物理独立。`bidType` 必须同时加进两处 + `BiddingFilterForm` 接口 + `BiddingListParams` 接口，漏一处导出就静默拿全量（本项目此类缺陷已有 7 处触点的前科）。

### H. 双层校验

- 前端：`BiddingInfoEdit.vue` 的 `submit()` —— 续标未挂合同拦下；引擎联动的 `require` 只管必填标记，业务规则（合同不能是作废态、断档软提示）需显式写
- mock 服务端：`addBiddingMock` / `updateBiddingMock` —— 续标必须挂 `originalContractId`、被引用合同存在且非作废态；选新标时清空 4 个 `original*` 字段防脏关联

### I. 冻结口径

已投标后（`SUBMITTED_STATUSES`）`bidType` 是否冻结：**冻结**。标的性质是立项时的事实判断，投标后再改会让续标率统计口径漂移。照 `updateBiddingMock` 现有 `delete patch.bidDeadline` 的形态处理。

## 验证

- `npx vue-tsc --noEmit` 零错误
- `npx tsx scripts/check-field-consistency.ts` 13 条全过
- `npx tsx scripts/check-audit-entries.ts` 六条全过
- `npx eslint` 零错误
- mock 层全挂 `@ts-nocheck`，静态检查查不出数据错 → 需 SSR 探针实跑验证：新建续标写入、编辑改性质清字段、服务端拦截、列表筛选、预填种子可命中
- 构建与启动由用户执行（No-Auto-Build）

## 不做

- 不改合同侧 `renewFlag`（虽有同类「纯人填不挂凭据」缺陷，超出本次范围）
- 不做续标率统计报表（本次只铺数据基础）
- 不改 `contractName` 那个既有导出缺陷（与本次字段无关，独立问题）

## 落地结果

19 个文件已改完，验证证据：

| 项目 | 结果 |
|------|------|
| `npx vue-tsc --noEmit` | EXIT=0 |
| `npx tsx scripts/check-field-consistency.ts` | EXIT=0，15 个实体池、18 个列表位置参与候选补齐 |
| `npx tsx scripts/check-audit-entries.ts` | EXIT=0，43 个实体已登记（42 有界面入口 + 1 显式豁免） |
| `npx eslint` | 4 个新文件零错误；改动文件的报错经逐行核对全在未触碰的行（CRLF 空行、既有单行 ElSelect 写法、`vue/no-deprecated-filter` 对 TS 联合类型的既有误报） |
| SSR 探针 | PASS=80 FAIL=0，覆盖种子/派生/写入/筛选/预填/规则单例/字段配置/审计八段 |
| 构建 | **未跑**（No-Auto-Build），由用户执行 |

探针的四组高价值断言做了故意破坏验证（各自确认变红再还原）：

1. 注释掉 `contract.ts` 的 `backfillBiddingOriginalContracts()` → 名称/到期日快照断言变红，证明 resolver 桥接真的在执行；同时编号断言仍绿，独立证明两条派生路径是分开的
2. `withBiddingOwnerCode` 里硬写 `originalContractCode: ''` → 列表与详情两侧编号断言同时变红，证明两条读路径都覆盖到
3. 注释掉冻结分支的 `delete patch.bidType` → 冻结不可变断言变红
4. `sourceRefType === 3` 判断前加 `false &&` → 两条预填断言变红

### 自查挖出并已修的两处

原合同候选的占位逻辑（`ensureOriginalContractOption`）有两个静态检查查不出的缺陷，都已修：

1. **占位绕过提交校验** —— 编辑态若已挂的原合同不在候选内（已作废/超出分页），会补一条占位保证下拉回显；但占位一旦混进候选，`submit()` 里「候选中找不到即视为不可用」这条判断就永远命中不到，作废合同能一路提交到服务端才被拦（退化成不友好的服务端报错）。修法：占位打 `stale: true`，且改为回查 `getContractDetail` 按真实状态定 `stale` —— 必须区分「已作废」与「只是超出候选分页」两种成因，否则超出分页的有效合同会被误拦，连改别的字段都提交不了。
2. **并发重复 unshift** —— `onMounted → loadOriginalContracts()` 与 `reload → onLoaded → ensureOriginalContractOption()` 是两条并发路径，都在 `await` 之前判过 `some()` 去重，于是同一条合同会被 unshift 两次。而 `find()` 只取首个命中、占位在最前，结果是**一份有效合同被 `submit()` 当作 `stale` 误拦**。修法：去重判断在 `await` 之后再做一次。

`gapHint` 的响应性另有一处疑点，读码后确认成立、无需改：`getModel()` 返回 `{ ...model }` 而 `model` 是 `reactive`，展开会逐键触发 proxy 追踪（新增键走 `ownKeys` 的 ITERATE_KEY），computed 依赖被正确收集。

### 遗留缺口

三个演示续标样本都停在结果之前（编标中/已立项），没有「已中标的续标」样本 —— 后续要做续标率统计时分子会是 0，届时需补一条中标态续标种子。
