<!-- 分支机构二级弹窗：编辑单条分支机构信息，字段由「页面字段编排」配置驱动
     （bidding/bidding_credit/credit_basic_branch_form），公司名称与所属省份必填，确定后回传父级子表 -->
<template>
  <ElDialog
    :model-value="modelValue"
    :title="isEditing ? '编辑分支机构' : '添加分支机构'"
    width="560px"
    append-to-body
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="handleClosed"
  >
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_credit"
      sub-module="credit_basic_branch_form"
      label-width="90px"
      @loaded="onLoaded"
    />
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" @click="handleConfirm">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { CompanyBranch } from '@/api/enterpriseCredit'

  const props = defineProps<{ modelValue: boolean; branch: CompanyBranch | null }>()
  const emit = defineEmits<{
    'update:modelValue': [v: boolean]
    save: [data: CompanyBranch]
  }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const isEditing = ref(false)
  const initialModel = (): CompanyBranch => ({
    companyName: '',
    registerAddress: '',
    leader: '',
    establishDate: '',
    province: ''
  })

  // 首次打开时 ElDialog 内容懒渲染，运行时组件尚未挂载，需等 @loaded 后再回填
  let pendingModel: CompanyBranch | null = null

  function applyModel(model: CompanyBranch) {
    runtimeRef.value?.setModel({ ...model } as Record<string, unknown>)
  }

  // 打开时载入待编辑数据；branch 为空表示新增
  watch(
    () => props.modelValue,
    (open) => {
      if (!open) return
      isEditing.value = !!props.branch
      const model = props.branch ? { ...initialModel(), ...props.branch } : initialModel()
      if (runtimeRef.value) applyModel(model)
      else pendingModel = model
    }
  )

  function onLoaded() {
    if (pendingModel) {
      applyModel(pendingModel)
      pendingModel = null
    }
  }

  async function handleConfirm() {
    const runtime = runtimeRef.value
    if (!runtime) return
    if (!(await runtime.validate())) return
    const model = runtime.getModel()
    emit('save', {
      companyName: model.companyName as string,
      registerAddress: model.registerAddress as string,
      leader: model.leader as string,
      establishDate: model.establishDate as string,
      province: model.province as string
    })
    emit('update:modelValue', false)
  }

  function handleClosed() {
    runtimeRef.value?.setModel({ ...initialModel() } as Record<string, unknown>)
    pendingModel = null
  }
</script>
