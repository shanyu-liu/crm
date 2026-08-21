# 操作日志入口全系统统一

## 根因

埋点侧与入口侧各自演进，中间没有对齐机制：

| 侧 | 现状 |
|----|------|
| 埋点侧 `src/mock/` | 34 个 `entityType` 有 `recordAudit`/`recordUpdate` |
| 入口侧 `.vue` | 38 个文件手写 `OperationHistoryDrawer`，`historyVisible` ref 重复声明 35 次 |

每加一个模块要手写三件套（ref 状态 + 按钮 + 挂抽屉），靠记忆保证两侧对齐 → 必然漏。

## 现存缺口（已核实）

**A. 列表页有埋点无入口（4 处）**
- `views/customer/archive/index.vue` — customer 10 处埋点
- `views/opportunity/list/index.vue` — opportunity 21 处埋点
- `views/opportunity/pending-assign/index.vue`
- `views/contract/blank-draft-approval/index.vue` — blankDraftApproval 6 处埋点

**B. 有埋点但全系统零入口（5 个 entityType）**

| entityType | 宿主 | 可挂载 |
|-----------|------|--------|
| `bidDocMaking` | `bidding/list/components/BidDocumentTab.vue:20` 标书行操作区 | 是 |
| `bidDocReview` | 同上（审核记录区） | 是 |
| `biddingMaterialCategory` | `bidding/material/components/CategoryConfigTab.vue:29` 树节点操作区 | 是 |
| `clueFollow` | `clue/list/components/ClueDetailDrawer.vue:102` 跟进记录区块 | 是 |
| `entityConversion` | **无页面、无 API、无路由**，仅 mock 转换引擎内部调用 | **否** |

**C. 详情组件覆盖不齐** — 14 个详情/抽屉组件中 8 个有入口。

## 方案：注册表 + 引擎层注入 + 构建期守卫

### 第 1 层 — 唯一事实来源

新建 `src/config/auditEntities.ts`：

```ts
export interface AuditEntityMeta {
  /** 实体中文名，抽屉标题用 */
  label: string
  /** 是否在界面暴露入口 */
  exposed: boolean
  /** 豁免原因（exposed=false 时必填，守卫脚本读取） */
  exemptReason?: string
}

export const AUDIT_ENTITIES: Record<string, AuditEntityMeta> = {
  customer: { label: '客户', exposed: true },
  opportunity: { label: '商机', exposed: true },
  // ...34 个全部登记
  entityConversion: {
    label: '字段转换配置',
    exposed: false,
    exemptReason: '仅 mock 转换引擎内部调用，无页面/API/路由宿主'
  }
}
```

### 第 2 层 — 单例状态 + 单一按钮

新建 `src/composables/useAuditHistory.ts` — 模块级单例（对齐 `AnnotationOverlay` 全局挂载先例）：

```ts
const state = reactive({ open: false, entityType: '', entityId: null })
export function useAuditHistory() {
  return {
    state,
    /** 打开操作日志：entityType 必须已在 AUDIT_ENTITIES 登记 */
    openHistory(entityType: string, entityId: number | string) { ... }
  }
}
```

新建 `src/components/business/AuditLogButton/index.vue` — 按钮文案/样式/权限的唯一落点：

```vue
<AuditLogButton entity-type="customer" :entity-id="row.id" />
```

`App.vue` 挂一次 `<OperationHistoryDrawer />` 绑定单例，替代 38 处局部挂载。

### 第 3 层 — 构建期守卫

新建 `scripts/check-audit-entries.ts`（项目已有 `tsx` + `scripts/clean-dev.ts` 先例，无 vitest 依赖）。

三项断言，任一失败 `exit 1`：

1. **埋点 ⊆ 注册表** — 扫 `src/mock/**` 提取所有 `entityType`，未登记则报错（防新增模块漏登记）
2. **注册表 ⊆ 埋点** — 登记了但无埋点则报错（防僵尸配置）
3. **exposed:true ⇒ 有入口** — 扫 `src/views/**` 与 `src/components/**`，该 entityType 字符串无引用则报错（防「日志在写但查不到」复发）

挂到 `package.json`：
```json
"check:audit": "tsx scripts/check-audit-entries.ts",
"build": "npm run check:audit && vue-tsc --noEmit && vite build"
```

## 改动清单

### 阶段 1 — 基础设施（5 个新文件 + 2 个改动）
- 新建 `src/config/auditEntities.ts`（34 条登记）
- 新建 `src/composables/useAuditHistory.ts`
- 新建 `src/components/business/AuditLogButton/index.vue`
- 新建 `scripts/check-audit-entries.ts`
- 改 `src/components/OperationHistoryDrawer/index.vue` — 支持无 props 读单例（保留 props 兼容，迁移期双轨）
- 改 `src/App.vue` — 全局挂载抽屉
- 改 `package.json` — 接守卫

### 阶段 2 — 补真缺口（8 处）
- 4 个列表页 `#actions` 插槽插入 `<AuditLogButton>`
- `BidDocumentTab.vue` — 标书行 + 审核记录区各一处
- `CategoryConfigTab.vue` — 树节点操作区
- `ClueDetailDrawer.vue` — 跟进记录区块 `DetailSection #actions`

### 阶段 3 — 迁移既有 38 处去重
用 `<AuditLogButton>` 替换手写按钮，删除局部 ref 三件套与局部抽屉挂载。机械改动，按模块分批（线索/商机/合同/招投标/客户/系统配置/组织权限），每批独立可验。

## 口径（已确认）

- **双入口** — 列表行操作列 + 详情页信息块都有「操作日志」
- **子实体全补** — B 类 5 个中 4 个补入口；`entityConversion` 无宿主，注册表标 `exposed:false` + 原因，守卫豁免

## 验证

1. `npx tsx scripts/check-audit-entries.ts` — 三项断言全过
2. `npx vue-tsc --noEmit` — 0 错误
3. `npx vite build` — exit 0
4. 逐条核对：B 类 4 个新入口能打开抽屉并出日志；A 类 4 个列表页操作列出现按钮
5. 阶段 3 每批后 grep 确认无残留 `const historyVisible`

## 风险

- **全局单抽屉 vs 嵌套抽屉层级** — 抽屉挂在 App.vue 根层，从详情抽屉内触发时是同级而非嵌套，`:z-index="3000"` 已由 ElConfigProvider 统一，需实测详情抽屉内点击不被遮挡
- **阶段 3 改动面大（38 文件）** — 分批推进，每批过 tsc，不一次性提交
- 阶段 1+2 完成即解决用户可见问题；阶段 3 是去重，可独立排期

