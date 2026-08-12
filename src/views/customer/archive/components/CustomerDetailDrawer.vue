<!-- 客户详情抽屉：基本信息 + 关联商机/合同/拜访/下级客户 选项卡聚合展示 -->
<template>
  <ElDrawer v-model="visible" title="客户详情" size="960px" class="customer-detail-drawer">
    <div class="detail-body" v-loading="loading">
      <!-- 基本信息 -->
      <DetailSection title="基本信息">
        <!-- 只读态显示编辑，编辑态显示保存/取消 -->
        <template #actions>
          <template v-if="!editMode">
            <ElButton v-if="customer" link type="primary" @click="historyVisible = true"
              >操作日志</ElButton
            >
            <ElButton v-if="customer" link type="primary" @click="editMode = true">编辑</ElButton>
          </template>
          <template v-else>
            <ElButton link @click="editMode = false">取消</ElButton>
            <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave"
              >保存</ElButton
            >
          </template>
        </template>
        <!-- 编辑态：复用统一编辑表单 -->
        <CustomerInfoEdit
          v-if="editMode && customer"
          ref="editRef"
          :edit-data="customer"
          @success="handleSaved"
        />
        <!-- 只读详情：配置驱动，读 basic_info 编排配置，与编辑表单/编排预览同源 -->
        <DynamicDetail
          v-else-if="customer"
          menu="customer"
          sub-page="customer_detail"
          sub-module="basic_info"
          :entity="customer"
          :column="2"
          :tag-maps="detailTagMaps"
          :value-maps="detailValueMaps"
        >
          <!-- 地址/关联对象等不规则字段走插槽逃生舱，显示对应名称文案 -->
          <template #detail:region="{ entity }">{{ regionOf(entity) || '-' }}</template>
          <template #detail:businessSegmentId="{ entity }">{{
            entity.businessSegmentName || '-'
          }}</template>
          <template #detail:departmentId="{ entity }">{{ entity.departmentName || '-' }}</template>
          <template #detail:ownerId="{ entity }">{{ entity.ownerName || '-' }}</template>
          <template #detail:parentId="{ entity }">{{ entity.parentName || '无' }}</template>
          <!-- 系统字段(不参与编排)固定尾插 -->
          <template #append>
            <ElDescriptionsItem label="客户ID">{{ customer.id }}</ElDescriptionsItem>
            <ElDescriptionsItem label="创建时间">{{ customer.createTime || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="更新时间">{{ customer.updateTime || '-' }}</ElDescriptionsItem>
          </template>
        </DynamicDetail>
        <ElEmpty v-else description="暂无客户数据" />
      </DetailSection>
      <!-- 客户需求信息：配置驱动，字段与顺序由「客户详情/客户需求信息」编排决定；空值兜底'暂无数据' -->
      <DetailSection v-if="customer && !editMode" title="客户需求信息">
        <DynamicDetail
          menu="customer"
          sub-page="customer_detail"
          sub-module="demand_info"
          :entity="customer"
          :column="1"
          placeholder="暂无数据"
        >
          <!-- 附件为标签列表，走插槽逃生舱 -->
          <template #detail:attachments="{ entity }">
            <div v-if="entity.attachments?.length" class="attachment-list">
              <ElTag
                v-for="a in entity.attachments"
                :key="a.name"
                size="small"
                type="info"
                disable-transitions
              >
                {{ a.name }}
              </ElTag>
            </div>
            <span v-else>暂无数据</span>
          </template>
        </DynamicDetail>
      </DetailSection>
      <!-- 关联业务选项卡 -->
      <section class="tabs-block">
        <ElTabs v-model="activeTab">
          <ElTabPane :label="`关联商机 (${relations.opportunities.length})`" name="opportunity">
            <!-- 列配置驱动：列的显隐/顺序/标题/宽度/对齐/格式化在「页面字段编排」维护，
                 阶段列 tag 配色沿用全站 stageTagMap 经 tag-maps 注入 -->
            <DynamicTable
              menu="customer"
              sub-page="customer_detail"
              sub-module="rel_opportunity"
              :data="relations.opportunities"
              empty-text="暂无关联商机"
              :tag-maps="{ stage: stageTagMap }"
            />
          </ElTabPane>

          <ElTabPane :label="`拜访记录 (${relations.visits.length})`" name="visit">
            <!-- 主表列配置驱动（页面字段编排 / 拜访记录列表），展开行(待办子表)由 #expand 插槽保留 -->
            <DynamicTable
              menu="customer"
              sub-page="customer_detail"
              sub-module="rel_visit"
              :data="relations.visits"
              empty-text="暂无拜访记录"
            >
              <!-- 展开行：展示该次拜访的 TO DO 清单及反馈结果 -->
              <template #expand="{ row }">
                  <div class="visit-todo-expand">
                    <!-- 待办清单：列表列走配置驱动,序号走引擎index,状态/反馈结果虚拟列走插槽；原表无斑马纹 -->
                    <DynamicTable
                      v-if="row.todoList?.length"
                      menu="customer"
                      sub-page="customer_detail"
                      sub-module="visit_todo_column"
                      :data="row.todoList"
                      size="small"
                      :stripe="false"
                    >
                      <template #col:status="{ row: todo }">
                        <ElTag
                          :type="todo.status === 'done' ? 'success' : 'warning'"
                          size="small"
                          disable-transitions
                        >
                          {{ todo.status === 'done' ? '已反馈' : '待反馈' }}
                        </ElTag>
                      </template>
                      <template #col:feedback="{ row: todo }">
                        <div v-if="todo.status === 'done'" class="todo-feedback">
                          <p class="feedback-text">{{ todo.feedback || '-' }}</p>
                          <div v-if="todo.feedbackAttachments?.length" class="feedback-attach">
                            <ElTag
                              v-for="a in todo.feedbackAttachments"
                              :key="a.name"
                              size="small"
                              type="info"
                              disable-transitions
                            >
                              {{ a.name }}
                            </ElTag>
                          </div>
                        </div>
                        <span v-else class="feedback-empty">未反馈</span>
                      </template>
                    </DynamicTable>
                    <ElEmpty v-else description="本次拜访暂无待办任务" :image-size="60" />
                  </div>
                </template>
            </DynamicTable>
          </ElTabPane>

          <ElTabPane :label="`合同 (${relations.contracts.length})`" name="contract">
            <!-- 列配置驱动：列在「页面字段编排 / 关联合同列表」维护 -->
            <DynamicTable
              menu="customer"
              sub-page="customer_detail"
              sub-module="rel_contract"
              :data="relations.contracts"
              empty-text="暂无合同"
            />
          </ElTabPane>

          <ElTabPane :label="`关键人信息 (${keyPersonCount})`" name="keyPerson">
            <KeyPersonTab
              :customer-id="customer?.id ?? null"
              @count-change="keyPersonCount = $event"
            />
          </ElTabPane>

          <ElTabPane :label="`下级客户 (${relations.subCustomers.length})`" name="sub">
            <!-- 列配置驱动：列在「页面字段编排 / 下级客户列表」维护，客户状态标签配色由 tagMaps 注入 -->
            <DynamicTable
              menu="customer"
              sub-page="customer_detail"
              sub-module="rel_subcustomer"
              :data="relations.subCustomers"
              empty-text="暂无下级客户"
              :tag-maps="{ customerStatus: statusTagMap }"
            />
          </ElTabPane>

          <!-- 审批流程：独立展示本客户的审批流，为后续接入审批流系统预留 -->
          <ElTabPane label="审批流程" name="approval" lazy>
            <ApprovalFlow entity-type="customer" :entity-id="customer?.id ?? null" />
          </ElTabPane>
        </ElTabs>
      </section>
    </div>

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="customer"
      :entity-id="customer?.id ?? null"
    />
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getCustomerRelations,
    gradeTagMap,
    type Customer,
    type RelatedOpportunity,
    type RelatedContract,
    type RelatedVisit,
    type SubCustomer
  } from '@/api/customer'
  import { stageTagMap } from '@/api/opportunity'
  import CustomerInfoEdit from './CustomerInfoEdit.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import KeyPersonTab from './KeyPersonTab.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'

  defineOptions({ name: 'CustomerDetailDrawer' })

  const props = defineProps<{ open: boolean; customerId: number | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()

  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof CustomerInfoEdit>>()
  // 操作日志抽屉开关
  const historyVisible = ref(false)

  type TagType = 'info' | 'primary' | 'success' | 'danger'

  // 客户状态标签映射（2 值：1 潜在客户 / 2 合作客户）
  const statusTagMap: Record<number, { label: string; type: TagType }> = {
    1: { label: '潜在客户', type: 'info' },
    2: { label: '合作客户', type: 'success' }
  }

  // 客户来源映射（8 值，与客户档案页保持一致）
  const sourceMapLocal: Record<number, string> = {
    1: '领导推荐',
    2: '主动陌拜',
    3: '老客户推荐',
    4: '合作渠道推荐',
    5: '客户主动来访',
    6: '线上获取（网站、公众号、来电等）',
    7: '市场活动获取（展览、展会、论坛等）',
    8: '其他'
  }

  const visible = ref(false)
  const loading = ref(false)
  const activeTab = ref('opportunity')
  // 关键人条数（由 KeyPersonTab 子组件上报，用于 Tab 标题括号数字）
  const keyPersonCount = ref(0)
  const customer = ref<Customer | null>(null)
  // 客户所在地拼接文本：省 / 市 · 详细地址（供 DynamicDetail 的 region 插槽取值）
  function regionOf(entity: Record<string, any>) {
    const region = [entity.province, entity.city].filter(Boolean).join(' / ')
    return [region, entity.address].filter(Boolean).join(' · ')
  }

  // 只读详情标签配色：customerStatus/customerGrade 注入 DynamicDetail（键用字符串，兼容数值索引）
  const detailTagMaps = computed<Record<string, Record<string, { label?: string; type?: string; tagType?: string }>>>(
    () => ({
      customerStatus: statusTagMap,
      customerGrade: gradeTagMap
    })
  )

  // 只读详情编码→文案映射：客户来源
  const detailValueMaps = computed<Record<string, Record<string, string>>>(() => ({
    source: sourceMapLocal
  }))
  const relations = reactive({
    opportunities: [] as RelatedOpportunity[],
    contracts: [] as RelatedContract[],
    visits: [] as RelatedVisit[],
    subCustomers: [] as SubCustomer[]
  })

  /** 加载客户详情聚合数据（带乱序保护：仅接受最新一次请求的结果） */
  async function fetchDetail(id: number) {
    loading.value = true
    try {
      const { data } = await getCustomerRelations(id)
      // 响应到达时客户已切换则丢弃过期数据，避免覆盖当前展示
      if (id !== props.customerId) return
      customer.value = data?.customer || null
      relations.opportunities = data?.opportunities || []
      relations.contracts = data?.contracts || []
      relations.visits = data?.visits || []
      relations.subCustomers = data?.subCustomers || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取客户详情失败')
    } finally {
      loading.value = false
    }
  }

  // 打开状态或目标客户变化时加载数据；未打开时不空跑请求，打开中切换客户可重新加载
  watch(
    () => [props.open, props.customerId] as const,
    ([openVal, id]) => {
      visible.value = openVal
      if (openVal && id) {
        activeTab.value = 'opportunity'
        editMode.value = false
        fetchDetail(id)
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 点击保存：触发子表单提交 */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 基本信息编辑保存成功：回到只读态、重新加载详情、通知父级刷新列表 */
  function handleSaved() {
    editMode.value = false
    if (props.customerId) fetchDetail(props.customerId)
    emit('refresh')
  }
</script>

<style lang="scss" scoped>
  .detail-body {
    display: flex;
    flex-direction: column;
    gap: 20px;
    height: 100%;
    overflow: auto;
  }

  // 拜访记录展开行内的待办明细
  .visit-todo-expand {
    padding: 12px 16px;

    .todo-feedback {
      display: flex;
      flex-direction: column;
      gap: 6px;

      .feedback-text {
        margin: 0;
        line-height: 1.5;
        word-break: break-all;
      }

      .feedback-attach {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
    }

    .feedback-empty {
      color: var(--el-text-color-placeholder);
    }
  }

  // 客户需求信息附件标签
  .attachment-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
</style>
