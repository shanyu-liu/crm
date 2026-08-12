<!-- 归档确认弹窗：档案管理员收到纸质合同后确认归档，录入档案编号与存放位置。
     实际接收份数/档案编号/存放位置/归档备注由「页面字段编排」配置驱动（contract/contract_archive/archive_confirm）。
     顶部合同信息为只读上下文，不入编排。 -->
<template>
  <ElDialog v-model="visible" title="归档确认" width="560px" @closed="handleClosed">
    <ElDescriptions v-if="record" :column="2" border size="small" class="rec-info">
      <ElDescriptionsItem label="合同编号">{{ record.contractCode }}</ElDescriptionsItem>
      <ElDescriptionsItem label="纸质份数">{{ record.paperCount }}</ElDescriptionsItem>
      <ElDescriptionsItem label="合同名称" :span="2">{{ record.contractName }}</ElDescriptionsItem>
    </ElDescriptions>
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="contract"
      sub-page="contract_archive"
      sub-module="archive_confirm"
      label-width="110px"
      @loaded="onLoaded"
    />
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确认归档</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { confirmArchive, type ArchiveRecord } from '@/api/contractFlow'

  defineOptions({ name: 'ArchiveConfirmDialog' })

  const props = defineProps<{ open: boolean; record: ArchiveRecord | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitting = ref(false)
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()

  const initialModel = () => ({
    receivedCount: 1,
    archiveNo: '',
    location: '',
    archiveNote: ''
  })

  // 首次打开时 ElDialog 内容懒渲染，运行时组件尚未挂载，需等 @loaded 后再回填默认值
  let pendingDefaults = false

  // 打开时默认实际接收份数 = 纸质份数
  function applyDefaults() {
    if (!props.record) return
    runtimeRef.value?.setModel({ ...initialModel(), receivedCount: props.record.paperCount })
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.record) {
        // 组件已挂载（二次及以后）直接回填；首次未挂载则挂起，等 onLoaded 消费
        if (runtimeRef.value) applyDefaults()
        else pendingDefaults = true
      }
    }
  )

  function onLoaded() {
    if (pendingDefaults && visible.value) {
      applyDefaults()
      pendingDefaults = false
    }
  }
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    const runtime = runtimeRef.value
    if (!props.record || !runtime) return
    if (!(await runtime.validate())) return
    submitting.value = true
    try {
      const model = runtime.getModel()
      await confirmArchive(props.record.id, {
        receivedCount: model.receivedCount as number,
        archiveNo: model.archiveNo as string,
        location: model.location as string,
        archiveNote: (model.archiveNote as string) || undefined
      })
      ElMessage.success('归档成功')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function handleClosed() {
    runtimeRef.value?.setModel(initialModel())
  }
</script>

<style lang="scss" scoped>
  .rec-info {
    margin-bottom: 16px;
  }
</style>
