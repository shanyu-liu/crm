<!-- 待分配商机详情抽屉：仅基本信息 + 编辑 + 操作日志，不含成本测算与跟进记录 -->
<template>
  <ElDrawer v-model="visible" title="商机详情" size="900px">
    <div v-loading="loading" class="detail-wrap annot-pending-assign-rule-detail-scope">
      <template v-if="detail">
        <!-- 基本信息 -->
        <ElCard shadow="never" class="info-card">
          <template #header>
            <div class="card-header-flex">
              <span class="card-title">基本信息</span>
              <!-- 只读态显示操作日志/编辑，编辑态显示保存/取消 -->
              <div v-if="!editMode">
                <ElButton link type="primary" @click="historyVisible = true">操作日志</ElButton>
                <ElButton link type="primary" @click="editMode = true">编辑</ElButton>
              </div>
              <div v-else>
                <ElButton link @click="editMode = false">取消</ElButton>
                <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave"
                  >保存</ElButton
                >
              </div>
            </div>
          </template>
          <!-- 编辑态：复用统一编辑表单 -->
          <OpportunityInfoEdit
            v-if="editMode"
            ref="editRef"
            :edit-data="detail"
            @success="handleSaved"
          />
          <!-- 只读态：复用共享基本信息组件 -->
          <OpportunityBasicInfo v-else :detail="detail" />
        </ElCard>
      </template>
    </div>

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="opportunity"
      :entity-id="opportunityId"
    />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getOpportunityDetail, type Opportunity } from '@/api/opportunity'
  import OpportunityInfoEdit from '../../list/components/OpportunityInfoEdit.vue'
  import OpportunityBasicInfo from '../../components/OpportunityBasicInfo.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'PendingAssignDetailDrawer' })

  const props = defineProps<{ open: boolean; opportunityId: number | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()

  const visible = ref(false)
  const loading = ref(false)
  const detail = ref<Opportunity | null>(null)
  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof OpportunityInfoEdit>>()
  // 操作日志抽屉可见性
  const historyVisible = ref(false)

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.opportunityId) {
        editMode.value = false
        loadDetail()
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function loadDetail() {
    if (!props.opportunityId) return
    loading.value = true
    try {
      const { data } = await getOpportunityDetail(props.opportunityId)
      detail.value = data
    } catch (error: any) {
      ElMessage.error(error.message || '获取商机详情失败')
    } finally {
      loading.value = false
    }
  }

  /** 点击保存：触发子表单提交 */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 基本信息编辑保存成功：回到只读态、重新加载详情、通知父级刷新 */
  function handleSaved() {
    editMode.value = false
    loadDetail()
    emit('refresh')
  }
</script>

<style lang="scss" scoped>
  .detail-wrap {
    display: flex;
    flex-direction: column;
    gap: 16px;

    .info-card {
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      background: var(--el-fill-color-lighter);

      .card-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .card-header-flex {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
    }
  }
</style>
