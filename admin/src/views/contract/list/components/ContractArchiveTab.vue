<!-- 合同详情「档案归档」Tab：展示本合同的归档记录（提交即归档，不走审批），可发起归档，行内操作与档案归档列表一致 -->
<template>
  <div class="contract-archive-tab">
    <!-- 发起归档：锁定当前合同，按钮权限与档案归档菜单同一权限点 -->
    <div v-if="canWrite && can('add') && canApply" class="tab-toolbar">
      <ElButton type="primary" :icon="Plus" @click="openApply">发起归档</ElButton>
    </div>
    <ElTable :data="records" size="small" empty-text="暂无归档记录">
      <ElTableColumn label="归档类型" width="100">
        <template #default="{ row }">
          <!-- 原件 primary / 扫描件 success，与归档列表同色系 -->
          <ElTag
            :type="row.archiveType === '原件' ? 'primary' : 'success'"
            size="small"
            disable-transitions
          >
            {{ row.archiveType }}
          </ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn label="归档编号" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.archiveNo || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn label="归档人" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.archivistName || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn label="原件数量" width="100">
        <template #default="{ row }">{{ originalText(row.archiveType, row.paperCount) }}</template>
      </ElTableColumn>
      <ElTableColumn label="存放位置" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ originalText(row.archiveType, row.location) }}</template>
      </ElTableColumn>
      <ElTableColumn label="扫描件附件" width="110">
        <template #default="{ row }">
          {{ row.archiveType === '扫描件' ? `${row.attachments?.length || 0} 个` : '-' }}
        </template>
      </ElTableColumn>
      <ElTableColumn label="归档时间" width="170">
        <template #default="{ row }">{{ row.archiveTime || '-' }}</template>
      </ElTableColumn>
      <!-- 操作列：与档案归档列表同一组按钮与权限点，全部无权限时整列隐藏 -->
      <ElTableColumn v-if="hasAnyRowAction" label="操作" width="320" fixed="right">
        <template #default="{ row }">
          <ElButton v-if="can('detail')" link type="primary" @click="openDetail(row.id)"
            >详情</ElButton
          >
          <ElButton
            v-if="can('detail') && row.archiveType === '扫描件'"
            link
            type="primary"
            @click="showAttachments(row as ArchiveRecord)"
            >查看附件</ElButton
          >
          <ElButton
            v-if="canWrite && can('re-archive')"
            link
            type="primary"
            @click="openReArchive(row as ArchiveRecord)"
            >重新归档</ElButton
          >
          <ElButton
            v-if="canWrite && can('delete')"
            link
            type="danger"
            @click="handleDelete(row as ArchiveRecord)"
            >删除</ElButton
          >
          <AuditLogButton
            v-if="can('audit-log')"
            entity-type="contractArchive"
            :entity-id="row.id"
          />
        </template>
      </ElTableColumn>
    </ElTable>

    <!-- 发起归档与重新归档共用：传 record 为重新归档，否则锁定当前合同发起 -->
    <ArchiveApplyDialog
      v-model:open="applyVisible"
      :record="reArchiveRecord"
      :contract="reArchiveRecord ? null : contract"
      @success="emit('changed')"
    />
    <!-- 扫描件附件预览：与档案归档列表同一展示；叠在合同详情抽屉上，需挂到 body -->
    <ElDrawer
      class="crm-detail-drawer"
      v-model="attachmentVisible"
      title="扫描件附件"
      size="1600px"
      append-to-body
    >
      <ElEmpty v-if="!selectedAttachments.length" description="暂无扫描件附件" />
      <div v-else class="archive-attachment-previews">
        <ElCard
          v-for="(name, index) in selectedAttachments"
          :key="`${name}-${index}`"
          shadow="never"
        >
          <template #header>
            <div class="attachment-preview-header">
              <span>{{ name }}</span>
              <ElTag size="small">{{ getFileExt(name).toUpperCase() || '文件' }}</ElTag>
            </div>
          </template>
          <div class="attachment-preview-content">
            <ElIcon><Document /></ElIcon>
            <span>{{ getFileKind(name) === 'image' ? '扫描件图片预览' : '扫描件文件预览' }}</span>
            <small>{{ name }}</small>
          </div>
        </ElCard>
      </div>
    </ElDrawer>
    <!-- 归档记录详情：复用档案归档菜单的详情抽屉（含附件查看与下载） -->
    <ArchiveDetailDrawer v-model:open="detailVisible" :archive-id="detailId" />
  </div>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Document } from '@element-plus/icons-vue'
  import { deleteArchive, type ArchiveRecord } from '@/api/contractFlow'
  import type { Contract } from '@/api/contract'
  import { ARCHIVABLE_STATUSES } from '@/config/contractRules'
  import { useAuth } from '@/composables/useAuth'
  import { getFileExt, getFileKind } from '@/utils/fileAsset'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ArchiveApplyDialog from '@/views/contract/archive/components/ArchiveApplyDialog.vue'
  import ArchiveDetailDrawer from '@/views/contract/archive/components/ArchiveDetailDrawer.vue'

  defineOptions({ name: 'ContractArchiveTab' })

  const props = withDefaults(
    defineProps<{
      /** 本合同的归档记录（由合同详情随详情一并加载） */
      records: ArchiveRecord[]
      /** 当前合同：发起归档时锁定为该合同 */
      contract?: Contract | null
      /** 是否允许写操作（发起/重新归档/删除）；工作台只读视图传 false */
      writable?: boolean
    }>(),
    { contract: null, writable: true }
  )
  // 归档记录有增删改时通知合同详情重新加载（归档记录 + 合同归档标记）
  const emit = defineEmits<{ changed: [] }>()

  // 按钮权限：与档案归档菜单同一组权限点；归档人对名下合同可发起归档，故不受合同 viewOnly 限制
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`contract:archive:${action}`)
  const canWrite = computed(() => props.writable && !!props.contract)
  // 与档案归档页「发起归档」可选合同同口径：已生效或已终止、无在途审批、原件与扫描件至少一项未归档
  const canApply = computed(() => {
    const c = props.contract
    if (!c || !ARCHIVABLE_STATUSES.includes(c.status) || c.pendingAction) return false
    return c.archiveOriginal !== '是' || c.archiveScan !== '是'
  })
  const hasAnyRowAction = computed(
    () =>
      can('detail') || can('audit-log') || (canWrite.value && (can('re-archive') || can('delete')))
  )

  /** 原件登记字段：扫描件行不适用显示「-」，原件空值同样显示「-」 */
  function originalText(archiveType: string, value: unknown) {
    if (archiveType !== '原件') return '-'
    return value === null || value === undefined || value === '' ? '-' : String(value)
  }

  // 发起归档 / 重新归档：同一弹窗，reArchiveRecord 为空即发起（锁定当前合同）
  const applyVisible = ref(false)
  const reArchiveRecord = ref<ArchiveRecord | null>(null)
  function openApply() {
    reArchiveRecord.value = null
    applyVisible.value = true
  }
  function openReArchive(row: ArchiveRecord) {
    reArchiveRecord.value = row
    applyVisible.value = true
  }

  // 扫描件附件预览
  const attachmentVisible = ref(false)
  const selectedAttachments = ref<string[]>([])
  function showAttachments(record: ArchiveRecord) {
    selectedAttachments.value = record.attachments || []
    attachmentVisible.value = true
  }

  // 归档记录详情：按 id 打开只读抽屉，抽屉内取最新数据
  const detailVisible = ref(false)
  const detailId = ref<number | null>(null)
  function openDetail(id: number) {
    detailId.value = id
    detailVisible.value = true
  }

  /** 删除归档记录：二次确认后删除，服务端按剩余记录同步合同的归档标记 */
  async function handleDelete(row: ArchiveRecord) {
    try {
      await ElMessageBox.confirm(
        `确定删除归档记录「${row.contractName}（${row.archiveType}归档）」吗？删除后不可恢复。`,
        '删除归档记录',
        { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
      )
      await deleteArchive(row.id)
      ElMessage.success('归档记录已删除')
      emit('changed')
    } catch (error: any) {
      if (error !== 'cancel' && error?.message) ElMessage.error(error.message)
    }
  }
</script>

<style lang="scss" scoped>
  .tab-toolbar {
    display: flex;
    justify-content: flex-end;
    margin-bottom: 12px;
  }

  // 附件预览抽屉挂在 body 上，样式不能嵌套在 Tab 根节点下
  .archive-attachment-previews {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
    gap: 16px;
  }

  .attachment-preview-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    overflow-wrap: anywhere;
  }

  .attachment-preview-content {
    display: flex;
    min-height: 320px;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    color: var(--el-text-color-secondary);
    background: var(--el-fill-color-light);

    .el-icon {
      font-size: 56px;
      color: var(--el-color-primary-light-3);
    }

    small {
      overflow-wrap: anywhere;
    }
  }
</style>
