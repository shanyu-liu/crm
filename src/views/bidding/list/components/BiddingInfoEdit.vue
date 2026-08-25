<!-- 招投标基本信息编辑表单：配置驱动（页面字段编排生效），常规字段走引擎渲染，
     投标截止/开标时间（已投标冻结）、投标负责人、关联合同走字段插槽；
     投标状态仅编辑态显示、含冻结/结果提示走固定分区。通过 ref 暴露 submit()。 -->
<template>
  <div class="bidding-info-edit">
    <!-- 固定分区：来源商机。仅商机转化立项时展示，来源已锁定不可修改，点击可查看来源商机详情 -->
    <ElForm v-if="props.prefill" label-width="120px">
      <ElFormItem label="来源商机">
        <div class="source-opp">
          <ElButton link type="primary" @click="openSourceOpportunity">
            {{ sourceOppLabel }}
          </ElButton>
          <span class="source-opp__hint">立项来源已锁定，不可修改</span>
        </div>
      </ElFormItem>
    </ElForm>

    <DynamicFormRuntime
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_detail"
      sub-module="basic_info"
      label-width="120px"
      :extra-options="extraOptions"
      @loaded="onLoaded"
    >
      <!-- 投标截止时间：已投标(SUBMITTED_STATUSES)后冻结 -->
      <template #field:bidDeadline="{ value, set }">
        <ElDatePicker
          :model-value="value as string"
          type="datetime"
          placeholder="请选择投标截止时间"
          value-format="YYYY-MM-DD HH:mm:ss"
          :disabled="frozen"
          style="width: 100%"
          @update:model-value="set"
        />
      </template>
      <!-- 开标时间：已投标后冻结 -->
      <template #field:openTime="{ value, set }">
        <ElDatePicker
          :model-value="value as string"
          type="datetime"
          placeholder="请选择开标时间"
          value-format="YYYY-MM-DD HH:mm:ss"
          :disabled="frozen"
          style="width: 100%"
          @update:model-value="set"
        />
      </template>
      <!-- 投标负责人：从系统用户选择，选中时同步回填负责人姓名 -->
      <template #field:ownerId="{ value, set }">
        <ElSelect
          :model-value="value as number | undefined"
          filterable
          fit-input-width
          clearable
          placeholder="请选择投标负责人"
          style="width: 100%"
          @update:model-value="(v: any) => onOwnerChange(v, set)"
        >
          <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
        </ElSelect>
      </template>
      <!-- 关联合同：从合同列表选择，中标后打通业绩归档 -->
      <template #field:contractId="{ value, set }">
        <ElSelect
          :model-value="value as number | undefined"
          filterable
          fit-input-width
          clearable
          placeholder="请选择关联合同"
          style="width: 100%"
          @update:model-value="set"
        >
          <ElOption
            v-for="c in contractOptions"
            :key="c.id"
            :label="`${c.name}（${c.code}）`"
            :value="c.id"
          />
        </ElSelect>
      </template>
    </DynamicFormRuntime>

    <!-- 固定分区：投标状态。仅编辑态显示，新建统一为待审核；
         结果终态只能经开标结果登记变更，此处禁用 -->
    <ElForm v-if="isEditing" :model="fixedModel" label-width="120px">
      <ElFormItem label="投标状态">
        <ElSelect fit-input-width filterable
          v-model="fixedModel.status"
          :disabled="frozen"
          placeholder="请选择投标状态"
          style="width: 100%"
        >
          <ElOption
            v-for="s in PROCESS_STATUS_OPTIONS"
            :key="s.value"
            :label="s.label"
            :value="s.value"
          />
        </ElSelect>
        <div
          v-if="isResultStatus"
          style="font-size: 12px; color: var(--el-text-color-secondary); line-height: 1.5"
        >
          已进入开标结果态，如需调整请前往「开标结果」重新登记
        </div>
        <div
          v-else-if="frozen"
          style="font-size: 12px; color: var(--el-text-color-secondary); line-height: 1.5"
        >
          已投标后不可退回投标前阶段，如需登记开标结果请前往「开标结果」
        </div>
      </ElFormItem>
    </ElForm>

    <!-- 来源商机详情抽屉：查看锁定的来源商机完整信息 -->
    <OpportunityDetail v-model:open="sourceOppVisible" :opportunity-id="sourceOppId" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { addBidding, updateBidding, type Bidding } from '@/api/bidding'
  import { getUserList } from '@/api/organization'
  import { getContractList } from '@/api/contract'
  import { OPPO_INDUSTRY_LINE_OPTIONS } from '@/api/opportunity'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import {
    PROCESS_STATUS_OPTIONS,
    PROJECT_TYPE_OPTIONS,
    SUBMITTED_STATUSES,
    RESULT_STATUSES
  } from '../constants'

  defineOptions({ name: 'BiddingInfoEdit' })

  // prefill：由商机转化立项时携带的预填信息（含来源商机 ID 及可编辑字段初值）
  interface BiddingPrefill {
    opportunityId: number
    name?: string
    budget?: number | null
    /** 从来源商机带出的行业线 */
    industryLine?: string
    /** 来源商机名称：用于「来源商机」只读区块展示，缺省时退化为显示商机 ID */
    opportunityName?: string
  }

  const props = defineProps<{ editData?: Bidding | null; prefill?: BiddingPrefill | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Bidding): void }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)

  // 来源商机 ID：新建且来自商机转化时携带，提交时透传给后端标记立项来源
  const opportunityId = ref<number | null>(null)

  // 来源商机只读区块：展示文案 + 详情抽屉可见性
  const sourceOppLabel = computed(() => {
    const p = props.prefill
    if (!p) return '-'
    // 商机名称缺省时退化为 ID，保证入口始终可点
    return p.opportunityName ? `${p.opportunityName}（ID：${p.opportunityId}）` : `商机#${p.opportunityId}`
  })
  const sourceOppVisible = ref(false)
  const sourceOppId = computed(() => props.prefill?.opportunityId ?? null)

  /** 打开来源商机详情抽屉 */
  function openSourceOpportunity() {
    if (sourceOppId.value == null) return
    sourceOppVisible.value = true
  }

  const isEditing = computed(() => !!props.editData)
  // 已投标及之后关键字段冻结（投标截止/开标时间/投标状态）
  const frozen = computed(
    () => !!props.editData && SUBMITTED_STATUSES.includes(props.editData.status as any)
  )
  // 已进入开标结果终态：状态下拉禁用，结果只能经开标结果登记(ResultForm)变更
  const isResultStatus = computed(
    () => !!props.editData && RESULT_STATUSES.includes(props.editData.status as any)
  )

  // 编码枚举选项注入引擎：项目类型/行业线均为「值=标签」的字符串枚举
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    projectType: PROJECT_TYPE_OPTIONS,
    industryLine: OPPO_INDUSTRY_LINE_OPTIONS
  }))

  // 固定分区数据模型：投标状态（仅编辑态），负责人姓名（随负责人选择同步）
  const fixedModel = reactive({
    status: '待审核' as string,
    ownerName: ''
  })

  // 投标负责人候选（系统用户）
  const userOptions = ref<Array<{ id: number; name: string }>>([])
  // 关联合同候选
  const contractOptions = ref<Array<{ id: number; name: string; code: string }>>([])

  /** 拉取系统用户列表供投标负责人选择 */
  async function loadUsers() {
    try {
      const { data } = await getUserList({ page: 1, pageSize: 100 })
      userOptions.value = (data?.list || []).map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
    }
  }

  /** 拉取合同列表供关联合同选择 */
  async function loadContracts() {
    try {
      const { data } = await getContractList({ page: 1, pageSize: 200 })
      contractOptions.value = (data?.list || []).map((c: any) => ({
        id: c.id,
        name: c.name,
        code: c.code
      }))
    } catch {
      contractOptions.value = []
    }
    // 拉取完成后，确保编辑态已选合同能正确回显
    ensureContractOption(runtimeRef.value?.getModel().contractId as number | undefined)
  }

  /** 选择投标负责人时：写回引擎模型并同步负责人姓名 */
  function onOwnerChange(id: number | undefined, set: (v: unknown) => void) {
    set(id)
    const user = userOptions.value.find((u) => u.id === id)
    fixedModel.ownerName = user?.name || ''
  }

  /** 编辑态若已关联合同不在候选列表内，补一条占位选项确保下拉正确回显 */
  function ensureContractOption(contractId: number | null | undefined) {
    if (contractId == null) return
    if (contractOptions.value.some((c) => c.id === contractId)) return
    contractOptions.value.unshift({ id: contractId, name: `合同#${contractId}`, code: '-' })
  }
  /** 引擎配置加载完成：回填 entity → model（编辑）或应用预填/默认（新建） */
  function onLoaded(_fields: PlacementFieldItem[]) {
    const rt = runtimeRef.value
    if (!rt) return
    if (props.editData) {
      // 编辑态：回填全部配置字段
      opportunityId.value = null
      const d = props.editData
      rt.setModel({
        name: d.name,
        bidUnit: d.bidUnit,
        budget: d.budget ?? undefined,
        bidDeadline: d.bidDeadline || '',
        openTime: d.openTime || '',
        projectType: d.projectType || '其他',
        region: d.region || '',
        marketOwner: d.marketOwner || '',
        announceTime: d.announceTime || '',
        ownerId: d.ownerId ?? undefined,
        industryLine: d.industryLine || '',
        contractId: d.contractId ?? undefined,
        announcementInfo: d.announcementInfo || ''
      })
      // 固定分区回填
      fixedModel.status = d.status
      fixedModel.ownerName = d.ownerName || ''
      // 已选负责人/合同回显兜底
      ensureContractOption(d.contractId ?? undefined)
    } else {
      // 新建态：清空全部配置字段，避免同实例复用残留脏值
      opportunityId.value = props.prefill?.opportunityId ?? null
      rt.setModel({
        name: props.prefill?.name || '',
        bidUnit: '',
        budget: props.prefill?.budget ?? undefined,
        bidDeadline: '',
        openTime: '',
        projectType: '其他',
        region: '',
        marketOwner: '',
        announceTime: '',
        ownerId: undefined,
        // 行业线从来源商机自动带出，允许提交前手动纠偏
        industryLine: props.prefill?.industryLine || '',
        contractId: undefined,
        announcementInfo: ''
      })
      fixedModel.status = '待审核'
      fixedModel.ownerName = ''
    }
  }
  /** 提交表单：由父级通过 ref 调用，成功返回 true */
  async function submit(): Promise<boolean> {
    const rt = runtimeRef.value
    if (!rt) return false
    // 引擎校验（必填/长度/正则由字段配置驱动）
    const ok = await rt.validate()
    if (!ok) return false
    try {
      submitting.value = true
      const model = rt.getModel() as Partial<Bidding>
      // 组装提交负载：引擎模型 + 负责人姓名；编辑态带上状态与 id
      const payload: Record<string, unknown> = {
        ...model,
        ownerName: fixedModel.ownerName
      }
      let saved: Bidding
      if (props.editData && props.editData.id) {
        const editPayload = { ...payload, id: props.editData.id, status: fixedModel.status }
        const { data } = await updateBidding(editPayload as any)
        saved =
          data && typeof data === 'object'
            ? (data as Bidding)
            : (editPayload as unknown as Bidding)
        ElMessage.success('更新成功')
      } else {
        // 新建统一为待审核；来自商机转化立项时带上 opportunityId
        const addPayload: Record<string, unknown> = { ...payload, status: '待审核' }
        if (opportunityId.value) addPayload.opportunityId = opportunityId.value
        const { data } = await addBidding(addPayload as any)
        saved =
          data && typeof data === 'object'
            ? (data as Bidding)
            : (addPayload as unknown as Bidding)
        ElMessage.success('新增招投标项目成功')
      }
      emit('success', saved)
      return true
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  /** 重置表单：重新加载配置并清空固定分区 */
  function resetForm() {
    fixedModel.status = '待审核'
    fixedModel.ownerName = ''
    runtimeRef.value?.reload()
  }

  // 挂载时并行拉取负责人与合同候选
  onMounted(() => {
    loadUsers()
    loadContracts()
  })

  // editData/prefill 变化时重新加载配置并回填（reload 完成后触发 onLoaded）
  watch([() => props.editData, () => props.prefill], () => {
    runtimeRef.value?.reload()
  })

  defineExpose({ submit, submitting, resetForm })
</script>

<style lang="scss" scoped>
  .bidding-info-edit {
    .source-opp {
      display: flex;
      align-items: center;
      gap: 8px;

      &__hint {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }
  }
</style>
