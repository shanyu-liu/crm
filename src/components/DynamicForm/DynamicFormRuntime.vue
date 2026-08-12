<!-- 动态表单运行时宿主：真实业务页面套用它即完成「配置驱动」。
     职责：按位置拉取字段配置 → 构建表单数据模型 → 注入集中数据源 → 交给渲染器 runtime 渲染。
     对外暴露 validate()/getModel()，页面负责把 entity 映射进/出 model 并处理提交业务逻辑。 -->
<template>
  <div v-loading="loading" class="dynamic-form-runtime">
    <DynamicFormRenderer
      ref="rendererRef"
      :fields="effectiveFields"
      :model="model"
      mode="runtime"
      :context="context"
      :label-width="labelWidth"
      :label-position="labelPosition"
      @field-change="onFieldChange"
    >
      <!-- 仅透传字段级自定义控件插槽（field: 前缀）给渲染器，避免误传宿主自身插槽 -->
      <template v-for="name in fieldSlotNames" :key="name" #[name]="scope">
        <slot :name="name" v-bind="scope" />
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
  import { applyLinkage } from './linkageEngine'
  import type { FieldControlContext, TreeOption, FieldOption } from './DynamicFieldControl.vue'

  defineOptions({ name: 'DynamicFormRuntime' })

  const props = withDefaults(
    defineProps<{
      /** 位置三级定位 */
      menu: string
      subPage: string
      subModule: string
      /** 页面注入的专用树数据源（按 dictCode，如上级客户树） */
      extraTrees?: Record<string, TreeOption[]>
      /** 页面注入的编码枚举选项（按 dictCode，如客户状态/来源/等级） */
      extraOptions?: Record<string, FieldOption[]>
      /** 标签宽度，与真实页面对齐 */
      labelWidth?: string
      /** 标签位置（不设=Element 默认 right；顶部布局传 'top'） */
      labelPosition?: 'left' | 'right' | 'top'
    }>(),
    { extraTrees: () => ({}), extraOptions: () => ({}), labelWidth: '120px' }
  )

  const emit = defineEmits<{
    /** 字段值变化，供页面处理联动（如部门变→刷新客户经理） */
    (e: 'field-change', dictCode: string, value: unknown, model: Record<string, unknown>): void
    /** 配置加载完成，回传字段列表供页面按需初始化 model 默认值 */
    (e: 'loaded', fields: PlacementFieldItem[]): void
  }>()

  // 仅字段级自定义控件插槽（field: 前缀）需透传给渲染器，宿主自身插槽不透传
  const slots = useSlots()
  const fieldSlotNames = computed(() =>
    Object.keys(slots).filter((name) => name.startsWith('field:'))
  )

  const rendererRef = ref<InstanceType<typeof DynamicFormRenderer>>()
  const fields = ref<PlacementFieldItem[]>([])
  // 该位置启用的联动规则（条件必填/显隐），无规则时不影响渲染
  const linkageRules = ref<FieldLinkageRule[]>([])
  // 表单数据模型：按 dictCode 存值，页面通过 getModel/setModel 读写
  const model = reactive<Record<string, unknown>>({})
  const context = ref<FieldControlContext>({})
  const loading = ref(false)

  // 生效字段：按当前 model 值对联动规则求值，覆盖必填/剔除隐藏字段（无规则时即原字段）
  const effectiveFields = computed(() => applyLinkage(fields.value, linkageRules.value, model))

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
      // 仅渲染启用的字段（分类停用的不出现在真实录入表单）
      const list = (data?.list || []).filter((f) => f.dictStatus !== 0)
      fields.value = list
      // 用字段默认值初始化模型中尚未赋值的键
      list.forEach((f) => {
        if (f.dictCode && model[f.dictCode] === undefined) {
          model[f.dictCode] = f.defaultValue ?? undefined
        }
      })
      context.value = await buildFieldContext(list, props.extraTrees, props.extraOptions)
      emit('loaded', list)
    } catch (error: any) {
      ElMessage.error(error.message || '加载表单配置失败')
      fields.value = []
      linkageRules.value = []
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

  /** 读取当前表单模型（浅拷贝，供页面组装提交负载） */
  function getModel(): Record<string, unknown> {
    return { ...model }
  }

  /** 批量写入模型（供页面回填 entity → model） */
  function setModel(patch: Record<string, unknown>) {
    Object.assign(model, patch)
  }

  /** 设置单个字段值（供页面联动，如部门变更后清空客户经理） */
  function setField(dictCode: string, value: unknown) {
    model[dictCode] = value
  }

  /** 覆盖某字段的树数据源（供页面联动刷新，如部门变→客户经理候选） */
  function setTree(dictCode: string, tree: TreeOption[]) {
    context.value = {
      ...context.value,
      treeMap: { ...(context.value.treeMap || {}), [dictCode]: tree }
    }
  }

  watch(
    () => [props.menu, props.subPage, props.subModule],
    load,
    { immediate: true }
  )

  defineExpose({ validate, getModel, setModel, setField, setTree, reload: load })
</script>

<style scoped>
  .dynamic-form-runtime {
    width: 100%;
  }
</style>
