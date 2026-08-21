<!-- 用印申请弹窗：配置驱动（页面字段编排生效）。用印类型走 extraOptions，
     关联项目/用印份数/附件走插槽；仅新增，提交后进入审批流程（部门经理→总经理）。 -->
<template>
  <ElDrawer v-model="visible" title="发起用印申请" size="960px">
    <!-- v-if 保证每次打开重新挂载，触发引擎清空回填 -->
    <DynamicFormRuntime
      v-if="visible"
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_fee"
      sub-module="seal_form"
      label-width="100px"
      :extra-options="extraOptions"
      @loaded="onLoaded"
    >
      <!-- 关联项目：由项目详情发起时锁定，选中联动项目名称 -->
      <template #field:biddingId="{ value, set }">
        <ElSelect fit-input-width
          :model-value="value as number | undefined"
          placeholder="请选择项目"
          filterable
          :disabled="lockBidding"
          style="width: 100%"
          @update:model-value="(v: any) => onBiddingChange(v, set)"
        >
          <ElOption v-for="b in biddingOptions" :key="b.id" :label="b.name" :value="b.id" />
        </ElSelect>
      </template>
      <!-- 用印份数：整数步进器，1-99 -->
      <template #field:copies="{ value, set }">
        <ElInputNumber
          :model-value="(value as number) ?? 1"
          :min="1"
          :max="99"
          style="width: 100%"
          @update:model-value="set"
        />
      </template>
      <!-- 附件：文件名占位 -->
      <template #field:attachment="{ value, set }">
        <FeeFileField :model-value="value as string" @update:model-value="set" />
      </template>
    </DynamicFormRuntime>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { addSeal, type SealApply } from '@/api/biddingFee'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import FeeFileField from './FeeFileField.vue'

  defineOptions({ name: 'SealForm' })

  const props = defineProps<{
    open: boolean
    /** 预设关联项目（由项目详情发起时传入，锁定项目不可更改） */
    presetBidding?: { id: number; name: string } | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const SEAL_TYPES = ['公章', '合同专用章', '财务专用章', '法人章']

  // 编码枚举选项注入引擎：用印类型为「值=标签」字符串枚举
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    sealType: SEAL_TYPES
  }))

  const visible = ref(false)
  const submitting = ref(false)
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const biddingOptions = ref<Bidding[]>([])
  // 带预设项目时锁定关联项目选择
  const lockBidding = computed(() => !!props.presetBidding)
  // 关联项目名称联动
  const biddingName = ref('')

  /** 加载关联项目选项 */
  async function loadBiddingOptions() {
    try {
      const { data } = await getBiddingList({ page: 1, pageSize: 200 })
      biddingOptions.value = data?.list || []
    } catch {
      biddingOptions.value = []
    }
  }

  /** 选择关联项目：写回引擎模型并联动带出项目名称 */
  function onBiddingChange(id: number | undefined, set: (v: unknown) => void) {
    set(id)
    biddingName.value = biddingOptions.value.find((b) => b.id === id)?.name || ''
  }

  /** 引擎配置加载完成：清空并按预设项目预填（仅新增） */
  function onLoaded(_fields: PlacementFieldItem[]) {
    const rt = runtimeRef.value
    if (!rt) return
    rt.setModel({
      biddingId: props.presetBidding?.id,
      sealType: '',
      copies: 1,
      reason: '',
      attachment: ''
    })
    biddingName.value = props.presetBidding?.name || ''
  }

  // 弹窗开合：打开时加载项目选项，关闭时回传父级
  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) loadBiddingOptions()
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 提交：校验 → 取模型 → 并入项目名称 → 新增用印申请 */
  async function handleSubmit() {
    const rt = runtimeRef.value
    if (!rt) return
    const ok = await rt.validate()
    if (!ok) return
    try {
      submitting.value = true
      const model = rt.getModel() as Partial<SealApply>
      await addSeal({ ...model, biddingName: biddingName.value })
      ElMessage.success('用印申请已提交')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }
</script>
