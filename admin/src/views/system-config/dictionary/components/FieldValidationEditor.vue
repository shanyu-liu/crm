<!-- 字段校验规则编辑器：按字段类型分类呈现校验项（长度/数值区间/正则/唯一），改完上抛父级保存 -->
<template>
  <div v-if="hasAnyRule" class="validation-editor">
    <!-- 文本类：字符数区间 -->
    <ElFormItem v-if="isTextual" label="字符数限制">
      <div class="range-row">
        <ElInputNumber
          v-model="draft.minLength"
          :min="0"
          :max="MAX_LEN"
          :controls="false"
          placeholder="最少"
          class="range-input"
          @change="apply"
        />
        <span class="range-sep">~</span>
        <ElInputNumber
          v-model="draft.maxLength"
          :min="0"
          :max="MAX_LEN"
          :controls="false"
          placeholder="最多"
          class="range-input"
          @change="apply"
        />
      </div>
      <div class="field-tip">留空表示不限制；两端相同表示定长（如 18 位统一社会信用代码）</div>
    </ElFormItem>

    <!-- 数字类：取值区间 -->
    <ElFormItem v-if="isNumeric" label="取值范围">
      <div class="range-row">
        <ElInputNumber
          v-model="draft.min"
          :controls="false"
          placeholder="最小值"
          class="range-input"
          @change="apply"
        />
        <span class="range-sep">~</span>
        <ElInputNumber
          v-model="draft.max"
          :controls="false"
          placeholder="最大值"
          class="range-input"
          @change="apply"
        />
      </div>
      <div class="field-tip">留空表示不限制</div>
    </ElFormItem>

    <!-- 文本类：正则格式 -->
    <ElFormItem v-if="isTextual" label="格式校验">
      <ElSelect
        v-model="draft.regexPreset"
        clearable
        placeholder="不校验格式"
        class="full-width"
        @change="onPresetChange"
      >
        <ElOption v-for="p in REGEX_PRESETS" :key="p.code" :label="p.label" :value="p.code" />
      </ElSelect>
      <ElInput
        v-if="draft.regexPreset === 'custom'"
        v-model="draft.regexCustom"
        class="custom-regex"
        placeholder="请输入正则表达式，如 ^[A-Z]{2}\d{6}$"
        @blur="apply"
      />
      <div v-if="regexError" class="field-error">{{ regexError }}</div>
      <div v-else-if="presetPattern" class="field-tip">校验式：{{ presetPattern }}</div>
    </ElFormItem>

    <!-- 唯一性 -->
    <ElFormItem v-if="supportsUnique" label="唯一性">
      <ElSwitch v-model="draft.unique" @change="apply" />
      <div class="field-tip">
        开启后该字段值不允许重复：新增、编辑提交时对已有数据查重；Excel
        导入额外校验同一份文件内的重复。仅对客户、关键人、经营单元、线索、商机、招投标、合同的基本信息录入生效
      </div>
    </ElFormItem>
  </div>
</template>

