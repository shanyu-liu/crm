# 为所有列表页新增「导出 Excel」功能

## 目标
给项目所有业务列表页增加「导出 Excel」按钮，导出**当前筛选条件下的全部数据**（非仅当前页）+ **表格全部字段**（含被「列设置」隐藏的列）。

## 现状
- 已装依赖：`xlsx@0.18.5`、`file-saver@2.0.5`
- 已有工具：`src/utils/exportExcel.ts`（`exportRowsToExcel(fileName, columns, rows)`，`ExportColumn = {prop,label}`）
- Mock 分页用 `list.slice(start, start+pageSize)`，传大 `pageSize`（如 9999）即可拿全量
- 列表页结构不统一：部分用 `useColumnSettings`+`table-header`，部分只有筛选行

## 方案：工具增强 + 组合式封装 + 逐页接入

### 第 1 步：增强导出工具（`src/utils/exportExcel.ts`）
- `ExportColumn` 增加可选 `formatter?: (value, row) => string | number`，用于枚举转中文、数组转数量、tag 值转标签、嵌套对象取字段
- `exportRowsToExcel` 内应用 formatter（无则回退原值），保持向后兼容

### 第 2 步：新增组合式（`src/composables/useExcelExport.ts`）
封装「拉全量 → 导出 → loading/异常提示」：
```
useExcelExport({ fetchAll, columns, fileName })
  → { exporting, handleExport }
```
- `fetchAll`：各页传入的异步函数，用当前筛选参数 + 大 pageSize 调列表 API，返回行数组
- 无数据时 ElMessage 警告，异常时 ElMessage 报错，finally 复位 exporting

### 第 3 步：逐页接入（约 22 个业务列表页）
每页统一改动：
1. 定义 `EXPORT_COLUMNS`（覆盖表格全部字段，含隐藏列，带 formatter）
2. 用 `useExcelExport` 接入，`fetchAll` 复用现有筛选参数、pageSize 传 9999
3. `table-header` 区加「导出」按钮（`icon=Download`，默认次要按钮）；无 header 的页面补一个 header 容器

**接入清单（按模块分批，每批完成后过 code-reviewer）：**
- 批 1 · 招投标：bidding/list、bidding/material、bidding/assign-owner、bidding/fee
- 批 2 · 合同：contract/list、contract/approval、contract/archive
- 批 3 · 商机：opportunity/list、opportunity/crawler-audit、opportunity/invalid-pool、opportunity/sea-pool、opportunity/conflict
- 批 4 · 客户+爬虫：customer/archive、crawler-config
- 批 5 · 组织权限：organization/department（树，导出前拍平）、organization/position、organization/user、permission/menu（树，拍平）、permission/role
- 批 6 · 其他：system-config/dictionary（导出当前分类条目）、visit、task-scheduler

**不改造**（非列表/tab/表单/配置页）：auth/*、exception/*、index、workbench、两个 panorama、bidding/credit、contract/draft、opportunity/assign、task-scheduler/monitor

### 第 4 步：验证
- `npx vue-tsc --noEmit` 类型检查
- `npx vite build` 构建
- 每批调用 code-reviewer

## 交付顺序
先做第 1、2 步基础设施 + 批 1 打样验证模式跑通，再依次推进批 2-6。全程不启动 dev server。
