<!-- 动态字段控件：按字段类型渲染真实、可双向绑定的 Element Plus 录入控件，
     供动态表单渲染器在 runtime（真实录入）与 design（画布预览）两态复用。
     选项类字段（下拉/单选组/多选组/级联）的选项从 context.optionsMap[dictCode] 取真实字典项。 -->
<template>
  <!-- 单行文本 / 手机 / 邮箱 -->
  <ElInput
    v-if="kind === 'input'"
    v-model="inner as string"
    :placeholder="ph"
    :disabled="disabled"
    clearable
  />

  <!-- 多行文本 -->
  <ElInput
    v-else-if="fieldType === 'textarea'"
    v-model="inner as string"
    type="textarea"
    :rows="sourceKey === 'detail' ? 6 : 2"
    :placeholder="ph"
    :disabled="disabled"
  />

  <!-- 数字 / 金额 -->
  <ElInputNumber
    v-else-if="kind === 'number'"
    v-model="inner as number"
    :controls="numberControls"
    :precision="fieldType === 'amount' ? 2 : undefined"
    :placeholder="ph"
    :disabled="disabled"
    style="width: 100%"
  />

  <!-- 下拉单选 / 下拉多选 -->
  <!-- filterable 默认开启支持键入搜索；fit-input-width 锁定面板宽度=触发框，
       避免超长选项撑宽面板并在贴边时被 floating-ui 挤到左上方错位 -->
  <ElSelect
    v-else-if="kind === 'select'"
    v-model="inner as any"
    :multiple="fieldType === 'multiSelect'"
    :filterable="searchable !== 0"
    fit-input-width
    :placeholder="ph"
    :disabled="disabled"
    clearable
    style="width: 100%"
  >
    <ElOption
      v-for="it in options"
      :key="String(it.value)"
      :label="it.label"
      :value="it.value as any"
    />
  </ElSelect>

  <!-- 单选组 -->
  <ElRadioGroup v-else-if="kind === 'radio'" v-model="inner as any" :disabled="disabled">
    <ElRadio v-for="it in options" :key="String(it.value)" :value="it.value as any">
      {{ it.label }}
    </ElRadio>
  </ElRadioGroup>

  <!-- 多选组 -->
  <ElCheckboxGroup v-else-if="kind === 'checkbox'" v-model="inner as any[]" :disabled="disabled">
    <ElCheckbox v-for="it in options" :key="String(it.value)" :value="it.value as any">
      {{ it.label }}
    </ElCheckbox>
  </ElCheckboxGroup>

  <!-- 日期 / 日期时间 -->
  <ElDatePicker
    v-else-if="kind === 'date'"
    v-model="inner as any"
    :type="dateType"
    :value-format="dateValueFormat"
    :placeholder="ph"
    :disabled="disabled"
    style="width: 100%"
  />

  <!-- 级联 / 地址（省市区）：树形级联，可选到任意层级 -->
  <ElCascader
    filterable
    v-else-if="kind === 'cascader'"
    v-model="inner as any"
    :options="treeData as any"
    :props="{ checkStrictly: true, expandTrigger: 'hover' }"
    :placeholder="ph"
    :disabled="disabled"
    clearable
    style="width: 100%"
  />

  <!-- 成员 / 部门：树形下拉选择 -->
  <ElTreeSelect
    filterable
    v-else-if="kind === 'tree'"
    v-model="inner as any"
    :data="treeData"
    :props="{ label: 'name', children: 'children' }"
    node-key="id"
    :placeholder="ph"
    :disabled="disabled"
    :empty-text="treeEmptyText"
    check-strictly
    clearable
    :render-after-expand="false"
    style="width: 100%"
  />

  <!-- 评分 -->
  <ElRate v-else-if="fieldType === 'rate'" v-model="inner as number" :disabled="disabled" />

  <!-- 开关 -->
  <ElSwitch v-else-if="fieldType === 'switch'" v-model="inner as boolean" :disabled="disabled" />

  <!-- 附件：配置驱动的格式限制与统一提示 -->
  <ElUpload
    v-else-if="fieldType === 'file'"
    v-model:file-list="fileList"
    :auto-upload="false"
    multiple
    :accept="fileAccept"
    :disabled="disabled"
    @change="syncFiles"
    @remove="syncFiles"
  >
    <ElButton :disabled="disabled">选择文件</ElButton>
    <template #tip><FileUploadTip :accept="fileAccept" multiple /></template>
  </ElUpload>

  <!-- 自动编号：系统按规则生成，只读 -->
  <ElInput
    v-else-if="fieldType === 'autoNumber'"
    v-model="inner as string"
    placeholder="系统自动生成"
    readonly
  />

  <!-- 兜底：未知类型按单行文本 -->
  <ElInput v-else v-model="inner as string" :placeholder="ph" :disabled="disabled" clearable />
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { ElMessage, type UploadFile, type UploadUserFile } from 'element-plus'
  import { FILE_FORMAT_MAP, type DictFieldType } from '@/api/dictionary'
  import { isUploadOversize, uploadOversizeMessage } from '@/utils/uploadFormat'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'

  /** 级联/树选项节点（value+label+children，兼容地区/部门等树数据源） */
  export interface TreeOption {
    value?: string | number
    label?: string
    name?: string
    id?: string | number
    children?: TreeOption[]
  }

  /** 选项项：纯字符串（值=名称，字典项场景）或编码对象（值≠标签，编码枚举场景） */
  export type FieldOption = string | { label: string; value: unknown }

  /** 控件数据源：选项类字段的候选项、级联树、成员/部门候选等，由适配器注入 */
  export interface FieldControlContext {
    /** 数据键 → 选项数组（select/radio/checkbox/multiSelect 用），支持名称字符串或编码对象 */
    optionsMap?: Record<string, FieldOption[]>
    /**
     * 数据键 → 已停用的字典项（只用于回显）：存量记录的值是停用项时控件补回它，名称标「已停用」；
     * 不进 optionsMap，新选仍只能选启用项
     */
    disabledOptionsMap?: Record<string, { label: string; value: unknown }[]>
    /** 数据键 → 级联/树数据（cascader/address/member/department 用） */
    treeMap?: Record<string, TreeOption[]>
  }

  const props = defineProps<{
    /** 字段类型，决定渲染哪种控件 */
    fieldType: DictFieldType
    /** 双向绑定值 */
    modelValue: unknown
    /** 字段编码，用于识别字段 */
    dictCode?: string
    /** 数据键：页面注入的选项/树按它登记（optionsMap / treeMap 的键），缺省同 dictCode */
    dataKey?: string
    /** 提示语 */
    placeholder?: string
    /** 是否可搜索（select filterable） */
    searchable?: number
    /** file 类型允许的文件格式编码 */
    fileFormats?: string[]
    /** 是否禁用（design 预览态可设 false 保持真实观感但不落库） */
    disabled?: boolean
    /** 数据源上下文 */
    context?: FieldControlContext
  }>()

  const emit = defineEmits<{ (e: 'update:modelValue', v: unknown): void }>()
  const fileList = ref<UploadUserFile[]>([])

  /** 双向绑定代理：写回父级 modelValue */
  const inner = computed({
    get: () => props.modelValue,
    set: (v) => emit('update:modelValue', v)
  })

  const fileAccept = computed(() =>
    (props.fileFormats || [])
      .map((format) => FILE_FORMAT_MAP[format]?.accept)
      .filter(Boolean)
      .join(',')
  )

  watch(
    () => props.modelValue,
    (value) => {
      if (!Array.isArray(value)) return
      fileList.value = value.map((name, index) => ({
        name: typeof name === 'string' ? name : String(name),
        uid: -index - 1,
        status: 'success'
      }))
    },
    { immediate: true }
  )

  function syncFiles(file: UploadFile, files: UploadFile[]) {
    // 新选入的文件超过单文件上限：从列表剔除并提示，不写回表单值
    if (file.status === 'ready' && isUploadOversize(file.size)) {
      ElMessage.error(uploadOversizeMessage(file.name))
      files = files.filter((f) => f.uid !== file.uid)
      fileList.value = files
    }
    emit(
      'update:modelValue',
      files.map((file) => file.name)
    )
  }

  // 按渲染形态归类，减少模板分支（与 FieldTypePreview 的分类保持一致口径）
  const kind = computed(() => {
    const t = props.fieldType
    if (['text', 'phone', 'email'].includes(t)) return 'input'
    if (['number', 'amount'].includes(t)) return 'number'
    if (['select', 'multiSelect'].includes(t)) return 'select'
    if (['radio'].includes(t)) return 'radio'
    if (['checkbox'].includes(t)) return 'checkbox'
    if (['date', 'datetime'].includes(t)) return 'date'
    if (['cascader', 'address'].includes(t)) return 'cascader'
    if (['member', 'department'].includes(t)) return 'tree'
    return t
  })

  // 选项类字段候选项：归一化为 {label,value}，兼容名称字符串与编码对象两种来源。
  // 占位示例只给设计器画布（未注入该字段数据源）；业务表单已注入但为空时保持空，
  // 否则「选项一/二/三」会被当作真实值保存
  /** 选项/树的登记键：与 dataSources 同口径按数据键，未传时退回编码（设计器画布等） */
  const sourceKey = computed(() => props.dataKey || props.dictCode || '')

  const options = computed<{ label: string; value: unknown }[]>(() => {
    const map = props.context?.optionsMap || {}
    const key = sourceKey.value
    const list = key ? map[key] : undefined
    const injected = !!key && key in map
    const src = list && list.length ? list : injected ? [] : ['选项一', '选项二', '选项三']
    const base = src.map((it) =>
      typeof it === 'string' ? { label: it, value: it } : { label: it.label, value: it.value }
    )
    return withCurrentDisabled(base)
  })

  /**
   * 补回当前值对应的已停用项：存量记录的值已停用时，单选组不选中、下拉显示裸编码，用户看不出当前值
   * 只补「当前值命中、且不在启用项里」的停用项；按 String(value) 去重，多选数组重复值不会产生重复 key
   */
  function withCurrentDisabled(base: { label: string; value: unknown }[]) {
    const disabled = props.context?.disabledOptionsMap?.[sourceKey.value]
    if (!disabled?.length) return base
    const current = Array.isArray(props.modelValue) ? props.modelValue : [props.modelValue]
    const seen = new Set(base.map((o) => String(o.value)))
    const extra: { label: string; value: unknown }[] = []
    for (const v of current) {
      if (v === null || v === undefined || v === '' || seen.has(String(v))) continue
      const hit = disabled.find((o) => String(o.value) === String(v))
      if (!hit) continue
      seen.add(String(v))
      // 候选值用当前值本身：控件按严格相等判断选中，编码数字/字符串不一致时也能选中
      extra.push({ label: `${hit.label}（已停用）`, value: v })
    }
    return extra.length ? [...base, ...extra] : base
  }

  // 级联/树数据源
  const treeData = computed<TreeOption[]>(() => {
    const map = props.context?.treeMap || {}
    const key = sourceKey.value
    return (key && map[key]) || []
  })

  // 树无数据时的空态提示：区分「数据源未注入」与「加载后确无可选项」
  const treeEmptyText = computed(() =>
    props.fieldType === 'member' ? '暂无可选人员' : '暂无可选部门'
  )

  // 日期控件的具体类型（date / datetime）
  const dateType = computed(() => (props.fieldType === 'datetime' ? 'datetime' : 'date'))
  // 绑定值存字符串而非 Date：与种子/手写表单口径一致，避免落库成 Date、按 UTC 序列化差一天
  const dateValueFormat = computed(() =>
    props.fieldType === 'datetime' ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD'
  )

  // 金额/数字后缀
  const numberControls = computed(() => props.fieldType === 'amount')

  // 兜底提示语
  const ph = computed(() => props.placeholder || '请输入')
</script>
