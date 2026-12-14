<!-- 表单设计器·右侧属性面板：编辑选中字段的字段属性（标题/类型/选项入口/提示语/默认值/必填），改完即时上抛父组件保存 -->
<template>
  <section class="property-panel">
    <div class="panel-head">
      <span class="panel-title">字段属性</span>
    </div>

    <!-- 未选中字段的引导态 -->
    <ElEmpty
      v-if="!field"
      class="panel-empty"
      :image-size="80"
      description="在画布中点选一个字段进行配置"
    />

    <!-- 容器节点：仅编辑分组标题 -->
    <div v-else-if="isContainer" class="panel-body">
      <ElForm label-position="top">
        <ElFormItem label="容器类型">
          <ElTag type="info" disable-transitions>分组标题</ElTag>
        </ElFormItem>
        <ElFormItem label="分组标题">
          <ElInput
            v-model="containerTitle"
            maxlength="30"
            placeholder="请输入分组标题"
            @blur="saveContainerIfDirty"
          />
        </ElFormItem>
        <div class="field-tip">分组标题用于把画布字段分节，仅承载排版，不产生业务字段</div>
      </ElForm>
    </div>

    <div v-else class="panel-body">
      <ElForm label-position="top">
        <!-- 字段标题 -->
        <ElFormItem label="字段名称">
          <ElInput
            v-model="draft.dictName"
            maxlength="50"
            placeholder="请输入字段名称"
            @blur="saveFieldIfDirty"
          />
        </ElFormItem>

        <!-- 字段类型：创建后不可改，只读展示 -->
        <ElFormItem label="控件类型">
          <div class="readonly-type">
            <ElIcon v-if="typeMeta" class="type-icon"><component :is="typeIcon" /></ElIcon>
            <span>{{ typeMeta?.label || field.fieldType }}</span>
            <ElTag size="small" type="info" disable-transitions>创建后不可改</ElTag>
          </div>
        </ElFormItem>

        <!-- 字典编码：只读 -->
        <ElFormItem label="字段编码">
          <ElInput :model-value="field.dictCode" disabled />
        </ElFormItem>

        <!-- 选项管理入口：仅维护字典项作为选项的类型显示 -->
        <ElFormItem v-if="isOptionBased" label="选项数据">
          <ElButton :icon="Setting" plain class="full-btn" @click="emit('manage-options', field)">
            管理选项（字典项）
          </ElButton>
          <div class="field-tip">下拉/单选/多选/级联的可选项在字典项维护中管理</div>
        </ElFormItem>

        <!-- 提示语 -->
        <ElFormItem label="提示语">
          <ElInput
            v-model="draft.placeholder"
            maxlength="50"
            placeholder="业务表单录入框的占位提示"
            @blur="saveFieldIfDirty"
          />
        </ElFormItem>

        <!-- 默认值：按类型渲染，仅基础文本类与开关提供 -->
        <ElFormItem v-if="defaultValueKind !== 'none'" label="默认值">
          <ElSwitch
            v-if="defaultValueKind === 'switch'"
            v-model="draft.defaultBool"
            @change="applyField"
          />
          <ElInput
            v-else
            v-model="draft.defaultText"
            :placeholder="defaultValueKind === 'number' ? '默认数值' : '默认文本'"
            @blur="saveFieldIfDirty"
          />
        </ElFormItem>

        <!-- 是否必填：位置层属性 -->
        <ElFormItem label="是否必填">
          <ElRadioGroup v-model="draft.required" @change="applyPlacement">
            <ElRadio :value="1">必填</ElRadio>
            <ElRadio :value="0">非必填</ElRadio>
          </ElRadioGroup>
        </ElFormItem>

        <!-- 占列宽度：位置层属性，控制字段在画布分栏中占多少列 -->
        <ElFormItem label="占列宽度">
          <ElRadioGroup v-model="draft.colSpan" @change="applyPlacement">
            <ElRadioButton v-for="c in COL_SPAN_OPTIONS" :key="c.value" :value="c.value">
              {{ c.label }}
            </ElRadioButton>
          </ElRadioGroup>
        </ElFormItem>

        <!-- 校验规则：字段定义层属性，跨位置一致；无可配项的类型自身不渲染 -->
        <FieldValidationEditor
          :field-type="field.fieldType"
          :model-value="field.validation"
          @change="applyValidation"
        />

        <!-- 预览：实时展示该字段在业务表单中的录入形态 -->
        <ElFormItem label="录入预览">
          <FieldTypePreview
            :field-type="field.fieldType"
            :file-formats="field.fileFormats"
            :searchable="field.searchable"
            :placeholder="draft.placeholder"
          />
        </ElFormItem>
      </ElForm>
    </div>
  </section>
