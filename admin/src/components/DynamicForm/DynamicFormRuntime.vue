<!-- 动态表单运行时宿主：真实业务页面套用它即完成「配置驱动」。
     职责：按位置拉取字段配置 → 构建表单数据模型 → 注入集中数据源 → 交给渲染器 runtime 渲染。
     对外暴露 validate()/getModel()/getValue()，页面负责把 entity 映射进/出 model 并处理提交业务逻辑；
     getModel 剔除字段权限只读键，仅用于组装提交负载，读单个字段值用 getValue。 -->
<template>
  <div v-loading="loading" class="dynamic-form-runtime">
    <DynamicFormRenderer
      ref="rendererRef"
      :fields="effectiveFields"
      :model="model"
      mode="runtime"
      :context="context"
      :disabled-codes="disabledCodes"
      :label-width="labelWidth"
      :label-position="labelPosition"
      @field-change="onFieldChange"
    >
      <!-- 透传字段级插槽和表单末尾的自定义项 -->
      <template v-for="name in fieldSlotNames" :key="name" #[name]="scope">
        <slot :name="name" v-bind="scope" />
      </template>
      <template v-if="$slots['after-fields']" #after-fields>
        <slot name="after-fields" />
      </template>
    </DynamicFormRenderer>
    <ElEmpty
      v-if="!loading && !effectiveFields.length"
      :image-size="80"
      description="该位置暂未配置字段，请先在「页面字段编排」中配置"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, useSlots, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getFieldsByPlacement,
    getFieldLinkageRules,
    type PlacementFieldItem,
    type FieldLinkageRule
  } from '@/api/dictionary'
  import DynamicFormRenderer from './DynamicFormRenderer.vue'
  import { buildFieldContext } from './dataSources'
  import { applyLinkage, isPlacementUsable } from './linkageEngine'
  import { fieldKey } from './fieldKey'
  import { supportsPlacementField } from '@/config/placementFieldSupport'
  import type { FieldControlContext, TreeOption, FieldOption } from './DynamicFieldControl.vue'

  defineOptions({ name: 'DynamicFormRuntime' })

  const props = withDefaults(
    defineProps<{
      /** 位置三级定位 */
      menu: string
      subPage: string
      subModule: string
      /** 页面注入的专用树数据源（按数据键 fieldKey，如上级客户树） */
      extraTrees?: Record<string, TreeOption[]>
      /** 页面注入的编码枚举选项（按数据键 fieldKey，如客户状态/来源/等级） */
      extraOptions?: Record<string, FieldOption[]>
      /** 标签宽度，与真实页面对齐 */
      labelWidth?: string
      /** 标签位置（不设=Element 默认 right；顶部布局传 'top'） */
      labelPosition?: 'left' | 'right' | 'top'
      /**
       * 运行时隐藏的字段数据键 fieldKey（叠加在配置与联动规则之上，不改编排配置）
       * 逃生舱：显隐条件的源不在本位置的编排字段里（如取自引擎外的页面状态），
       * 联动规则按 sourcePlacementId 取值，这类条件表达不了，故由页面直接指定
       */
      hiddenCodes?: string[]
      /** runtime 态禁用但仍展示的字段数据键 fieldKey */
      disabledCodes?: string[]
    }>(),
    {
      extraTrees: () => ({}),
      extraOptions: () => ({}),
      labelWidth: '120px',
      hiddenCodes: () => [],
      disabledCodes: () => []
    }
  )

  const emit = defineEmits<{
    /** 字段值变化，供页面处理联动（如部门变→刷新客户经理） */
    (e: 'field-change', dictCode: string, value: unknown, model: Record<string, unknown>): void
    /** 配置加载完成，回传字段列表供页面按需初始化 model 默认值 */
    (e: 'loaded', fields: PlacementFieldItem[]): void
    (e: 'load-error'): void
  }>()

  // 字段级插槽按名称匹配（field: 控件 / label: 标签）
  const slots = useSlots()
  const fieldSlotNames = computed(() =>
    Object.keys(slots).filter((name) => name.startsWith('field:') || name.startsWith('label:'))
  )

  const rendererRef = ref<InstanceType<typeof DynamicFormRenderer>>()
  const fields = ref<PlacementFieldItem[]>([])
  // 该位置启用的联动规则（条件必填/显隐），无规则时不影响渲染
  const linkageRules = ref<FieldLinkageRule[]>([])
  // 表单数据模型：按数据键 fieldKey 存值（即记录属性名），页面通过 getModel/setModel 读写
  const model = reactive<Record<string, unknown>>({})
  const context = ref<FieldControlContext>({})
  const loading = ref(false)
  // 由字段默认值填入、页面尚未回填的键：新建时只读字段仍随负载提交默认值；页面回填或改写后即移出
  const defaultFilledKeys = new Set<string>()

  // 生效字段：按当前 model 值对联动规则求值，覆盖必填/剔除隐藏字段（无规则时即原字段）
  // 再叠加页面指定的 hiddenCodes（引擎规则表达不了的显隐条件），默认空数组即零影响
  const effectiveFields = computed(() => {
    const linked = applyLinkage(fields.value, linkageRules.value, model)
    if (!props.hiddenCodes.length) return linked
    return linked.filter((f) => !props.hiddenCodes.includes(fieldKey(f)))
  })

  /** 拉取该位置的字段配置并构建数据源上下文 */
  async function load() {
    loading.value = true
    const loc = { menu: props.menu, subPage: props.subPage, subModule: props.subModule }
    try {
      // 字段配置与联动规则并行拉取（规则失败不阻断字段渲染）
      const [fieldsRes, linkageRes] = await Promise.all([
        getFieldsByPlacement(loc),
        getFieldLinkageRules(loc).catch(() => ({ data: { list: [] } }))
      ])
      const data = fieldsRes.data
      linkageRules.value = linkageRes.data?.list || []
      // 仅渲染生效的字段（分类停用/位置停用/隐藏的不出现在真实录入表单，与 DynamicDetail 同口径）
      const list = (data?.list || []).filter(
        (field) =>
          isPlacementUsable(field) &&
          (!field.dictCode || supportsPlacementField(loc, field.dictCode))
      )
      fields.value = list
      // 用字段默认值初始化模型中尚未赋值的键（模型按数据键存值，与渲染器同口径）
      list.forEach((f) => {
        const key = fieldKey(f)
        if (key && model[key] === undefined) {
          model[key] = f.defaultValue ?? undefined
          // 记下由默认值填入、页面尚未回填的键：只读字段新建时仍须随负载提交默认值
          if (f.defaultValue != null) defaultFilledKeys.add(key)
        }
      })
      context.value = await buildFieldContext(list, props.extraTrees, props.extraOptions)
      emit('loaded', list)
    } catch (error: any) {
      ElMessage.error(error.message || '加载表单配置失败')
      fields.value = []
      linkageRules.value = []
      emit('load-error')
    } finally {
      loading.value = false
    }
  }

  /** 字段值变化透传给页面 */
  function onFieldChange(dictCode: string, value: unknown) {
    emit('field-change', dictCode, value, model)
  }

  /** 校验表单（供页面提交前调用） */
  async function validate(): Promise<boolean> {
    try {
      await rendererRef.value?.validate()
      return true
    } catch {
      return false
    }
  }

  // 字段权限只读的数据键（取数时标 readonly=1）：保存时剔除，不让当前人员改写
  const readonlyKeys = computed(
    () => new Set(fields.value.filter((f) => f.readonly === 1).map((f) => fieldKey(f)))
  )

  /**
   * 读取当前表单模型（浅拷贝，供页面组装提交负载）。
   * 剔除字段权限只读的键：页面按「原记录 + 模型」合并时保留原值，只提交模型时不带该键；
   * 例外：仍是字段默认值、页面未回填的只读键保留（新建时须带上默认值，否则落库为空）
   */
  function getModel(): Record<string, unknown> {
    const copy = { ...model }
    readonlyKeys.value.forEach((key) => {
      if (!defaultFilledKeys.has(key)) delete copy[key]
    })
    return copy
  }

  /**
   * 读取单个字段的当前值（不剔除只读键）。
   * 页面做联动判断、回显、校验，或按字段逐个显式组装新建/动作类负载时用它；
   * 按「原记录 + 模型」整体合并保存、或整体展开模型提交时用 getModel
   */
  function getValue(key: string): unknown {
    return model[key]
  }

  /** 批量写入模型（供页面回填 entity → model）；被回填的键不再视为默认值 */
  function setModel(patch: Record<string, unknown>) {
    Object.keys(patch).forEach((key) => defaultFilledKeys.delete(key))
    Object.assign(model, patch)
  }

  /** 设置单个字段值（供页面联动，如部门变更后清空客户经理）；被改写的键不再视为默认值 */
  function setField(dictCode: string, value: unknown) {
    defaultFilledKeys.delete(dictCode)
    model[dictCode] = value
  }

  /** 覆盖某字段的树数据源（供页面联动刷新，如部门变→客户经理候选） */
  function setTree(dictCode: string, tree: TreeOption[]) {
    context.value = {
      ...context.value,
      treeMap: { ...(context.value.treeMap || {}), [dictCode]: tree }
    }
  }

  watch(() => [props.menu, props.subPage, props.subModule], load, { immediate: true })

  /**
   * 页面注入选项变化后同步进上下文
   * load() 只在位置三级定位变化时跑，extraOptions 在其中只被取过一次快照；
   * 页面按自身状态动态收窄候选值（如审核结论决定校验状态能否选「不通过」）时，
   * 不同步则控件一直用挂载那一刻的旧选项。这里只覆盖 optionsMap，
   * 不重跑 buildFieldContext——避免为纯前端的选项变化重复拉字典与部门树。
   */
  watch(
    () => props.extraOptions,
    (extra) => {
      if (!extra || !Object.keys(extra).length) return
      // 页面注入的选项由页面全权决定：同键的字典停用项一并去掉，与 buildFieldContext 同口径
      const disabledOptionsMap = { ...(context.value.disabledOptionsMap || {}) }
      for (const key of Object.keys(extra)) delete disabledOptionsMap[key]
      context.value = {
        ...context.value,
        optionsMap: { ...(context.value.optionsMap || {}), ...extra },
        disabledOptionsMap
      }
    },
    { deep: true }
  )

  /**
   * 整体复位：清空模型所有键并按字段默认值重新初始化，同时清掉校验提示。
   * 供弹窗/抽屉不销毁复用时调用，避免带出上一条记录的值（含编排后新增、页面清空清单没覆盖的字段）
   */
  function reset() {
    Object.keys(model).forEach((k) => delete model[k])
    // 复位后回到「新建」态：默认值键重新登记，只读字段的默认值仍随负载提交
    defaultFilledKeys.clear()
    fields.value.forEach((f) => {
      const key = fieldKey(f)
      if (!key) return
      model[key] = f.defaultValue ?? undefined
      if (f.defaultValue != null) defaultFilledKeys.add(key)
    })
    rendererRef.value?.clearValidate()
  }

  /** 清除校验提示 */
  function clearValidate() {
    rendererRef.value?.clearValidate()
  }

  defineExpose({
    isFieldEditable: (code: string) =>
      !props.disabledCodes.includes(code) &&
      !readonlyKeys.value.has(code) &&
      effectiveFields.value.some((f) => fieldKey(f) === code),
    validate,
    getModel,
    getValue,
    setModel,
    setField,
    setTree,
    reload: load,
    reset,
    clearValidate
  })
</script>

<style scoped>
  .dynamic-form-runtime {
    width: 100%;
  }
</style>
