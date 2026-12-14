<!-- 配置驱动的动态表单渲染器：吃「位置字段配置」渲染真实 ElForm 表单，
     runtime 态供真实业务页面录入（双向绑定+校验），design 态供编排画布预览（可拖拽/排序/选中/移除）。
     两态共用同一套模板与控件，确保画布与真实页面像素级一致。 -->
<template>
  <ElForm
    ref="formRef"
    :model="activeModel"
    :label-width="resolvedLabelWidth"
    :label-position="labelPosition"
    :class="['dynamic-form', { 'dynamic-form--design': isDesign }]"
    @submit.prevent
  >
    <VueDraggable
      v-model="innerFields"
      :group="group as any"
      :disabled="!isDesign"
      :animation="180"
      item-key="id"
      handle=".drag-handle"
      class="dynamic-grid"
      :style="{ margin: `0 -${gutter / 2}px` }"
      @add="emit('add', $event)"
      @update="emit('sort')"
    >
      <div
        v-for="row in fields"
        :key="row.id ?? row.dictCode"
        class="dynamic-node"
        :class="{
          'dynamic-node--group': isContainer(row),
          'dynamic-node--active': isDesign && row.id === selectedId,
          'dynamic-node--disabled': isDesign && !isContainer(row) && row.dictStatus !== 1
        }"
        :style="nodeStyle(row)"
        @click="onSelect(row)"
      >
        <!-- design 态浮层操作：拖拽手柄 + 移除 -->
        <template v-if="isDesign">
          <ElIcon class="drag-handle" title="拖动排序"><Rank /></ElIcon>
          <ElIcon class="remove-icon" title="移除" @click.stop="emit('remove', row)">
            <Delete />
          </ElIcon>
        </template>

        <!-- 容器节点：分节标题。样式走全局 .form-section-title（见 app.scss），
             与各页硬编码的分区标题同一基线——同一个「合同基本信息」在配置渲染与
             硬编码两条路径下必须长得一样 -->
        <h3 v-if="isContainer(row)" class="form-section-title">
          {{ row.title || '分组标题' }}
        </h3>

        <!-- 字段节点：真实 ElFormItem + 动态控件 -->
        <ElFormItem
          v-else
          :label="row.dictName"
          :prop="fieldKey(row)"
          :required="row.required === 1 && !isReadonly(row)"
          :rules="ruleFor(row)"
        >
          <!-- 标签逃生舱：页面可对特定字段自定义标签（如标签后附释义提示），design 态不启用；插槽名按数据键 -->
          <template v-if="!isDesign && $slots[`label:${fieldKey(row)}`]" #label>
            <slot :name="`label:${fieldKey(row)}`" :row="row" />
          </template>
          <!-- 逃生舱：页面可对特定字段提供自定义控件（联动/特殊交互），design 态不启用，仍走通用控件；
               字段权限只读的字段不走逃生舱（页面自定义控件不认只读），统一用禁用的通用控件展示 -->
          <slot
            v-if="!isDesign && !isReadonly(row) && $slots[`field:${fieldKey(row)}`]"
            :name="`field:${fieldKey(row)}`"
            :row="row"
            :value="activeModel[fieldKey(row)]"
            :model="activeModel"
            :set="(v: unknown) => onInput(row, v)"
            :context="context"
          />
          <DynamicFieldControl
            v-else
            :field-type="row.fieldType"
            :dict-code="row.dictCode"
            :data-key="fieldKey(row)"
            :model-value="activeModel[fieldKey(row)]"
            :placeholder="row.placeholder"
            :searchable="row.searchable"
            :file-formats="row.fileFormats"
            :context="context"
            :disabled="isReadonly(row) || disabledCodes.includes(fieldKey(row))"
            @update:model-value="onInput(row, $event)"
          />
          <ElTag
            v-if="isDesign && row.dictStatus !== 1"
            size="small"
            type="info"
            disable-transitions
            class="disabled-tag"
          >
            定义已停用
          </ElTag>
        </ElFormItem>
      </div>

      <template #footer>
        <ElEmpty
          v-if="isDesign && !fields.length"
          :image-size="90"
          description="从左侧已有字段拖入，即可绑定到此位置"
        />
      </template>
    </VueDraggable>
    <slot v-if="!isDesign" name="after-fields" />
  </ElForm>
</template>

