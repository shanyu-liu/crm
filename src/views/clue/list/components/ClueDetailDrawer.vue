<!-- 线索详情抽屉：展示基本信息、线索详情、跟进记录，支持添加跟进与转商机 -->
<template>
  <ElDrawer v-model="visible" title="线索详情" size="960px" @closed="handleClosed">
    <div v-loading="loading" class="clue-detail">
      <template v-if="clue">
        <DetailSection title="基本信息">
          <template #tag>
            <ElTag
              size="small"
              disable-transitions
              :type="clueAssignStatusMap[clue.assignStatus]?.tagType"
              >{{ clueAssignStatusMap[clue.assignStatus]?.label }}</ElTag
            >
            <ElTag v-if="clue.converted" size="small" type="success" disable-transitions
              >已转商机</ElTag
            >
          </template>
          <!-- 只读态显示转商机/编辑，编辑态显示保存/取消（编辑与列表口径一致：已转商机或无效不可编辑） -->
          <template #actions>
            <template v-if="!editMode">
              <AuditLogButton entity-type="clue" :entity-id="props.clueId" />
              <ElButton
                v-if="canConvert"
                link
                type="primary"
                :loading="converting"
                @click="handleConvert(clue)"
                >转商机</ElButton
              >
              <ElButton
                v-if="!clue.converted && clue.validStatus !== 2"
                link
                type="primary"
                @click="editMode = true"
                >编辑</ElButton
              >
            </template>
            <template v-else>
              <ElButton link @click="editMode = false">取消</ElButton>
              <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave"
                >保存</ElButton
              >
            </template>
          </template>
          <!-- 编辑态：复用统一编辑表单 -->
          <ClueInfoEdit v-if="editMode" ref="editRef" :edit-data="clue" @success="handleSaved" />
          <!-- 只读态：配置驱动，字段与顺序由「线索列表/线索详情」编排决定（与录入态 clue_basic 独立） -->
          <DynamicDetail
            v-else
            menu="clue"
            sub-page="clue_list"
            sub-module="clue_detail"
            :entity="clue || {}"
            :column="2"
          >
            <!-- 派生/格式化字段(顺序由编排决定，插槽仅提供渲染) -->
            <!-- 客户单位：展示关联客户档案名，未关联显示占位符 -->
            <template #detail:customerId="{ entity }">{{ entity.customerUnitName || '-' }}</template>
            <template #detail:regionPath="{ entity }">{{ formatClueRegion(entity.regionPath) }}</template>
            <!-- 线索详情：多行文本段落 -->
            <template #detail:detail="{ entity }">
              <p class="detail-text">{{ entity.detail || '-' }}</p>
            </template>
            <!-- 审核状态：仅爬虫线索有值，展示状态标签；手工/合同/未中标线索无审核态显示 '-' -->
            <template #detail:auditStatus="{ entity }">
              <ElTag
                v-if="entity.auditStatus && clueAuditStatusMap[entity.auditStatus]"
                size="small"
                disable-transitions
                :type="clueAuditStatusMap[entity.auditStatus].tagType"
                >{{ clueAuditStatusMap[entity.auditStatus].label }}</ElTag
              >
              <span v-else>-</span>
            </template>
            <!-- 溯源条件字段(条件显示+跳转交互，非通用字段)：紧随线索来源之后展示 -->
            <template #detail:source="{ entity }">
              <!-- 线索来源：按 sourceType 枚举展示（爬虫统一显示"爬虫线索"，不细分平台），与列表/导出口径一致 -->
              <span>{{ sourceTypeMap[entity.sourceType] || '-' }}</span>
              <!-- 合同到期线索：关联合同，可点击跳合同列表并打开详情 -->
              <template v-if="entity.sourceType === 3">
                <span class="source-ref-label">关联合同：</span>
                <ElButton v-if="entity.sourceRefId" link type="primary" @click="handleViewSourceRef">{{
                  formatSourceRefLabel(entity, '合同')
                }}</ElButton>
                <span v-else>-</span>
              </template>
              <!-- 投标未中标线索：关联招投标项目，可点击跳招投标列表并打开详情 -->
              <template v-else-if="entity.sourceType === 4">
                <span class="source-ref-label">关联招投标项目：</span>
                <ElButton v-if="entity.sourceRefId" link type="primary" @click="handleViewSourceRef">{{
                  formatSourceRefLabel(entity, '项目')
                }}</ElButton>
                <span v-else>-</span>
              </template>
            </template>
          </DynamicDetail>
        </DetailSection>
        <DetailSection title="跟进记录">
          <template #actions>
            <AuditLogButton entity-type="clueFollow" :entity-id="props.clueId" />
            <ElButton link type="primary" :icon="Plus" @click="followVisible = true"
              >添加跟进记录</ElButton
            >
          </template>
          <ElTimeline v-if="followList.length">
            <ElTimelineItem
              v-for="item in followList"
              :key="item.id"
              :timestamp="item.createTime"
              placement="top"
            >
              <div class="follow-item">
                <span class="follow-type">{{ item.followType }}</span>
              </div>
              <p class="follow-content">{{ item.content }}</p>
              <p v-if="item.nextPlan" class="follow-plan">下次计划：{{ item.nextPlan }}</p>
              <p v-if="item.nextFollowTime" class="follow-plan"
                >下次跟进：{{ item.nextFollowTime }}</p
              >
              <p class="follow-operator">操作人：{{ item.operator }}</p>
            </ElTimelineItem>
          </ElTimeline>
          <ElEmpty v-else description="暂无跟进记录" :image-size="60" />
        </DetailSection>
      </template>
    </div>
    <!-- 添加跟进记录弹窗 -->
    <ClueFollowForm v-model:open="followVisible" :clue-id="props.clueId" @success="fetchFollows" />
    <!-- 转商机补选客户单位抽屉（线索未关联客户单位时弹出） -->
    <ConvertToOppDialog
      v-model:open="dialogVisible"
      :clue="targetClue"
      :loading="confirming"
      @confirm="confirmConvert"
    />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    getClueDetail,
    getClueFollowList,
    formatClueRegion,
    clueAssignStatusMap,
    clueAuditStatusMap,
    sourceTypeMap,
    type Clue,
    type ClueFollowRecord
  } from '@/api/clue'
  import { formatRefLabel } from '@/utils/businessCode'
  import ClueFollowForm from './ClueFollowForm.vue'
  import ClueInfoEdit from './ClueInfoEdit.vue'
  import ConvertToOppDialog from './ConvertToOppDialog.vue'
  import { useClueConvert } from './useClueConvert'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'

  defineOptions({ name: 'ClueDetailDrawer' })

  const visible = defineModel<boolean>('open', { default: false })
  const props = defineProps<{ clueId: number | null }>()
  // 线索转化/编辑成功后通知父级刷新列表
  const emit = defineEmits<{ converted: [] }>()

  // 是否可转商机：未转化 + 审核态通过（爬虫线索审核中/无效不可转，auditStatus 1待审核/3无效时禁用；手工等无审核态线索 auditStatus 为 null 不受限）
  const canConvert = computed(() => {
    const c = clue.value
    if (!c || c.converted) return false
    if (c.auditStatus === 1 || c.auditStatus === 3) return false
    return true
  })

  // 基本信息就地编辑态 + 编辑表单引用
  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof ClueInfoEdit>>()

  /** 点击保存：触发子表单提交 */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 编辑保存成功：回到只读态、重新加载详情、通知父级刷新列表 */
  function handleSaved() {
    editMode.value = false
    if (props.clueId != null) fetchDetail(props.clueId)
    emit('converted')
  }

  const router = useRouter()

  /** 溯源实体展示文本：与列表页「关联来源」列同源，编号快照缺失时回落主键 */
  function formatSourceRefLabel(entity: Record<string, any>, typeLabel: string) {
    return formatRefLabel(
      { id: entity.sourceRefId, code: entity.sourceRefCode, name: entity.sourceRefName },
      typeLabel
    )
  }

  /** 跳转查看溯源实体：合同到期→合同列表、投标未中标→招投标列表，带 detailId 自动打开详情 */
  function handleViewSourceRef() {
    if (!clue.value?.sourceRefId) return
    const routeName = clue.value.sourceType === 3 ? 'ContractList' : 'BiddingList'
    router.push({ name: routeName, query: { detailId: String(clue.value.sourceRefId) } })
  }

  const loading = ref(false)
  const clue = ref<Clue | null>(null)
  const followList = ref<ClueFollowRecord[]>([])
  const followVisible = ref(false)

  // 转商机：已关联客户单位直接转，未关联则弹窗补选（逻辑统一在 composable）
  // 成功后刷新详情并通知父级列表
  const { dialogVisible, targetClue, converting, confirming, handleConvert, confirmConvert } =
    useClueConvert(() => {
      if (props.clueId != null) fetchDetail(props.clueId)
      emit('converted')
    })

  /** 拉取线索详情 */
  async function fetchDetail(id: number) {
    loading.value = true
    try {
      const { data } = await getClueDetail(id)
      clue.value = data
    } catch (error: any) {
      ElMessage.error(error.message || '获取线索详情失败')
    } finally {
      loading.value = false
    }
  }

  /** 拉取跟进记录 */
  async function fetchFollows() {
    if (props.clueId == null) return
    try {
      const { data } = await getClueFollowList(props.clueId)
      followList.value = data || []
    } catch {
      followList.value = []
    }
  }

  // 抽屉打开且有 ID 时加载详情与跟进记录
  watch(
    () => [visible.value, props.clueId] as const,
    ([open, id]) => {
      if (open && id != null) {
        editMode.value = false
        fetchDetail(id)
        fetchFollows()
      }
    },
    { immediate: true }
  )

  /** 关闭后清空数据 */
  function handleClosed() {
    clue.value = null
    followList.value = []
    editMode.value = false
  }
</script>

<style lang="scss" scoped>
  .clue-detail {
    display: flex;
    flex-direction: column;
    gap: 20px;

    // 线索详情文本(编排字段 detail 的插槽渲染)：保留换行、长文本折行
    .detail-text {
      margin: 0;
      line-height: 1.7;
      color: var(--el-text-color-regular);
      white-space: pre-wrap;
      word-break: break-word;
    }

    // 溯源关联标签(线索来源插槽内，紧随来源文本后)：与来源留出间距
    .source-ref-label {
      margin-left: 12px;
      color: var(--el-text-color-secondary);
    }

    .follow-item {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-bottom: 4px;

      .follow-type {
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    .follow-content {
      margin: 0 0 4px;
      line-height: 1.6;
      color: var(--el-text-color-regular);
      white-space: pre-wrap;
      word-break: break-word;
    }

    .follow-plan,
    .follow-operator {
      margin: 0;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    }
  }
</style>
