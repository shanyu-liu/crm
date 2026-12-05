<!-- 企业资信库：六类资信信息分页签维护，一处维护多个投标项目复用 -->
<template>
  <div class="credit-page">
    <ElCard shadow="never" class="credit-card">
      <ElTabs v-model="activeTab" class="credit-tabs">
        <ElTabPane label="企业基础信息" name="basic">
          <BasicInfoTab v-if="loadedTabs.basic" />
        </ElTabPane>
        <ElTabPane label="资质与证照" name="license">
          <LicenseTab v-if="loadedTabs.license" :subject-options="subjectOptions" />
        </ElTabPane>
        <!-- 借阅记录：只看资质证照借阅；借阅审批在工作台处理 -->
        <ElTabPane label="借阅记录" name="borrow">
          <BorrowRecordTab v-if="loadedTabs.borrow" ref="borrowTabRef" target-type="license" />
        </ElTabPane>
      </ElTabs>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, watch, nextTick, onMounted } from 'vue'
  import { getSubjectOptions } from '@/api/enterpriseCredit'
  import BasicInfoTab from './components/BasicInfoTab.vue'
  import LicenseTab from './components/LicenseTab.vue'
  import BorrowRecordTab from '@/views/bidding/material/components/BorrowAuditTab.vue'

  defineOptions({ name: 'BiddingCredit' })

  const activeTab = ref('basic')
  const subjectOptions = ref<{ id: number; name: string }[]>([])

  // 懒加载各页签，仅激活后才挂载，避免一次性拉取全部数据
  const loadedTabs = reactive<Record<string, boolean>>({
    basic: true,
    license: false,
    borrow: false
  })

  // 借阅记录页签不自行拉取：每次切入都重拉（证照页签刚发起的申请要立即可见）
  const borrowTabRef = ref<InstanceType<typeof BorrowRecordTab>>()
  watch(activeTab, (tab) => {
    loadedTabs[tab] = true
    if (tab === 'borrow') nextTick(() => borrowTabRef.value?.fetchList())
  })

  /** 加载投标主体下拉（供证照关联主体） */
  async function loadSubjectOptions() {
    try {
      const { data } = await getSubjectOptions()
      subjectOptions.value = data || []
    } catch {
      subjectOptions.value = []
    }
  }

  onMounted(loadSubjectOptions)
</script>

<style lang="scss" scoped>
  .credit-page {
    height: 100%;
    display: flex;
    flex-direction: column;

    .credit-card {
      flex: 1;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      overflow: hidden;

      :deep(.el-card__body) {
        padding: 20px;
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      .credit-tabs {
        height: 100%;
        display: flex;
        flex-direction: column;

        :deep(.el-tabs__content) {
          flex: 1;
          overflow: hidden;
        }

        :deep(.el-tab-pane) {
          height: 100%;
        }
      }
    }
  }
</style>
