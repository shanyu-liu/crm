<!-- 甲方经营单元标签：全系统统一在「甲方经营单元」文字后附释义问号，悬停显示口径说明 -->
<template>
  <span class="form-tip-label">
    {{ text }}
    <ElTooltip :content="BUSINESS_UNIT_TIP" placement="top" :show-after="200">
      <ElIcon class="form-tip-label__icon" tabindex="0" aria-label="甲方经营单元释义">
        <QuestionFilled />
      </ElIcon>
    </ElTooltip>
  </span>
</template>

<script lang="ts">
  /** 甲方经营单元释义：表头提示等无法放组件的位置直接引用此文案 */
  export const BUSINESS_UNIT_TIP = '能直接给业务的部门或者分子公司'
</script>

<script setup lang="ts">
  import { QuestionFilled } from '@element-plus/icons-vue'

  defineOptions({ name: 'BusinessUnitTipLabel' })

  withDefaults(
    defineProps<{
      /** 标签文字，默认「甲方经营单元」；Tab 标题等需带计数时由调用方传入 */
      text?: string
    }>(),
    { text: '甲方经营单元' }
  )
</script>
