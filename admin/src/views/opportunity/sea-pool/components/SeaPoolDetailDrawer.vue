<!-- 公海线索详情抽屉：只读展示公海商机的基本信息，供认领前查看 -->
<template>
  <ElDrawer class="crm-detail-drawer" v-model="visible" title="线索详情" size="1600px">
    <!-- 复用共享基本信息组件，字段与样式与待分配详情保持一致 -->
    <div
      v-if="detail"
      class="detail-wrap detail-split"
      :class="{ 'detail-split--expanded': basicInfoExpanded }"
    >
      <div class="detail-split__info">
        <DetailSection title="基本信息">
          <!-- 展开/收起信息区（同商机详情口径，展开时隐藏 Tab 区）；操作日志入口统一排在最后 -->
          <template #actions>
            <ElButton link type="primary" @click="basicInfoExpanded = !basicInfoExpanded">{{
              basicInfoExpanded ? '收起' : '展开'
            }}</ElButton>
            <AuditLogButton entity-type="opportunity" :entity-id="detail?.id ?? null" />
          </template>
          <OpportunityBasicInfo :detail="detail" />
        </DetailSection>
      </div>
      <!-- 公海池详情的审批流程与商机详情保持一致，放在关联业务页签中展示 -->
      <ElTabs v-if="!basicInfoExpanded" v-model="activeTab" class="detail-split__tabs">
        <ElTabPane :label="`审批流程 (${approvalCount})`" name="approval">
          <ApprovalFlow
            entity-type="opportunity"
            :entity-id="detail.id ?? null"
            @count-change="approvalCount = $event"
          />
        </ElTabPane>
      </ElTabs>
    </div>
    <ElEmpty v-else description="暂无数据" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { type Opportunity } from '@/api/opportunity'
  import OpportunityBasicInfo from '../../components/OpportunityBasicInfo.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'

  defineOptions({ name: 'SeaPoolDetailDrawer' })

  const props = defineProps<{ open: boolean; detail: Opportunity | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  // 审批流条数（ApprovalFlow 上报），用于「审批流程」区块标题括号数字
  const approvalCount = ref(0)
  const activeTab = ref('approval')
  const visible = ref(false)
  // 信息区展开态：展开时信息区占满抽屉并隐藏 Tab 区（同商机详情口径）
  const basicInfoExpanded = ref(false)

  watch(
    () => props.open,
    (val) => (visible.value = val)
  )
  watch(visible, (val) => emit('update:open', val))

  // 打开抽屉或切换到另一条记录时回到收起态
  watch(
    () => [props.open, props.detail?.id] as const,
    ([open]) => {
      if (open) basicInfoExpanded.value = false
    }
  )
</script>

<style scoped lang="scss">
  .detail-split--expanded .detail-split__info {
    flex: 1;
    min-height: 0;
    max-height: none;
  }
</style>
