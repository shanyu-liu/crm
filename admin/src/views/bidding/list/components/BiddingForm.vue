<!-- 招投标项目新增弹窗：包裹 BiddingInfoEdit 表单，支持独立新建、商机转化立项（预填）与快捷创建（直接已中标） -->
<template>
  <ElDrawer v-model="visible" :title="drawerTitle" size="1600px" @closed="emit('closed')">
    <BiddingInfoEdit
      v-if="visible"
      ref="editRef"
      :edit-data="null"
      :prefill="props.prefill"
      :quick="props.quick"
      @success="handleSuccess"
    />
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <!-- 快捷创建：跳过立项审批，按完整必填校验后直接落「已中标」 -->
      <ElButton
        v-if="props.quick"
        type="primary"
        :loading="editRef?.submitting"
        @click="handleConfirm('quick')"
        >确认创建</ElButton
      >
      <template v-else>
        <!-- 保存草稿：项目状态为待提交，只校验项目名称，之后可在详情继续完善再提交 -->
        <ElButton :loading="editRef?.submitting" @click="handleConfirm('draft')">保存草稿</ElButton>
        <ElButton type="primary" :loading="editRef?.submitting" @click="handleConfirm('submit')"
          >提交审批</ElButton
        >
      </template>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch, computed } from 'vue'
  import BiddingInfoEdit from './BiddingInfoEdit.vue'

  defineOptions({ name: 'BiddingForm' })

  // prefill：商机转化立项时透传给表单的预填信息（含来源商机 ID）
  interface BiddingPrefill {
    opportunityId: number
    name?: string
    budget?: number | null
    /** 从来源商机带出的所属客户（行业线随客户派生） */
    customerId?: number | null
    /** 来源商机的客户名称：预填客户不可选时用于提示 */
    customerName?: string
    /** 来源商机名称：用于表单内「来源商机」只读区块展示 */
    opportunityName?: string
    /** 预填标的性质：来源商机由合同到期线索转来时预填「续标」 */
    bidType?: string
    /** 预填原合同 ID：沿来源商机 → 线索 → 到期合同的溯源链带出 */
    originalContractId?: number | null
    /** 投标负责人：立项分配指定的人，表单内锁定不可改 */
    ownerId?: number | null
    ownerName?: string
  }

  // quick：快捷创建（跳过立项审批，创建即已中标）；缺省为常规创建
  const props = defineProps<{ open: boolean; prefill?: BiddingPrefill | null; quick?: boolean }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: []; closed: [] }>()

  const visible = ref(false)
  const drawerTitle = computed(() => {
    if (props.quick) return '快捷创建招投标项目'
    return props.prefill ? '商机转化立项' : '新增招投标项目'
  })
  const editRef = ref<InstanceType<typeof BiddingInfoEdit>>()

  watch(
    () => props.open,
    (val) => (visible.value = val)
  )
  watch(visible, (val) => emit('update:open', val))

  /**
   * 保存草稿 / 提交审批：触发子表单提交，成功后关闭
   * @param mode draft=项目状态待提交；submit=完整校验后发起立项审批（已提交）；quick=快捷创建（已中标）
   */
  async function handleConfirm(mode: 'draft' | 'submit' | 'quick') {
    const ok = await editRef.value?.submit(mode)
    if (ok) visible.value = false
  }

  function handleSuccess() {
    emit('success')
  }
</script>
