<!-- 通用资料详情抽屉：展示字段信息 + 附件清单，附件支持在线预览、单个下载、批量下载 -->
<template>
  <ElDrawer
    class="crm-detail-drawer"
    :model-value="modelValue"
    :title="title"
    size="1600px"
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
  >
    <div class="asset-detail">
      <!-- 字段信息 -->
      <DetailSection title="基本信息" class="detail-descriptions">
        <!-- 区块头操作区：与其他详情抽屉一致，link 按钮挂在「基本信息」标题右侧 -->
        <template v-if="$slots.actions || editable" #actions>
          <!-- 只读态：父级自定义操作 + 就地编辑入口 -->
          <template v-if="!editMode">
            <slot name="actions" />
            <ElButton v-if="editable" link type="primary" @click="enterEdit">编辑</ElButton>
          </template>
          <!-- 编辑态：取消/保存（保存 loading 由父级 saving 驱动） -->
          <template v-else>
            <ElButton link @click="cancelEdit">取消</ElButton>
            <ElButton link type="primary" :loading="saving" @click="emit('save')">保存</ElButton>
          </template>
        </template>
        <!-- 编辑态：渲染父级传入的 #edit 内嵌编辑表单，替换只读字段区 -->
        <slot v-if="editMode" name="edit" />
        <!-- 配置驱动模式：传入 fieldLocation 时字段区改由 DynamicDetail 读「页面字段编排」渲染，与画布同源；派生字段走透传的 #detail:* 插槽 -->
        <DynamicDetail
          presentation="summary"
          v-else-if="fieldLocation"
          :menu="fieldLocation.menu"
          :sub-page="fieldLocation.subPage"
          :sub-module="fieldLocation.subModule"
          :entity="entity || {}"
          :column="detailColumn"
          :tag-maps="fieldTagMaps"
          :value-maps="fieldValueMaps"
        >
          <!-- 把父级所有 #detail:* 插槽透传给 DynamicDetail（派生字段逃生舱，样板无派生不触发） -->
          <template v-for="name in detailSlotNames" :key="name" #[name]="scope">
            <slot :name="name" v-bind="scope" />
          </template>
        </DynamicDetail>
        <!-- 兼容模式：未传 fieldLocation 时维持原有 fields 硬渲染，未改造页零影响 -->
        <!-- detail-desc-uniform：列宽与配置驱动分支一致（见 app.scss） -->
        <DetailDescriptions v-else class="detail-desc-uniform" :column="3">
          <ElDescriptionsItem
            v-for="(field, index) in fields"
            :key="index"
            :label="field.label"
            :span="field.span || 1"
          >
            {{ displayValue(field.value) }}
          </ElDescriptionsItem>
        </DetailDescriptions>
      </DetailSection>

      <!-- 配置驱动明细子表：传入 tableConfigs 时列由「页面字段编排」驱动（DynamicTable），导出列同源（收集运行时列）；编辑态由内嵌表单承载，隐藏 -->
      <template v-if="tableConfigs && !editMode">
        <div
          v-for="(cfg, cIndex) in tableConfigs"
          :key="`cfg-${cIndex}`"
          class="detail-table-block"
        >
          <div class="detail-table-head">
            <span class="detail-table-title">{{ cfg.title }}（{{ cfg.rows.length }}）</span>
            <ElButton
              v-if="cfg.rows.length"
              type="primary"
              size="small"
              :icon="Download"
              @click="handleExportConfigTable(cfg, cIndex)"
            >
              导出 Excel
            </ElButton>
          </div>
          <DynamicTable
            v-if="cfg.rows.length"
            :menu="cfg.location.menu"
            :sub-page="cfg.location.subPage"
            :sub-module="cfg.location.subModule"
            :data="cfg.rows"
            size="small"
            :stripe="false"
            @columns-loaded="(cols) => onConfigColumnsLoaded(cIndex, cols)"
          />
          <ElEmpty v-else :image-size="60" description="暂无明细" />
        </div>
      </template>

      <!-- 兼容模式：未传 tableConfigs 时维持原有 detailTables 硬渲染（编辑态隐藏） -->
      <div
        v-for="(table, tIndex) in tableConfigs || editMode ? [] : detailTables || []"
        :key="tIndex"
        class="detail-table-block"
      >
        <div class="detail-table-head">
          <span class="detail-table-title">{{ table.title }}（{{ table.rows.length }}）</span>
          <ElButton
            v-if="table.rows.length"
            type="primary"
            size="small"
            :icon="Download"
            @click="handleExportTable(table)"
          >
            导出 Excel
          </ElButton>
        </div>
        <ElTable v-if="table.rows.length" :data="table.rows" border size="small">
          <ElTableColumn
            v-for="col in table.columns"
            :key="col.prop"
            :prop="col.prop"
            :label="col.label"
            align="center"
            show-overflow-tooltip
          />
        </ElTable>
        <ElEmpty v-else :image-size="60" description="暂无明细" />
      </div>

      <!-- 附件清单（编辑态由内嵌表单承载附件上传，隐藏只读附件区） -->
      <div v-if="!editMode" class="attachment-block">
        <div class="attachment-head">
          <span class="attachment-title">
            <ElIcon><Files /></ElIcon>
            附件资料（{{ validAttachments.length }}）
          </span>
          <!-- 下载受限时置灰并挂原因；包 span 是因禁用态 ElButton 不冒泡鼠标事件，提示会失效 -->
          <ElTooltip
            v-if="validAttachments.length"
            :disabled="!downloadDisabledReason"
            :content="downloadDisabledReason"
            placement="top"
          >
            <span>
              <ElButton
                type="primary"
                size="small"
                :icon="Download"
                :disabled="!!downloadDisabledReason"
                @click="handleBatchDownload"
              >
                批量下载
              </ElButton>
            </span>
          </ElTooltip>
        </div>

        <div v-if="validAttachments.length" class="attachment-list">
          <div v-for="(item, index) in validAttachments" :key="index" class="attachment-item">
            <div class="attachment-info">
              <ElTag size="small" type="info" disable-transitions>
                {{ FILE_KIND_LABEL[getFileKind(item.fileName)] }}
              </ElTag>
              <span class="attachment-label">{{ item.label }}</span>
              <span class="attachment-file">{{ item.fileName }}</span>
            </div>
            <div class="attachment-actions">
              <ElButton
                v-if="isPreviewable(item.fileName)"
                link
                type="primary"
                :icon="View"
                @click="handlePreview(item.fileName)"
              >
                预览
              </ElButton>
              <ElTooltip
                :disabled="!downloadDisabledReason"
                :content="downloadDisabledReason"
                placement="top"
              >
                <span>
                  <ElButton
                    link
                    type="primary"
                    :icon="Download"
                    :disabled="!!downloadDisabledReason"
                    @click="handleDownload(item.fileName)"
                  >
                    下载
                  </ElButton>
                </span>
              </ElTooltip>
            </div>
          </div>
        </div>
        <ElEmpty v-else :image-size="80" description="暂无附件资料" />
      </div>
    </div>

    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import { computed, ref, useSlots } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Download, View, Files } from '@element-plus/icons-vue'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { fieldKey } from '@/components/DynamicForm/fieldKey'
  import {
    getFileKind,
    isPreviewable,
    FILE_KIND_LABEL,
    downloadFile,
    batchDownloadFiles
  } from '@/utils/fileAsset'
  import { exportRowsToExcel } from '@/utils/exportExcel'
  import { reportExportAudit } from '@/utils/auditReport'

  defineOptions({ name: 'AssetDetailDrawer' })

  /** 详情字段项 */
  export interface DetailField {
    label: string
    value: unknown
    /** 描述列跨度，默认 1 */
    span?: number
  }

  /** 附件项 */
  export interface DetailAttachment {
    label: string
    fileName?: string
  }

  /** 明细子表：以表格形式展示结构化子表数据，支持导出 Excel */
  export interface DetailTable {
    /** 表标题 */
    title: string
    /** 列定义（prop 对应行字段，label 为中文表头） */
    columns: { prop: string; label: string }[]
    /** 行数据 */
    rows: Record<string, unknown>[]
    /** 导出文件名（缺省用 title） */
    exportFileName?: string
  }

  /** 位置三级定位（配置驱动模式用） */
  export interface DetailLocation {
    menu: string
    subPage: string
    subModule: string
  }

  /** 配置驱动明细子表：列由「页面字段编排」驱动，仅需提供位置 + 行数据 */
  export interface DetailTableConfig {
    /** 表标题 */
    title: string
    /** 列配置位置（对应一个 nodeKind=list 的编排节点） */
    location: DetailLocation
    /** 行数据 */
    rows: Record<string, unknown>[]
    /** 导出文件名（缺省用 title） */
    exportFileName?: string
  }

  const props = withDefaults(
    defineProps<{
      modelValue: boolean
      title: string
      /** 兼容模式字段（未传 fieldLocation 时生效） */
      fields?: DetailField[]
      attachments?: DetailAttachment[]
      /** 兼容模式子表（未传 tableConfigs 时生效） */
      detailTables?: DetailTable[]
      /** 配置驱动：字段区位置，传了则字段走 DynamicDetail 读编排配置 */
      fieldLocation?: DetailLocation
      /** 配置驱动：DynamicDetail 取值源实体 */
      entity?: Record<string, unknown> | null
      /** 配置驱动：字段区每行列数，对齐兼容模式 ElDescriptions 的三列 */
      detailColumn?: number
      /** 配置驱动：透传 DynamicDetail 的标签配色映射 */
      fieldTagMaps?: Record<
        string,
        Record<string, { label?: string; type?: string; tagType?: string }>
      >
      /** 配置驱动：透传 DynamicDetail 的编码→文案映射 */
      fieldValueMaps?: Record<string, Record<string, string>>
      /** 配置驱动：明细子表列表，传了则子表走 DynamicTable 读编排配置 */
      tableConfigs?: DetailTableConfig[]
      /** 就地编辑：开启后标题栏显示「编辑」入口，编辑态渲染 #edit 插槽替换只读字段区 */
      editable?: boolean
      /** 就地编辑：保存按钮 loading 状态（由父级编辑表单的 submitting 驱动） */
      saving?: boolean
      /** 下载受限原因：传了则单个下载与批量下载置灰并悬停提示该原因 */
      downloadDisabledReason?: string
    }>(),
    {
      fields: () => [],
      detailColumn: 3,
      entity: null,
      fieldTagMaps: () => ({}),
      fieldValueMaps: () => ({}),
      editable: false,
      saving: false
    }
  )

  const emit = defineEmits<{
    'update:modelValue': [value: boolean]
    /** 就地编辑：点击保存，父级据此调用编辑表单的 submit() */
    save: []
    /** 就地编辑：点击取消 */
    cancel: []
  }>()

  // 就地编辑态：父级可通过 v-model:editMode 同步
  const editMode = defineModel<boolean>('editMode', { default: false })

  /** 进入编辑态 */
  function enterEdit() {
    editMode.value = true
  }

  /** 取消编辑：退出编辑态并通知父级 */
  function cancelEdit() {
    editMode.value = false
    emit('cancel')
  }

  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)

  const slots = useSlots()
  // 父级传入的 #detail:* 插槽名，透传给 DynamicDetail 作派生字段逃生舱
  const detailSlotNames = computed(() => Object.keys(slots).filter((n) => n.startsWith('detail:')))
  // 各配置子表运行时列（DynamicTable columns-loaded 收集），供导出与渲染同源
  const configColumns = ref<Record<number, PlacementFieldItem[]>>({})
  function onConfigColumnsLoaded(index: number, cols: PlacementFieldItem[]) {
    configColumns.value = { ...configColumns.value, [index]: cols }
  }

  /** 仅保留有文件名的附件 */
  const validAttachments = computed(() => (props.attachments || []).filter((a) => !!a.fileName))

  function displayValue(value: unknown): string {
    if (value === null || value === undefined || value === '') return '-'
    return String(value)
  }

  function handlePreview(fileName?: string) {
    previewFile.value = fileName
    previewVisible.value = true
  }

  function handleDownload(fileName?: string) {
    if (props.downloadDisabledReason) return
    downloadFile(fileName)
  }

  async function handleBatchDownload() {
    if (props.downloadDisabledReason) return
    const files = validAttachments.value.map((a) => a.fileName)
    if (!files.length) {
      ElMessage.warning('当前记录暂无可下载的附件')
      return
    }
    const count = await batchDownloadFiles(files)
    ElMessage.success(`已开始下载 ${count} 个附件`)
  }

  /** 配置驱动子表导出：列取运行时收集的编排列（与表格渲染同源），保证导出随编排动态变 */
  function handleExportConfigTable(cfg: DetailTableConfig, index: number) {
    if (!cfg.rows.length) {
      ElMessage.warning('当前明细暂无可导出的数据')
      return
    }
    const cols = configColumns.value[index] || []
    const exportCols = cols.map((c) => ({
      prop: fieldKey(c),
      label: c.columnLabel || c.dictName || fieldKey(c)
    }))
    const name = cfg.exportFileName || cfg.title
    exportRowsToExcel(name, exportCols, cfg.rows)
    reportExportAudit(name, [{ name: cfg.title, columns: exportCols, rows: cfg.rows }])
    ElMessage.success('已开始导出')
  }

  function handleExportTable(table: DetailTable) {
    if (!table.rows.length) {
      ElMessage.warning('当前明细暂无可导出的数据')
      return
    }
    const name = table.exportFileName || table.title
    exportRowsToExcel(name, table.columns, table.rows)
    reportExportAudit(name, [{ name: table.title, columns: table.columns, rows: table.rows }])
    ElMessage.success('已开始导出')
  }
