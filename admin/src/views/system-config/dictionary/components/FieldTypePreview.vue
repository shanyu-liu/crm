<!-- 字段类型预览：按字段类型渲染只读的业务录入控件样例，供字典表单、概览面板、设计器画布复用 -->
<template>
  <div class="field-type-preview">
    <!-- 文本类输入：单行文本/手机/邮箱/数字/金额，差异仅在提示语与后缀 -->
    <ElInput v-if="kind === 'input'" model-value="" :placeholder="resolvedPlaceholder" disabled>
      <template v-if="inputSuffix" #suffix>{{ inputSuffix }}</template>
    </ElInput>

    <!-- 多行文本 -->
    <ElInput
      v-else-if="fieldType === 'textarea'"
      model-value=""
      type="textarea"
      :rows="2"
      :placeholder="resolvedPlaceholder"
      disabled
    />

    <!-- 下拉单选 / 下拉多选 -->
    <div v-else-if="kind === 'select'" class="select-preview">
      <ElSelect
        fit-input-width
        :model-value="selectPreviewValue"
        :multiple="fieldType === 'multiSelect'"
        :filterable="searchable === 1"
        :placeholder="resolvedPlaceholder"
        disabled
        style="width: 100%"
      >
        <ElOption v-for="it in previewItems" :key="it" :label="it" :value="it" />
      </ElSelect>
      <span v-if="searchable === 1" class="searchable-hint">支持关键词检索</span>
    </div>

    <!-- 单选组 -->
    <ElRadioGroup v-else-if="fieldType === 'radio'" model-value="" disabled>
      <ElRadio v-for="it in previewItems" :key="it" :value="it">{{ it }}</ElRadio>
    </ElRadioGroup>

    <!-- 多选组 -->
    <ElCheckboxGroup v-else-if="fieldType === 'checkbox'" :model-value="[]" disabled>
      <ElCheckbox v-for="it in previewItems" :key="it" :value="it">{{ it }}</ElCheckbox>
    </ElCheckboxGroup>

    <!-- 日期 / 日期时间 -->
    <ElInput v-else-if="kind === 'date'" model-value="" :placeholder="resolvedPlaceholder" disabled>
      <template #suffix
        ><ElIcon><Calendar /></ElIcon
      ></template>
    </ElInput>

    <!-- 级联选择 / 地址（省市区）：多级下拉形态一致 -->
    <ElInput
      v-else-if="kind === 'cascader'"
      model-value=""
      :placeholder="resolvedPlaceholder"
      disabled
    >
      <template #suffix
        ><ElIcon><ArrowDown /></ElIcon
      ></template>
    </ElInput>

    <!-- 成员 / 部门：点选弹层形态，预览为带图标的选择框 -->
    <ElInput
      v-else-if="kind === 'picker'"
      model-value=""
      :placeholder="resolvedPlaceholder"
      disabled
    >
      <template #suffix>
        <ElIcon><component :is="fieldType === 'department' ? OfficeBuilding : User" /></ElIcon>
      </template>
    </ElInput>

    <!-- 评分 -->
    <ElRate v-else-if="fieldType === 'rate'" :model-value="0" disabled />

    <!-- 开关 -->
    <ElSwitch v-else-if="fieldType === 'switch'" :model-value="false" disabled />

    <!-- 自动编号：系统按规则自动生成，只读展示 -->
    <ElInput
      v-else-if="fieldType === 'autoNumber'"
      model-value="系统自动生成（如 NO-000001）"
      disabled
    />

    <!-- 图片上传 -->
    <div v-else-if="fieldType === 'image'" class="upload-preview">
      <div class="image-slot"
        ><ElIcon><Picture /></ElIcon
      ></div>
      <span class="file-format-hint">业务表单中上传图片</span>
    </div>

    <!-- 附件上传 -->
    <div v-else-if="fieldType === 'file'" class="upload-preview">
      <ElButton :icon="Upload" disabled>点击上传附件</ElButton>
      <FileUploadTip :accept="fileFormatAccept" :max-size-mb="0" />
    </div>

    <!-- 兜底：未知类型按单行文本预览 -->
    <ElInput v-else model-value="" :placeholder="resolvedPlaceholder" disabled />
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import {
    Calendar,
    Upload,
    ArrowDown,
    Picture,
    User,
    OfficeBuilding
  } from '@element-plus/icons-vue'
  import { FILE_FORMAT_MAP, type DictFieldType } from '@/api/dictionary'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'

  const props = defineProps<{
    /** 字段类型 */
    fieldType: DictFieldType
    /** file 类型允许的文件格式编码列表 */
    fileFormats?: string[]
    /** select 类型的示例选项名称（概览面板传入真实字典项，表单弹窗可不传） */
    sampleItems?: string[]
    /** select 类型是否可搜索：1 可检索 / 0 仅下拉，反映到预览的 filterable */
    searchable?: number
    /** 自定义提示语，为空时按类型取默认提示 */
    placeholder?: string
  }>()

  // 各类型默认提示语，未配 placeholder 时兜底
  const DEFAULT_PLACEHOLDER: Partial<Record<DictFieldType, string>> = {
    text: '业务表单中的文本输入框',
    textarea: '业务表单中的多行文本框',
    number: '业务表单中的数字输入框',
    amount: '业务表单中的金额输入框',
    phone: '业务表单中的手机号输入框',
    email: '业务表单中的邮箱输入框',
    select: '业务表单中的下拉选项',
    multiSelect: '业务表单中的多选下拉',
    date: '业务表单中的日期选择器',
    datetime: '业务表单中的日期时间选择器',
    cascader: '业务表单中的级联选择',
    address: '业务表单中的省市区选择',
    member: '业务表单中选择成员',
    department: '业务表单中选择部门'
  }

  // 按渲染形态归类，减少模板分支
  const kind = computed(() => {
    const t = props.fieldType
    if (['text', 'number', 'amount', 'phone', 'email'].includes(t)) return 'input'
    if (['select', 'multiSelect'].includes(t)) return 'select'
    if (['date', 'datetime'].includes(t)) return 'date'
    if (['cascader', 'address'].includes(t)) return 'cascader'
    if (['member', 'department'].includes(t)) return 'picker'
    return t
  })

  // 提示语：可搜索下拉优先提示检索能力，其余用自定义或类型默认
  const resolvedPlaceholder = computed(() => {
    if (props.fieldType === 'select' && props.searchable === 1) return '业务表单中可输入关键词检索'
    return props.placeholder || DEFAULT_PLACEHOLDER[props.fieldType] || '业务表单录入'
  })

  // 数字/金额输入框后缀：金额显示币种符号，数字显示占位
  const inputSuffix = computed(() => {
    if (props.fieldType === 'amount') return '￥'
    if (props.fieldType === 'number') return '123'
    return ''
  })

  // 下拉预览的示例项：优先用真实字典项，否则用占位示例
  const previewItems = computed(() =>
    props.sampleItems?.length ? props.sampleItems : ['选项一', '选项二', '选项三']
  )
  // 单选下拉回显首项，多选/选项组不预置回显
  const selectPreviewValue = computed(() =>
    props.fieldType === 'multiSelect' ? [] : previewItems.value[0] || ''
  )

  // 附件格式提示：以配置中实际的 accept 后缀作为展示依据
  const fileFormatAccept = computed(() => {
    const formats = props.fileFormats || []
    return formats
      .map((f) => FILE_FORMAT_MAP[f]?.accept)
      .filter(Boolean)
      .join(',')
  })
</script>

<style lang="scss" scoped>
  .field-type-preview {
    width: 100%;

    // 下拉预览：控件 + 可检索标注
    .select-preview {
      display: flex;
      align-items: center;
      gap: 10px;

      .searchable-hint {
        flex-shrink: 0;
        font-size: 12px;
        color: var(--el-color-primary);
      }
    }

    // 附件/图片上传预览：控件 + 格式提示
    .upload-preview {
      display: flex;
      align-items: center;
      gap: 12px;

      // 图片上传占位方块
      .image-slot {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 60px;
        height: 60px;
        border: 1px dashed var(--el-border-color);
        border-radius: 6px;
        color: var(--el-text-color-placeholder);
        font-size: 22px;
      }

      .file-format-hint {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }
  }
</style>