<script setup lang="ts">
  import { reactive, computed, watch, ref } from 'vue'
  import { REGEX_PRESETS, type FieldValidation, type DictFieldType } from '@/api/dictionary'

  const props = defineProps<{
    /** 当前字段类型，决定显示哪些校验项 */
    fieldType: DictFieldType
    /** 已保存的校验配置，null 表示未配置 */
    modelValue?: FieldValidation | null
  }>()

  const emit = defineEmits<{
    /** 校验配置变更（已剔除空值，无任何配置时抛 null） */
    change: [value: FieldValidation | null]
  }>()

  /** 字符数上限：与文本字段的落库长度保持同一量级，防止填出无意义的巨大值 */
  const MAX_LEN = 9999

  // 支持长度与正则校验的文本类字段
  const TEXTUAL_TYPES: DictFieldType[] = ['text', 'textarea', 'phone', 'email']
  // 支持数值区间校验的字段
  const NUMERIC_TYPES: DictFieldType[] = ['number', 'amount']

  const draft = reactive<{
    minLength: number | null
    maxLength: number | null
    min: number | null
    max: number | null
    regexPreset: FieldValidation['regexPreset']
    regexCustom: string
    unique: boolean
  }>({
    minLength: null,
    maxLength: null,
    min: null,
    max: null,
    regexPreset: null,
    regexCustom: '',
    unique: false
  })

  // 自定义正则的语法错误提示，非空时不提交该项
  const regexError = ref('')

  const isTextual = computed(() => TEXTUAL_TYPES.includes(props.fieldType))
  const isNumeric = computed(() => NUMERIC_TYPES.includes(props.fieldType))
  // 唯一性对文本与数字都有意义，日期/下拉/附件等不提供
  const supportsUnique = computed(() => isTextual.value || isNumeric.value)
  // 无任何可配项的字段类型（date/select/file 等）整块不渲染
  const hasAnyRule = computed(() => isTextual.value || isNumeric.value)

  // 选中预设时展示其内置正则源串，便于确认；custom 不展示（由输入框自己承载）
  const presetPattern = computed(() => {
    if (!draft.regexPreset || draft.regexPreset === 'custom') return ''
    return REGEX_PRESETS.find((p) => p.code === draft.regexPreset)?.pattern || ''
  })

  // 外部配置变化时回填草稿
  watch(
    () => props.modelValue,
    (v) => {
      draft.minLength = v?.minLength ?? null
      draft.maxLength = v?.maxLength ?? null
      draft.min = v?.min ?? null
      draft.max = v?.max ?? null
      draft.regexPreset = v?.regexPreset ?? null
      draft.regexCustom = v?.regexCustom || ''
      draft.unique = !!v?.unique
      regexError.value = ''
    },
    { immediate: true, deep: true }
  )

  /** 切换预设：切离 custom 时清掉自定义源串与错误态，避免残留脏值落库 */
  function onPresetChange() {
    if (draft.regexPreset !== 'custom') {
      draft.regexCustom = ''
      regexError.value = ''
    }
    apply()
  }

  /**
   * 校验草稿自身的合法性，返回错误文案；合法返回空串。
   * 只拦「填了但不合法」，留空一律视为不限制
   */
  function validateDraft(): string {
    if (draft.minLength != null && draft.maxLength != null && draft.maxLength < draft.minLength) {
      return '最多字符数不能小于最少字符数'
    }
    if (draft.min != null && draft.max != null && draft.max < draft.min) {
      return '最大值不能小于最小值'
    }
    if (draft.regexPreset === 'custom' && draft.regexCustom) {
      try {
        new RegExp(draft.regexCustom)
      } catch {
        return '正则表达式语法不正确'
      }
    }
    return ''
  }

  /** 归并草稿为落库形态：剔除未配置项，整体无配置时返回 null */
  function toValidation(): FieldValidation | null {
    const v: FieldValidation = {}
    if (isTextual.value) {
      if (draft.minLength != null) v.minLength = draft.minLength
      if (draft.maxLength != null) v.maxLength = draft.maxLength
      if (draft.regexPreset) {
        v.regexPreset = draft.regexPreset
        // 仅 custom 需要随附源串，预设的源串从 REGEX_PRESETS 查表得到，不冗余落库
        if (draft.regexPreset === 'custom' && draft.regexCustom) v.regexCustom = draft.regexCustom
      }
    }
    if (isNumeric.value) {
      if (draft.min != null) v.min = draft.min
      if (draft.max != null) v.max = draft.max
    }
    if (draft.unique) v.unique = true
    return Object.keys(v).length ? v : null
  }

  /** 校验通过后上抛变更；不通过只提示、不提交，避免写入脏配置 */
  function apply() {
    const error = validateDraft()
    regexError.value = error
    if (error) return
    emit('change', toValidation())
  }
</script>

<style lang="scss" scoped>
  .validation-editor {
    .range-row {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
    }

    // 区间输入框等分剩余宽度，保证两端对称
    .range-input {
      flex: 1;
      min-width: 0;
    }

    .range-sep {
      flex-shrink: 0;
      color: var(--el-text-color-secondary);
    }

    .full-width {
      width: 100%;
    }

    // 自定义正则输入框与上方预设下拉留出间距
    .custom-regex {
      margin-top: 8px;
    }

    .field-tip {
      margin-top: 4px;
      font-size: 12px;
      line-height: 1.4;
      color: var(--el-text-color-secondary);
    }

    .field-error {
      margin-top: 4px;
      font-size: 12px;
      line-height: 1.4;
      color: var(--el-color-danger);
    }
  }
</style>