<script setup lang="ts">
  import { ref, reactive, computed } from 'vue'
  import { VueDraggable } from 'vue-draggable-plus'
  import { Rank, Delete } from '@element-plus/icons-vue'
  import type { FormInstance, FormItemRule } from 'element-plus'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { REGEX_PRESETS } from '@/api/dictionary'
  import DynamicFieldControl, { type FieldControlContext } from './DynamicFieldControl.vue'
  import { fieldKey } from './fieldKey'

  defineOptions({ name: 'DynamicFormRenderer' })

  const props = withDefaults(
    defineProps<{
      /** 位置字段配置（含字段与分组容器节点） */
      fields: PlacementFieldItem[]
      /** runtime 态的表单数据模型（按数据键 fieldKey 存值），design 态忽略 */
      model?: Record<string, unknown>
      /** 渲染模式：runtime 真实录入 / design 画布预览 */
      mode?: 'runtime' | 'design'
      /** 控件数据源（选项/树），由适配器注入 */
      context?: FieldControlContext
      /** runtime 态不可编辑的字段数据键 fieldKey */
      disabledCodes?: string[]
      /** 标签宽度 */
      labelWidth?: string
      /** 标签位置（不设=Element 默认 right；顶部布局传 'top'） */
      labelPosition?: 'left' | 'right' | 'top'
      /** 栅格列间距 */
      gutter?: number
      /** design 态当前选中节点 id */
      selectedId?: number | null
      /** design 态拖拽分组配置 */
      group?: Record<string, unknown>
    }>(),
    {
      model: () => ({}),
      mode: 'runtime',
      context: () => ({}),
      disabledCodes: () => [],
      labelWidth: '120px',
      gutter: 16,
      selectedId: null,
      group: () => ({ name: 'form-widget', pull: false, put: true })
    }
  )

  const emit = defineEmits<{
    (e: 'update:fields', v: PlacementFieldItem[]): void
    (e: 'add', payload: { newIndex?: number }): void
    (e: 'sort'): void
    (e: 'select', row: PlacementFieldItem): void
    (e: 'remove', row: PlacementFieldItem): void
    (e: 'field-change', dictCode: string, value: unknown): void
  }>()

  const formRef = ref<FormInstance>()
  // design 态用的临时预览模型（不落库，仅供控件呈现真实交互形态）
  const previewModel = reactive<Record<string, unknown>>({})
  const isDesign = computed(() => props.mode === 'design')

  /** 标签宽度经验参数（14px 字号）：中文/全角单字宽、其余字符宽、星号冒号内边距余量、自适应上限 */
  const LABEL_CJK_PX = 15
  const LABEL_ASCII_PX = 8
  const LABEL_PADDING = 26
  const LABEL_MAX = 200
  // 中日韩统一表意文字 + 全角字符，按 CJK 单字宽度计
  // 转义写法：源码里直接写 U+FFFF 非字符会让 eslint 解析失败、整个文件不被 lint
  const CJK_RE = new RegExp('[\\u4e00-\\u9fff\\uff00-\\uffef]')

  /** 估算标签像素宽度：中文/全角约 15px，其余约 8px */
  function measureLabel(text: string): number {
    let px = 0
    for (const ch of text) {
      px += CJK_RE.test(ch) ? LABEL_CJK_PX : LABEL_ASCII_PX
    }
    return px
  }

  /**
   * 自适应标签宽度：取「页面传入值」与「最长标签内容宽度」的较大者。
   * 各页常按最短标签随手填死 label-width（如 90px），装不下长中文标签就折行错位；
   * 这里按真实字段标签自动撑开，clamp 上限防止极端标签把表单挤变形。
   * top 布局标签在上方、auto 交给 Element Plus 自动对齐，两者宽度无意义，直接透传原值。
   */
  const resolvedLabelWidth = computed(() => {
    if (props.labelPosition === 'top' || props.labelWidth === 'auto') return props.labelWidth
    // 解析传入值为像素基线（非法值按 0 起算）
    const base = Number.parseInt(props.labelWidth || '', 10)
    const baseline = Number.isNaN(base) ? 0 : base
    // 内容所需宽度：最长标签 + 必填星号与冒号及内边距余量
    const contentMax = props.fields.reduce((max, f) => {
      if (isContainer(f) || !f.dictName) return max
      return Math.max(max, measureLabel(f.dictName))
    }, 0)
    const needed = contentMax > 0 ? contentMax + LABEL_PADDING : 0
    // clamp 到 [baseline, LABEL_MAX]：既不小于页面意图，也不无限撑宽
    return `${Math.min(Math.max(baseline, needed), LABEL_MAX)}px`
  })

  // 当前生效的数据模型：runtime 用外部 model，design 用本地预览模型
  const activeModel = computed(() => (isDesign.value ? previewModel : props.model))

  // VueDraggable 双向绑定代理：design 态排序回写父级，runtime 态不重排
  const innerFields = computed({
    get: () => props.fields,
    set: (v) => emit('update:fields', v)
  })

  /** 是否为布局容器节点（分组/分栏/标签页，非字段） */
  function isContainer(row: PlacementFieldItem) {
    return !!row.nodeType && row.nodeType !== 'field'
  }

  /** 字段权限只读：取数时标 readonly=1 的字段，仅 runtime 生效（设计态取全量、不带只读标记） */
  function isReadonly(row: PlacementFieldItem) {
    return !isDesign.value && row.readonly === 1
  }

  /** 节点样式：容器整行，字段按 colSpan/24 占列，列内边距由 gutter 折半 */
  function nodeStyle(row: PlacementFieldItem) {
    const pad = `0 ${props.gutter / 2}px`
    if (isContainer(row)) return { width: '100%', padding: pad }
    const span = row.colSpan ?? 24
    const width = span >= 24 ? '100%' : `${(span / 24) * 100}%`
    return { width, padding: pad }
  }

  /** 由字段配置构建 Element Plus 校验规则（仅 runtime 生效） */
  /** 安全构造正则：源串语法非法时返回 undefined 而非抛异常 */
  function safeRegExp(src: string): RegExp | undefined {
    try {
      return new RegExp(src)
    } catch {
      return undefined
    }
  }

  function ruleFor(row: PlacementFieldItem): FormItemRule[] | undefined {
    // 字段权限只读的字段当前人员填不了、保存时也会剔除，不做必填与格式校验，避免卡住提交
    if (isDesign.value || isContainer(row) || isReadonly(row)) return undefined
    const rules: FormItemRule[] = []
    if (row.required === 1) {
      rules.push({ required: true, message: `请填写${row.dictName}`, trigger: 'submit' })
    }
    const v = row.validation
    if (v) {
      if (v.minLength != null)
        rules.push({ min: v.minLength, message: `至少${v.minLength}个字符`, trigger: 'submit' })
      if (v.maxLength != null)
        rules.push({ max: v.maxLength, message: `至多${v.maxLength}个字符`, trigger: 'blur' })
      if (v.min != null)
        rules.push({ type: 'number', min: v.min, message: `不小于${v.min}`, trigger: 'submit' })
      if (v.max != null)
        rules.push({ type: 'number', max: v.max, message: `不大于${v.max}`, trigger: 'change' })
      // 正则校验：预置取内置源串，custom 用用户输入
      const src =
        v.regexPreset === 'custom'
          ? v.regexCustom
          : REGEX_PRESETS.find((p) => p.code === v.regexPreset)?.pattern
      if (src) {
        // 自定义正则由用户在字典页手填，语法非法时 new RegExp 会抛异常。
        // 这里在渲染期同步执行，不兜底会把整个业务表单页面炸掉，故降级为「不生成该条规则」
        const pattern = safeRegExp(src)
        if (pattern) {
          rules.push({ pattern, message: `${row.dictName}格式不正确`, trigger: 'blur' })
        }
      }
    }
    return rules
  }

  /** 控件输入：写回当前模型，runtime 态额外抛出 field-change 供适配器联动 */
  function onInput(row: PlacementFieldItem, value: unknown) {
    // 模型按数据键存值；field-change 也回传数据键，页面监听时与记录属性名一致
    activeModel.value[fieldKey(row)] = value
    if (!isDesign.value) emit('field-change', fieldKey(row), value)
  }

  /** design 态点选节点 */
  function onSelect(row: PlacementFieldItem) {
    if (isDesign.value) emit('select', row)
  }

  // 暴露表单校验能力，供真实页面提交前调用
  defineExpose({
    validate: () => formRef.value?.validate(),
    clearValidate: () => formRef.value?.clearValidate(),
    resetFields: () => formRef.value?.resetFields()
  })
</script>

<style lang="scss" scoped src="./dynamic-form.scss"></style>