</template>

<script setup lang="ts">
  import { reactive, computed, watch, ref } from 'vue'
  import * as ElIcons from '@element-plus/icons-vue'
  import { Setting } from '@element-plus/icons-vue'
  import {
    FIELD_WIDGET_METAS,
    OPTION_BASED_TYPES,
    COL_SPAN_OPTIONS,
    type PlacementFieldItem,
    type FieldValidation
  } from '@/api/dictionary'
  import FieldTypePreview from './FieldTypePreview.vue'
  import FieldValidationEditor from './FieldValidationEditor.vue'
  import {
    SYNCED_INVALID,
    defaultValueKindOf,
    isFieldDraftDirty,
    isTitleDirty,
    resolveDefaultValue as resolveDraftDefault,
    snapshotOf,
    type FieldSyncedSnapshot
  } from './fieldDraftDirty'

  const props = defineProps<{
    /** 当前选中的画布字段，null 表示未选中 */
    field: PlacementFieldItem | null
  }>()

  const emit = defineEmits<{
    /** 保存字典分类层属性（标题/提示语/默认值/校验规则） */
    'save-field': [
      payload: {
        /** 字典分类 id：定位定义的唯一依据，dictCode 不唯一不能用来反查 */
        defId: number | null
        dictCode: string
        dictName: string
        placeholder: string
        defaultValue: PlacementFieldItem['defaultValue']
        validation: FieldValidation | null
      }
    ]
    /** 保存位置绑定层属性（必填 + 占列宽度） */
    'save-placement': [payload: { id: number; required: number; colSpan: number }]
    /** 保存容器节点属性（分组标题） */
    'save-container': [payload: { id: number; title: string }]
    /** 打开选项管理（字典项维护） */
    'manage-options': [field: PlacementFieldItem]
  }>()

  const iconMap = ElIcons as Record<string, unknown>

  // 是否为布局容器节点（nodeType 非 field）
  const isContainer = computed(() => !!props.field?.nodeType && props.field.nodeType !== 'field')
  // 容器分组标题草稿
  const containerTitle = ref('')

  // 草稿：与选中字段解耦，编辑期间不直接改 props
  const draft = reactive({
    dictName: '',
    placeholder: '',
    required: 0,
    // 字段占列宽度（位置层），默认整行
    colSpan: 24,
    // 默认值按控件差异拆两个草稿字段，提交时归并
    defaultText: '',
    defaultBool: false,
    // 校验规则整体由子组件维护，此处只暂存其最新值，随定义层属性一起提交
    validation: null as FieldValidation | null
  })

  // 最近一次回填或已上抛的文本类取值（已归一化）：flush 与它比较判断是否还有未保存草稿。
  // 不与 props.field 比较，因为父组件要等保存请求返回才回写，比 props 会在请求途中重复保存
  const lastSynced: FieldSyncedSnapshot = { dictName: '', placeholder: '', defaultValue: null }
  // 容器分组标题的「已同步」取值（已去首尾空格）
  let syncedTitle = ''

  /** 记录当前草稿的归一化取值为「已同步」 */
  function markFieldSynced() {
    Object.assign(lastSynced, snapshotOf(defaultValueKind.value, draft))
  }

  // 当前类型的控件元数据（取显示名与图标）
  const typeMeta = computed(() =>
    props.field ? FIELD_WIDGET_METAS.find((w) => w.value === props.field!.fieldType) : undefined
  )
  const typeIcon = computed(() => (typeMeta.value ? iconMap[typeMeta.value.icon] : undefined))

  // 是否为维护字典项作为选项的类型
  const isOptionBased = computed(
    () => !!props.field && OPTION_BASED_TYPES.includes(props.field.fieldType)
  )

  // 默认值控件形态：开关类为 switch，文本/数字类为文本框，其余类型一期不提供默认值
  const defaultValueKind = computed(() => defaultValueKindOf(props.field?.fieldType))

  // 选中字段变化时，用其值回填草稿
  watch(
    () => props.field,
    (f) => {
      if (!f) return
      // 容器节点：只回填分组标题
      if (f.nodeType && f.nodeType !== 'field') {
        containerTitle.value = f.title || ''
        syncedTitle = containerTitle.value.trim()
        return
      }
      draft.dictName = f.dictName || ''
      draft.placeholder = f.placeholder || ''
      draft.required = f.required ?? 0
      draft.colSpan = f.colSpan ?? 24
      draft.validation = f.validation ?? null
      draft.defaultBool = f.defaultValue === true
      draft.defaultText =
        f.defaultValue != null &&
        typeof f.defaultValue !== 'boolean' &&
        !Array.isArray(f.defaultValue)
          ? String(f.defaultValue)
          : ''
      markFieldSynced()
    },
    { immediate: true }
  )

  /** 上抛字典分类层属性变更（标题/提示语/默认值/校验规则） */
  function applyField() {
    if (!props.field) return
    emit('save-field', {
      defId: props.field.defId ?? null,
      dictCode: props.field.dictCode,
      dictName: draft.dictName.trim(),
      placeholder: draft.placeholder.trim(),
      defaultValue: resolveDraftDefault(defaultValueKind.value, draft),
      validation: draft.validation
    })
    markFieldSynced()
  }

  /** 子组件校验配置变更：暂存后走同一条定义层保存路径 */
  function applyValidation(value: FieldValidation | null) {
    draft.validation = value
    applyField()
  }

  /** 上抛位置绑定层属性变更（必填 + 占列宽度） */
  function applyPlacement() {
    if (!props.field) return
    emit('save-placement', {
      id: props.field.id,
      required: draft.required,
      colSpan: draft.colSpan
    })
  }

  /** 上抛容器节点属性变更（分组标题） */
  function applyContainer() {
    if (!props.field) return
    syncedTitle = containerTitle.value.trim()
    emit('save-container', { id: props.field.id, title: syncedTitle })
  }

  // 失焦与 flush 共用的判脏保存：与「已同步」快照比较（两边同样归一化），没改过不发请求，
  // 也避免失焦保存请求未返回时重复保存、种子数据的数字字符串/空串/首尾空格造成误判
  /** 字段草稿有改动才上抛保存 */
  function saveFieldIfDirty() {
    if (!props.field || isContainer.value) return
    if (isFieldDraftDirty(defaultValueKind.value, draft, lastSynced)) applyField()
  }

  /** 分组标题有改动才上抛保存 */
  function saveContainerIfDirty() {
    if (!props.field || !isContainer.value) return
    if (isTitleDirty(containerTitle.value, syncedTitle)) applyContainer()
  }

  /**
   * 立即上抛尚未保存的文本草稿：文本框只在失焦时保存，而键盘/侧键后退离开页面时不保证触发失焦，
   * 由父组件在离开路由前调用，避免再次进入时整页重拉把草稿冲掉
   */
  function flush() {
    if (isContainer.value) saveContainerIfDirty()
    else saveFieldIfDirty()
  }

  /** 父组件保存失败时调用：让快照失效，离开页面前 flush 必定重发一次 */
  function invalidateSynced() {
    // 用输入框不可能出现的哨兵值，避免失败后直接离开时被判为无草稿而丢失。
    // 局限：快照只跟随当前选中节点。失败回调到达时若已切到别的节点 B，
    // 失效的是 B 的快照：原失败节点 A 的改动不会在离开时重试；
    // B 若缺字段定义关联（defId），离开时 flush 会再报一次「无法保存」
    lastSynced.dictName = SYNCED_INVALID
    syncedTitle = SYNCED_INVALID
  }

  defineExpose({ flush, invalidateSynced })
</script>

<style lang="scss" scoped>
  .property-panel {
    @include designer-panel;
    width: 300px;
    flex-shrink: 0;

    .panel-head {
      @include designer-panel-head;
    }

    .panel-empty {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .panel-body {
      @include designer-panel-body;
    }

    // 只读的字段类型展示
    .readonly-type {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;

      .type-icon {
        font-size: 16px;
        color: var(--el-color-primary);
      }
    }

    .full-btn {
      width: 100%;
    }

    // 表单项下方辅助说明
    .field-tip {
      margin-top: 4px;
      font-size: 12px;
      line-height: 1.4;
      color: var(--el-text-color-secondary);
    }
  }
</style>
