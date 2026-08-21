<!-- 紧密型项目专属字段组：仅商机项目类型含「紧密型」时渲染；不含独立 ElForm，prop 走点分路径挂父表单统一校验 -->
<template>
  <div class="compact-fields">
    <ElFormItem label="工程分包类型" prop="compactFields.subcontractTypes">
      <ElSelect fit-input-width filterable
        v-model="model.subcontractTypes"
        multiple
        collapse-tags
        collapse-tags-tooltip
        placeholder="请选择分包类型"
        style="width: 100%"
      >
        <ElOption
          v-for="o in SUBCONTRACT_OPTIONS"
          :key="o.value"
          :label="o.label"
          :value="o.value"
        />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="项目地点">
      <ElCascader
        v-model="model.projectLocations"
        :options="CHINA_REGIONS"
        :props="regionCascaderProps"
        filterable
        clearable
        collapse-tags
        collapse-tags-tooltip
        placeholder="选择省 / 市，可多选"
        style="width: 100%"
      />
    </ElFormItem>
    <ElFormItem label="项目总工期">
      <ElInput v-model="model.totalDuration" maxlength="100" placeholder="如：180 个日历天" />
    </ElFormItem>
    <ElFormItem label="核心工程量清单">
      <FileUploadField v-model="model.engineeringListFile" accept="pdf/excel" />
    </ElFormItem>
    <ElFormItem label="工程质量验收标准">
      <ElInput
        v-model="model.qualityStandard"
        type="textarea"
        :rows="2"
        maxlength="300"
        placeholder="说明验收标准与依据规范"
      />
      <FileUploadField v-model="model.qualityStandardFile" accept="pdf/word" class="field-file" />
    </ElFormItem>
    <ElFormItem label="经济责任承担" prop="compactFields.economicResponsibility">
      <ElSelect fit-input-width filterable
        v-model="model.economicResponsibility"
        placeholder="请选择经济责任承担方"
        style="width: 100%"
      >
        <ElOption
          v-for="o in ECONOMIC_RESP_OPTIONS"
          :key="o.value"
          :label="o.label"
          :value="o.value"
        />
      </ElSelect>
    </ElFormItem>
  </div>
</template>

<script setup lang="ts">
  import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
  import { SUBCONTRACT_OPTIONS, ECONOMIC_RESP_OPTIONS, type CompactFields } from '@/api/opportunity'
  import FileUploadField from '@/views/bidding/credit/components/FileUploadField.vue'

  defineOptions({ name: 'CompactProjectFields' })

  // 紧密型字段对象双向绑定；父级以 v-model 传入 form.compactFields
  const model = defineModel<CompactFields>({ required: true })

  // 省市级联：允许只选到省或下钻到市（checkStrictly），多选
  const regionCascaderProps = {
    expandTrigger: 'hover' as const,
    checkStrictly: true,
    multiple: true
  }
</script>

<style lang="scss" scoped>
  .compact-fields {
    width: 100%;

    // 文本域下方的附件占位控件，留出间距
    .field-file {
      margin-top: 8px;
    }
  }
</style>
