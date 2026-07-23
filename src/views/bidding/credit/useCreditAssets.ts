import { ref, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import { batchDownloadFiles } from '@/utils/fileAsset'
import type {
  DetailField,
  DetailAttachment,
  DetailTable
} from '@/components/AssetDetailDrawer/index.vue'

/**
 * 企业资信库各页签通用的资料能力：多选批量下载 + 查看详情抽屉
 * @param extractFiles 从单行记录提取其全部附件文件名的函数
 */
export function useCreditAssets<T>(extractFiles: (row: T) => (string | undefined)[]) {
  // 多选与批量下载
  const selectedRows = ref<T[]>([]) as Ref<T[]>
  function handleSelectionChange(rows: T[]) {
    selectedRows.value = rows
  }
  async function handleBatchDownload() {
    if (!selectedRows.value.length) {
      ElMessage.warning('请先勾选要下载的记录')
      return
    }
    const files = selectedRows.value.flatMap((row) => extractFiles(row))
    const valid = files.filter((f) => !!f)
    if (!valid.length) {
      ElMessage.warning('所选记录暂无可下载的附件')
      return
    }
    const count = await batchDownloadFiles(valid)
    ElMessage.success(`已开始下载 ${count} 个附件`)
  }

  // 查看详情
  const detailVisible = ref(false)
  const detailTitle = ref('详情')
  const detailFields = ref<DetailField[]>([])
  const detailTables = ref<DetailTable[]>([])
  const detailAttachments = ref<DetailAttachment[]>([])
  function openDetail(payload: {
    title: string
    fields: DetailField[]
    tables?: DetailTable[]
    attachments: DetailAttachment[]
  }) {
    detailTitle.value = payload.title
    detailFields.value = payload.fields
    detailTables.value = payload.tables || []
    detailAttachments.value = payload.attachments
    detailVisible.value = true
  }

  return {
    selectedRows,
    handleSelectionChange,
    handleBatchDownload,
    detailVisible,
    detailTitle,
    detailFields,
    detailTables,
    detailAttachments,
    openDetail
  }
}
