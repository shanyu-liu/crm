<!--
  交付信息表单：随合同交付业务类别（支撑型/自营型、紧密型）动态渲染对应字段
  说明：因两类字段合计数十项，内联主表单会超单文件行数上限，故 schema 驱动独立封装
-->
<template>
  <div class="delivery-info-form">
    <ElDivider content-position="left">交付信息（{{ category }}）</ElDivider>
    <ElForm ref="formRef" :model="model" :rules="rules" label-width="150px">
      <ElRow :gutter="20">
        <ElCol
          v-for="field in schema"
          :key="field.prop"
          :span="field.type === 'textarea' ? 24 : field.span || 12"
        >
          <ElFormItem :label="field.label" :prop="field.prop">
            <!-- 下拉选择 -->
            <ElSelect
              v-if="field.type === 'select'"
              v-model="model[field.prop]"
              :placeholder="`请选择${field.label}`"
              clearable
              style="width: 100%"
            >
              <ElOption v-for="opt in field.options" :key="opt" :label="opt" :value="opt" />
            </ElSelect>
            <!-- 数字输入 -->
            <ElInputNumber
              v-else-if="field.type === 'number'"
              v-model="model[field.prop]"
              :min="0"
              :precision="2"
              :controls="false"
              :placeholder="`请输入${field.label}`"
              style="width: 100%"
            />
            <!-- 多行文本 -->
            <ElInput
              v-else-if="field.type === 'textarea'"
              v-model="model[field.prop]"
              type="textarea"
              :rows="2"
              :maxlength="field.maxlength"
              :placeholder="`请输入${field.label}`"
            />
            <!-- 单行文本 -->
            <ElInput
              v-else
              v-model="model[field.prop]"
              :maxlength="field.maxlength"
              :placeholder="`请输入${field.label}`"
            >
              <template v-if="field.unit" #append>{{ field.unit }}</template>
            </ElInput>
          </ElFormItem>
        </ElCol>
      </ElRow>
    </ElForm>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import type { FormInstance, FormRules } from 'element-plus'
  import { getDeliverySchema, type DeliveryFormData, type FieldSchema } from './deliveryInfoSchema'

  defineOptions({ name: 'DeliveryInfoForm' })

  const props = defineProps<{
    /** 交付业务类别：支撑型/自营型 | 紧密型 */
    category: string
    /** 交付信息数据 */
    modelValue: DeliveryFormData
  }>()
  const emit = defineEmits<{ 'update:modelValue': [value: DeliveryFormData] }>()

  const formRef = ref<FormInstance>()

  // 当前类别对应的字段清单
  const schema = computed<FieldSchema[]>(() => getDeliverySchema(props.category))

  // 双向绑定：本地代理，变更时同步父级
  // 交付信息为动态键表单，同一 v-model 需承载不同控件（下拉/数字/文本）的值类型，故用动态值容器
  const model = ref<Record<string, any>>({ ...props.modelValue })
  watch(
    () => props.modelValue,
    (val) => {
      if (val !== model.value) model.value = { ...val }
    }
  )
  watch(model, (val) => emit('update:modelValue', val), { deep: true })

  // 校验规则：随字段值动态生成，条件必填实时生效
  const rules = computed<FormRules>(() => {
    const result: FormRules = {}
    for (const field of schema.value) {
      const isRequired = field.required || field.requiredWhen?.(model.value)
      if (isRequired) {
        result[field.prop] = [
          {
            required: true,
            message: `请${field.type === 'select' ? '选择' : '输入'}${field.label}`,
            trigger: field.type === 'select' || field.type === 'number' ? 'change' : 'blur'
          }
        ]
      }
    }
    return result
  })

  /** 校验交付信息表单，供父组件提交前调用 */
  async function validate(): Promise<boolean> {
    if (!formRef.value) return true
    return formRef.value.validate().then(
      () => true,
      () => false
    )
  }

  defineExpose({ validate })
</script>

<style lang="scss" scoped>
  .delivery-info-form {
    margin-top: 8px;
  }
</style>