</script>

<style lang="scss" scoped>
  // 标题栏：标题 + 右侧操作区两端对齐
  .asset-detail {
    .detail-descriptions {
      margin-bottom: 20px;
    }
  }

  .detail-table-block {
    margin-bottom: 20px;

    .detail-table-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: var(--detail-heading-spacing, 12px);

      .detail-table-title {
        font-size: var(--detail-heading-size, 14px);
        font-weight: var(--detail-heading-weight, 500);
        color: var(--el-text-color-primary);
      }
    }
  }

  .attachment-block {
    .attachment-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: var(--detail-heading-spacing, 12px);

      .attachment-title {
        display: flex;
        gap: 6px;
        align-items: center;
        font-size: var(--detail-heading-size, 14px);
        font-weight: var(--detail-heading-weight, 500);
        color: var(--el-text-color-primary);
      }
    }

    .attachment-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .attachment-item {
      display: flex;
      gap: 12px;
      align-items: center;
      justify-content: space-between;
      padding: 10px 14px;
      background: var(--el-fill-color-light);
      border-radius: 8px;

      .attachment-info {
        display: flex;
        flex: 1;
        gap: 10px;
        align-items: center;
        min-width: 0;

        .attachment-label {
          flex-shrink: 0;
          font-size: 13px;
          color: var(--el-text-color-regular);
        }

        .attachment-file {
          overflow: hidden;
          font-size: 13px;
          color: var(--el-text-color-secondary);
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }

      .attachment-actions {
        display: flex;
        flex-shrink: 0;
        // el-ui.scss 已全局归零相邻按钮 margin，并排按钮须由父容器 gap 控制（与 .op-actions 同为 12px）
        gap: 12px;
        align-items: center;
      }
    }
  }
</style>
