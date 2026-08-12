<!-- 线索详情抽屉：展示基本信息、线索详情、跟进记录，支持添加跟进与转商机 -->
<template>
  <ElDrawer v-model="visible" title="线索详情" size="600px" @closed="handleClosed">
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
          <template #actions>
            <ElButton
              v-if="!clue.converted"
              link
              type="primary"
              :loading="converting"
              @click="handleConvert"
              >转商机</ElButton
            >
          </template>
          <!-- 只读态：配置驱动，字段与顺序由「线索列表/线索详情」编排决定（与录入态 clue_basic 独立） -->
          <DynamicDetail
            menu="clue"
            sub-page="clue_list"
            sub-module="clue_detail"
            :entity="clue || {}"
            :column="1"
          >
            <!-- 派生/格式化字段(顺序由编排决定，插槽仅提供渲染) -->
            <template #detail:customerId="{ entity }">{{ entity.customerName || '-' }}</template>
            <template #detail:regionPath="{ entity }">{{ formatClueRegion(entity.regionPath) }}</template>
            <!-- 线索详情：多行文本段落 -->
            <template #detail:detail="{ entity }">
              <p class="detail-text">{{ entity.detail || '-' }}</p>
            </template>
            <!-- 溯源条件字段(条件显示+跳转交互，非通用字段)：紧随线索来源之后展示 -->
            <template #detail:source="{ entity }">
              <span>{{ entity.source || '-' }}</span>
              <!-- 合同到期线索：关联合同，可点击跳合同列表并打开详情 -->
              <template v-if="entity.sourceType === 3">
                <span class="source-ref-label">关联合同：</span>
                <ElButton v-if="entity.sourceRefId" link type="primary" @click="handleViewSourceRef">{{
                  entity.sourceRefName || `合同#${entity.sourceRefId}`
                }}</ElButton>
                <span v-else>-</span>
              </template>
              <!-- 投标未中标线索：关联招投标项目，可点击跳招投标列表并打开详情 -->
              <template v-else-if="entity.sourceType === 4">
                <span class="source-ref-label">关联招投标项目：</span>
                <ElButton v-if="entity.sourceRefId" link type="primary" @click="handleViewSourceRef">{{
                  entity.sourceRefName || `项目#${entity.sourceRefId}`
                }}</ElButton>
                <span v-else>-</span>
              </template>
            </template>
          </DynamicDetail>
        </DetailSection>
        <DetailSection title="跟进记录">
          <template #actions>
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
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    getClueDetail,
    getClueFollowList,
    convertClueToOpportunity,
    formatClueRegion,
    clueAssignStatusMap,
    type Clue,
    type ClueFollowRecord
  } from '@/api/clue'
  import ClueFollowForm from './ClueFollowForm.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'

  defineOptions({ name: 'ClueDetailDrawer' })

  const visible = defineModel<boolean>('open', { default: false })
  const props = defineProps<{ clueId: number | null }>()
  // 线索转化成功后通知父级刷新列表
  const emit = defineEmits<{ converted: [] }>()

  const router = useRouter()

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
  const converting = ref(false)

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

  /** 线索转商机（二次确认，成功后刷新详情并通知父级） */
  async function handleConvert() {
    if (!clue.value) return
    try {
      await ElMessageBox.confirm(
        `确定将线索「${clue.value.customerName}」转为商机吗？转化后可在商机模块继续跟进。`,
        '转商机',
        { type: 'warning' }
      )
      converting.value = true
      await convertClueToOpportunity(clue.value.id)
      ElMessage.success('已转为商机')
      if (props.clueId != null) await fetchDetail(props.clueId)
      emit('converted')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') {
        ElMessage.error(error.message || '转商机失败')
      }
    } finally {
      converting.value = false
    }
  }

  // 抽屉打开且有 ID 时加载详情与跟进记录
  watch(
    () => [visible.value, props.clueId] as const,
    ([open, id]) => {
      if (open && id != null) {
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
