<!-- 标书管理标签页：标书上传与制作信息管理 -->
<template>
  <div class="bid-document-tab">
    <!-- 标书区块 -->
    <div class="block-header">
      <span class="block-title">标书（{{ makings.length }}）</span>
      <!-- 制作/审核埋点的 entityId 均为 biddingId，故按项目维度并列两个日志入口 -->
      <span class="block-ops">
        <AuditLogButton entity-type="bidDocMaking" :entity-id="biddingId" text="制作日志" />
        <AuditLogButton entity-type="bidDocReview" :entity-id="biddingId" text="审核日志" />
        <ElButton link type="primary" @click="openMakingForm(null)">新建标书</ElButton>
      </span>
    </div>
    <ElEmpty v-if="!makings.length" description="暂无标书记录" :image-size="60" />
    <div v-for="m in makings" :key="m.id" class="doc-item">
      <div class="doc-head">
        <span class="doc-name">{{ m.docName }} V{{ m.version }}</span>
        <span class="doc-ops">
          <ElTag :type="makingStatusTag(m.makingStatus)" size="small" disable-transitions>{{
            m.makingStatus
          }}</ElTag>
          <ElTag :type="reviewStatusTag(m.reviewStatus)" size="small" disable-transitions>
            审核：{{ m.reviewStatus || '待审核' }}
          </ElTag>
          <ElButton link type="primary" @click="openMakingForm(m)">编辑</ElButton>
          <ElButton link type="danger" @click="removeMaking(m)">删除</ElButton>
        </span>
      </div>
      <ElDescriptions :column="2" border size="small">
        <ElDescriptionsItem label="制作负责人">{{ m.owner || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="协同编辑人">{{
          (m.collaborators || []).join('、') || '-'
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="格式校验">
          <ElTag :type="checkTag(m.formatCheckStatus)" size="small" disable-transitions>{{
            m.formatCheckStatus
          }}</ElTag>
        </ElDescriptionsItem>
        <ElDescriptionsItem label="必填项校验">
          <ElTag :type="checkTag(m.requiredCheckStatus)" size="small" disable-transitions>{{
            m.requiredCheckStatus
          }}</ElTag>
        </ElDescriptionsItem>
        <ElDescriptionsItem label="计划完成">{{ m.planDate || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="实际完成">{{ m.actualDate || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="缺漏清单" :span="2">{{ m.missingList || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="创建时间">{{ m.createTime || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="更新时间">{{ m.updateTime || '-' }}</ElDescriptionsItem>
      </ElDescriptions>
      <!-- 标书章节子表：列走配置驱动,首列行序号走引擎index -->
      <DynamicTable
        v-if="m.sections?.length"
        menu="bidding"
        sub-page="bidding_detail"
        sub-module="bid_doc_section_column"
        :data="m.sections as unknown as Record<string, unknown>[]"
        size="small"
        :stripe="false"
        class="sub-table"
      />
      <!-- 标书附件列表 -->
      <div v-if="m.attachments?.length" class="attach-list">
        <span class="attach-label">附件：</span>
        <span v-for="(f, i) in m.attachments" :key="i" class="attach-item">
          <ElIcon><Document /></ElIcon>
          <span class="attach-name">{{ f.name }}</span>
          <ElButton v-if="isPreviewable(f.name)" link type="primary" @click="handlePreview(f.name)"
            >预览</ElButton
          >
          <ElButton link type="primary" @click="downloadFile(f.name)">下载</ElButton>
        </span>
      </div>
    </div>

    <!-- 附件预览弹窗 -->
    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />

    <BidDocMakingForm
      v-model:open="makingFormVisible"
      :bidding-id="biddingId"
      :preset-bidding="presetBidding"
      :edit-data="editMaking"
      @success="loadMakings"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Document } from '@element-plus/icons-vue'
  import { getMakingList, deleteMaking, type BidDocMaking } from '@/api/bidDocument'
  import BidDocMakingForm from './BidDocMakingForm.vue'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import { downloadFile, isPreviewable } from '@/utils/fileAsset'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'

  defineOptions({ name: 'BidDocumentTab' })

  const props = defineProps<{
    biddingId: number | null
    presetBidding: { id: number; name: string } | null
  }>()
  // 向父级上报标书条数，供详情抽屉 Tab 标题显示括号数字
  const emit = defineEmits<{ 'count-change': [count: number] }>()

  const makings = ref<BidDocMaking[]>([])
  const makingFormVisible = ref(false)
  const editMaking = ref<BidDocMaking | null>(null)

  // 附件预览
  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)
  function handlePreview(fileName?: string) {
    previewFile.value = fileName
    previewVisible.value = true
  }

  function makingStatusTag(status: string): 'info' | 'warning' | 'primary' | 'success' {
    if (status === '制作中') return 'primary'
    if (status === '待审核') return 'warning'
    if (status === '已完成') return 'success'
    return 'info'
  }
  // 标书卡片头部的审核状态标签色
  function reviewStatusTag(status: string): 'info' | 'warning' | 'primary' | 'success' | 'danger' {
    if (status === '审核中') return 'primary'
    if (status === '已通过') return 'success'
    if (status === '已驳回') return 'danger'
    return 'warning'
  }
  function checkTag(status: string): 'info' | 'success' | 'danger' {
    if (status === '通过') return 'success'
    if (status === '不通过') return 'danger'
    return 'info'
  }

  async function loadMakings() {
    if (!props.biddingId) return
    try {
      const { data } = await getMakingList({ biddingId: props.biddingId, page: 1, pageSize: 100 })
      makings.value = data?.list || []
    } catch {
      makings.value = []
    }
  }

  function openMakingForm(row: BidDocMaking | null) {
    editMaking.value = row
    makingFormVisible.value = true
  }

  async function removeMaking(row: BidDocMaking) {
    try {
      await ElMessageBox.confirm(`确认删除标书制作「${row.docName}」？`, '提示', { type: 'warning' })
      await deleteMaking(row.id)
      ElMessage.success('已删除')
      loadMakings()
    } catch (error: any) {
      if (error !== 'cancel' && error?.message) ElMessage.error(error.message)
    }
  }
  function reload() {
    loadMakings()
  }

  watch(
    () => props.biddingId,
    (val) => {
      if (val) reload()
    },
    { immediate: true }
  )

  // 列表条数变化时上报父级（Tab 标题括号数字）
  watch(
    () => makings.value.length,
    (count) => emit('count-change', count),
    { immediate: true }
  )

  defineExpose({ reload })
</script>

<style lang="scss" scoped>
  .bid-document-tab {
    .block-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      .block-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
      .block-ops {
        display: inline-flex;
        gap: 8px;
        align-items: center;
      }
    }
    .doc-item {
      margin-bottom: 16px;
      padding: 12px;
      border: 1px solid var(--el-border-color-lighter);
      border-radius: 6px;
      .doc-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
        .doc-name {
          font-weight: 600;
        }
        .doc-ops {
          display: inline-flex;
          gap: 8px;
          align-items: center;
        }
      }
      .sub-table {
        margin-top: 10px;
      }
      // 附件列表：图标 + 文件名 + 预览/下载
      .attach-list {
        margin-top: 10px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 16px;
        font-size: 13px;

        .attach-label {
          color: var(--el-text-color-secondary);
        }
        .attach-item {
          display: inline-flex;
          align-items: center;
          gap: 4px;

          .attach-name {
            color: var(--el-text-color-regular);
          }
        }
      }
    }
  }
</style>
