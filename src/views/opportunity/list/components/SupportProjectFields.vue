<!-- 支撑型项目专属字段组：仅商机项目类型含「支撑型」时渲染；不含独立 ElForm，prop 走点分路径挂父表单统一校验 -->
<template>
  <div class="support-fields">
    <ElFormItem label="人力资源服务类型" prop="supportFields.laborServiceTypes">
      <ElSelect fit-input-width filterable
        v-model="model.laborServiceTypes"
        multiple
        collapse-tags
        collapse-tags-tooltip
        placeholder="请选择服务类型"
        style="width: 100%"
      >
        <ElOption
          v-for="o in LABOR_SERVICE_OPTIONS"
          :key="o.value"
          :label="o.label"
          :value="o.value"
        />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="服务岗位类型" prop="supportFields.servicePostTypes">
      <ElSelect fit-input-width filterable
        v-model="model.servicePostTypes"
        multiple
        collapse-tags
        collapse-tags-tooltip
        placeholder="请选择岗位类型"
        style="width: 100%"
      >
        <ElOption
          v-for="o in SERVICE_POST_OPTIONS"
          :key="o.value"
          :label="o.label"
          :value="o.value"
        />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="需求人员总规模" prop="supportFields.staffScale">
      <ElInputNumber
        v-model="model.staffScale"
        :min="0"
        :precision="0"
        placeholder="人数"
        style="width: 100%"
      />
    </ElFormItem>
    <ElFormItem label="人员到岗周期要求">
      <ElInput
        v-model="model.arrivalPeriod"
        maxlength="100"
        placeholder="如：签约后 15 个工作日内到岗"
      />
    </ElFormItem>
    <ElFormItem label="服务合同周期">
      <ElInput
        v-model="model.serviceContractPeriod"
        maxlength="100"
        placeholder="如：1 年，可续签"
      />
    </ElFormItem>
    <ElFormItem label="社保公积金缴纳要求">
      <ElInput
        v-model="model.socialSecurityReq"
        type="textarea"
        :rows="2"
        maxlength="300"
        placeholder="说明社保、公积金缴纳基数与比例要求"
      />
    </ElFormItem>
    <ElFormItem label="薪酬福利标准">
      <ElInput
        v-model="model.salaryStandard"
        type="textarea"
        :rows="2"
        maxlength="300"
        placeholder="说明薪酬结构与福利标准"
      />
      <FileUploadField
        v-model="model.salaryStandardFile"
        accept="pdf/word/excel"
        class="field-file"
      />
    </ElFormItem>
    <ElFormItem label="人员管理要求">
      <ElInput
        v-model="model.staffMgmtReq"
        type="textarea"
        :rows="2"
        maxlength="300"
        placeholder="说明考勤、考核、退换人等管理要求"
      />
      <FileUploadField v-model="model.staffMgmtFile" accept="pdf/word/excel" class="field-file" />
    </ElFormItem>
    <ElFormItem label="项目服务地点">
      <ElCascader
        v-model="model.serviceLocations"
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
    <ElFormItem label="要求驻点服务人数">
      <ElInput
        v-model="model.stationedStaffCount"
        maxlength="100"
        placeholder="如：广州驻点 5 人"
      />
    </ElFormItem>
  </div>
</template>

<script setup lang="ts">
  import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
  import {
    LABOR_SERVICE_OPTIONS,
    SERVICE_POST_OPTIONS,
    type SupportFields
  } from '@/api/opportunity'
  import FileUploadField from '@/views/bidding/credit/components/FileUploadField.vue'

  defineOptions({ name: 'SupportProjectFields' })

  // 支撑型字段对象双向绑定；父级以 v-model 传入 form.supportFields
  const model = defineModel<SupportFields>({ required: true })

  // 省市级联：允许只选到省或下钻到市（checkStrictly），多选
  const regionCascaderProps = {
    expandTrigger: 'hover' as const,
    checkStrictly: true,
    multiple: true
  }
</script>

<style lang="scss" scoped>
  .support-fields {
    width: 100%;

    // 文本域下方的附件占位控件，留出间距
    .field-file {
      margin-top: 8px;
    }
  }
</style>
