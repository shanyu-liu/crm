# 计划：配置驱动的动态表单引擎（画布=真实页面，编排结果真正生效）

## 目标（你选的双最大方案）
1. 编排画布不再是拼骨架，而是渲染**真实交互控件**，与业务页面像素级一致
2. 画布仍可编排：拖字段绑定、排序、配必填、配占列
3. 编排配置**真正驱动真实页面渲染**（改配置 → 业务页面跟着变）

## 核心矛盾与破解
真实页面（如 `CustomerInfoEdit`）是写死表单，且带业务逻辑（编码拼音自动生成、地区级联、部门→客户经理联动）。
纯字典配置只能表达"字段类型/顺序/必填/占列"，表达不了这些业务行为。
破解：建一套**共享动态渲染器 + 位置适配器**。渲染器吃配置出表单；适配器补数据源和字段行为。
真实页面和编排画布共用同一个渲染器——画布=design 模式，真实页面=runtime 模式。

## 架构（新增/改造）
1. `src/components/DynamicForm/DynamicFormRenderer.vue`（新增，核心）
   - props：`fields`(配置项) / `modelValue` / `mode: runtime|design` / `context`(数据源) / `labelWidth` / `gutter` / `linkageRules`
   - 渲染真实 `ElForm > ElRow > ElCol(span=colSpan) > ElFormItem > 动态控件`，分组用 `ElDivider`
   - design 模式：控件挂在临时预览模型上（可点、看着一样，不落库）+ 每个字段套拖拽手柄/移除/选中浮层
   - runtime 模式：真实可编辑、双向绑定、走校验
2. `src/components/DynamicForm/fieldWidgets.ts`（新增）
   - 字段类型 → 真实 Element Plus 控件的注册表（取代当前 disabled 的 `FieldTypePreview`）
   - select/radio/checkbox/cascader 选项来自 `context.optionsMap[dictCode]`（真实字典项）
3. `src/components/DynamicForm/adapters/customerBasicInfo.ts`（新增，试点适配器）
   - 提供数据源：地区树、部门树、客户经理、上级客户树、各下拉字典项
   - 提供字段行为钩子：简称→编码自动生成、部门→刷新客户经理
   - 提供 entity↔model 映射（回填/提交）
4. `field-layout/index.vue`（改造）
   - 画布区换成 `<DynamicFormRenderer mode="design">`，保留现有绑定/排序/必填/占列编辑逻辑
   - 移除上一轮临时拼的 ElForm 骨架和 FieldTypePreview 画布用法
5. `CustomerInfoEdit.vue`（改造，试点打通）
   - 拉取 customer/customer_detail/basic_info 的配置 → `<DynamicFormRenderer mode="runtime">` 驱动
   - 业务行为经适配器接入，submit 经适配器映射
6. Mock 种子（`dictionary.ts` + `dictionaryPlacement.ts`）
   - 把客户基本信息的真实字段补齐为字典定义+位置绑定，让配置反映真实页面全字段

## 全系统范围（用户已确认：24 个含表单子模块全部配置驱动生效）
全系统 9 菜单，约 24 个含可录入表单字段的子模块，逐一改为配置驱动。清单：
线索(录入/跟进)｜商机(基本/跟进/成本/阶段)｜招投标(基本/标书制作/开标结果/复盘/质疑/归属)｜资信库(基本/证照)｜材料库(材料)｜费用(费用/用章)｜合同(基本/金额周期)｜起拟(交付)｜客户(基本/需求/关键人)｜拜访(基本)

## 关键架构决策（保证不塌）
- **不推倒重写业务逻辑**：真实页面保持对外契约（submit()/@success/回填）不变，内部换宿主渲染
- **集中数据源提供器** `src/components/DynamicForm/dataSources.ts`：客户树/部门树/地区/客户经理/字典项等全系统共享数据源，一处提供多页复用，避免 24 套重逻辑
- **少数特殊行为钩子**：仅自动编码、依赖联动等特殊字段单独写钩子，其余靠"配置+集中数据源"驱动
- **逐页迁移**：改一个 → vue-tsc → code-reviewer → 过了再动下一个，系统全程可跑

## 执行顺序（贯穿本轮及后续若干轮）
- **F0 基座（本轮）**：架构 1/2/字段控件 + 画布 design 改造【已完成】
- **F1 目录与种子（本轮）**：PLACEMENT_CATALOG 扩到全系统 24 位置 + 各位置字段种子。做完编排页即覆盖所有页面、画布全真实、全可编排
- **F2 运行时基座（本轮）**：DynamicFormRuntime 宿主 + dataSources 集中数据源 + 客户基本信息作为参考样板端到端打通
- **F3~ 逐模块迁移**：客户→线索→商机→合同→招投标→资信/材料/费用→拜访，每模块一批，逐页改+验证+审查

## 诚实的风险与边界
- 带复杂业务逻辑的字段（自动编码、依赖联动、特殊数据源）必须逐位置写适配器，无法零成本全通用
- 本轮只保证「客户基本信息」端到端打通并作为样板；其它页面沿用模式但需各自适配器，属第三期
- 纯业务逻辑字段（非字典可配的）由适配器以自定义控件方式承载，不强行塞进字典模型
- 改造 `CustomerInfoEdit` 触及真实业务页面，属中风险：完成后跑 vue-tsc + code-reviewer，保证新增/编辑/回填/校验/提交行为不回退

## 验证
- `npx vue-tsc --noEmit`（退出码 0）
- code-reviewer 审查动态渲染器 + 画布改造 + 真实页面改造
- 逐条对照：画布观感=真实页面 / 画布仍可拖排配必填 / 改配置后客户基本信息页跟随变化 / 客户新增编辑提交不回退
