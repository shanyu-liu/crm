<!-- 列表列编排器：列表类位置(nodeKind=list)的画布形态。
     中间列清单(拖拽排序/显隐/删除) + 实时表格预览，右侧列属性面板。
     从左侧字段库拖字段进列清单即新增一列(nodeType=column)。 -->
<template>
  <div class="list-column-designer">
    <!-- 中：列清单 + 预览 -->
    <section class="cols-panel" v-loading="loading">
      <div class="panel-head">
        <span class="panel-title">列表列</span>
        <span class="panel-count">已配置 {{ columns.length }} 列</span>
        <span class="panel-hint">从左侧拖入字段成列，点选配置，拖动排序，开关控制显隐</span>
      </div>

      <!-- 实时表格预览：按当前列配置渲染表头 + 一行示例 -->
      <div class="preview-wrap">
        <ElTable :data="previewRows" border size="small" style="width: 100%">
          <ElTableColumn
            v-for="col in visibleColumns"
            :key="col.id"
            :label="col.columnLabel || col.dictName"
            :width="previewWidth(col)"
            :min-width="previewMinWidth(col)"
            :align="col.columnAlign || 'center'"
          >
            <template #default="{ row }">{{ row[col.dictCode] }}</template>
          </ElTableColumn>
          <template #empty>暂无列，请从左侧拖入字段</template>
        </ElTable>
      </div>

      <!-- 列清单：可拖拽排序、显隐开关、删除；也是字段库拖入的落点 -->
      <VueDraggable
        v-model="columns"
        :group="{ name: 'form-widget', put: true }"
        item-key="id"
        handle=".col-drag"
        class="col-list"
        @add="onAdd"
        @update="onSort"
      >
        <div
          v-for="col in columns"
          :key="col.id"
          class="col-row"
          :class="{ 'is-active': col.id === selectedId, 'is-hidden': col.visible === 0 }"
          @click="selectedId = col.id"
        >
          <ElIcon class="col-drag"><Rank /></ElIcon>
          <span class="col-name">{{ col.columnLabel || col.dictName || col.dictCode }}</span>
          <ElTag size="small" type="info" disable-transitions>{{ formatLabel(col.columnFormat) }}</ElTag>
          <ElSwitch
            :model-value="col.visible !== 0"
            size="small"
            @update:model-value="(v) => toggleVisible(col, !!v)"
            @click.stop
          />
          <ElIcon class="col-del" @click.stop="removeColumn(col)"><Delete /></ElIcon>
        </div>
        <ElEmpty v-if="!columns.length" :image-size="70" description="从左侧字段库拖入字段成列" />
      </VueDraggable>
    </section>

    <!-- 右：列属性面板 -->
    <ColumnPropertyPanel :column="selectedColumn" @save="saveColumnProps" />
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { VueDraggable } from 'vue-draggable-plus'
  import { Rank, Delete } from '@element-plus/icons-vue'
  import {
    getFieldsByPlacement,
    addFieldPlacement,
    deleteFieldPlacement,
    sortFieldPlacements,
    updateFieldPlacement,
    type PlacementFieldItem,
    type DictFieldPlacement
  } from '@/api/dictionary'
  import ColumnPropertyPanel from './ColumnPropertyPanel.vue'

  defineOptions({ name: 'ListColumnDesigner' })

  const props = defineProps<{
    /** 当前列表位置六字段（menu/menuName/subPage/subPageName/subModule/subModuleName） */
    location: {
      menu: string
      menuName: string
      subPage: string
      subPageName: string
      subModule: string
      subModuleName: string
    }
  }>()

  const loading = ref(false)
  // 当前位置的列配置（nodeType=column），拖拽直接改这个数组
  const columns = ref<PlacementFieldItem[]>([])
  const selectedId = ref<number | null>(null)

  const selectedColumn = computed(
    () => columns.value.find((c) => c.id === selectedId.value) || null
  )
  // 预览只渲染显示列
  const visibleColumns = computed(() => columns.value.filter((c) => c.visible !== 0))

  /**
   * 自适应填充列 id：与运行时 DynamicTable 兜底逻辑一致，保证预览与真实表格表现同步。
   * 当所有可见列都填了固定 columnWidth（无自适应列）时，右侧会留白；此处挑一列转 min-width 撑满。
   * 有任一列未填宽度（本就自适应）时返回 null 不干预。
   */
  const fillColumnId = computed<number | null>(() => {
    const cols = visibleColumns.value
    if (!cols.length) return null
    // 已有未设宽度的自适应列则不干预
    if (cols.some((c) => !c.columnWidth)) return null
    // 候选池排除序号列（columnFormat=index）：序号列走 type=index、不应被拉伸，
    // 与运行时 DynamicTable 的 dataColumns 过滤保持一致
    const dataCols = cols.filter((c) => c.columnFormat !== 'index')
    if (!dataCols.length) return null
    // 只按格式挑文本列，不看对齐（与运行时 DynamicTable 一致）
    const textCols = dataCols.filter((c) => (c.columnFormat || 'text') === 'text')
    const target = textCols.length ? textCols[textCols.length - 1] : dataCols[dataCols.length - 1]
    return target.id
  })

  /** 预览列固定宽度：填充列不占固定宽（由 min-width 接管撑满） */
  function previewWidth(col: PlacementFieldItem): number | string | undefined {
    return col.id === fillColumnId.value ? undefined : col.columnWidth || undefined
  }

  /** 预览列最小宽度：填充列以原固定宽为下限，保底不被压缩 */
  function previewMinWidth(col: PlacementFieldItem): number | string | undefined {
    return col.id === fillColumnId.value ? col.columnWidth || 120 : undefined
  }

  // 预览示例行：每列填字段名占位，让表头列宽/对齐直观可见
  const previewRows = computed(() => {
    const row: Record<string, unknown> = {}
    columns.value.forEach((c) => {
      row[c.dictCode] = `示例${c.columnLabel || c.dictName || c.dictCode}`
    })
    return [row]
  })

  /** 格式化类型显示名 */
  function formatLabel(f?: string): string {
    return { text: '文本', tag: '标签', amount: '金额', date: '日期' }[f || 'text'] || '文本'
  }

  /** 拉取当前位置的列配置（仅 column 节点，按 orderNum 升序） */
  async function load() {
    if (!props.location.menu) {
      columns.value = []
      return
    }
    loading.value = true
    try {
      const { data } = await getFieldsByPlacement({
        menu: props.location.menu,
        subPage: props.location.subPage,
        subModule: props.location.subModule
      })
      columns.value = (data?.list || [])
        .filter((c) => c.nodeType === 'column')
        .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
      if (!columns.value.some((c) => c.id === selectedId.value)) selectedId.value = null
    } catch (error: any) {
      ElMessage.error(error.message || '加载列配置失败')
      columns.value = []
    } finally {
      loading.value = false
    }
  }

  /** 从字段库拖入 = 新增一列（nodeType=column），落点末尾 */
  async function onAdd(e: { data?: { dictCode?: string } }) {
    const dictCode = e?.data?.dictCode
    if (!dictCode) {
      await load()
      return
    }
    // 重复列守卫：同 dictCode 已存在则撤销
    if (columns.value.filter((c) => c.dictCode === dictCode).length > 1) {
      ElMessage.warning('该字段已作为列存在')
      await load()
      return
    }
    loading.value = true
    try {
      await addFieldPlacement({ dictCode, nodeType: 'column', ...props.location })
      await load()
      await persistOrder()
      selectedId.value = columns.value.find((c) => c.dictCode === dictCode)?.id ?? null
      ElMessage.success('已新增列')
    } catch (error: any) {
      ElMessage.error(error.message || '新增列失败')
      await load()
    } finally {
      loading.value = false
    }
  }

  /** 拖拽排序后按当前顺序批量保存 orderNum */
  async function persistOrder() {
    const orders = columns.value.map((c, i) => ({ id: c.id, orderNum: i + 1 }))
    await sortFieldPlacements(orders)
  }

  /** 拖拽排序回调 */
  async function onSort() {
    try {
      await persistOrder()
      ElMessage.success('列顺序已保存')
    } catch (error: any) {
      ElMessage.error(error.message || '保存排序失败')
      await load()
    }
  }

  /** 切换列显隐 */
  async function toggleVisible(col: PlacementFieldItem, show: boolean) {
    const visible = show ? 1 : 0
    try {
      await updateFieldPlacement({ id: col.id, visible })
      col.visible = visible
    } catch (error: any) {
      ElMessage.error(error.message || '保存显隐失败')
    }
  }

  /** 删除列（解除该位置的列绑定） */
  async function removeColumn(col: PlacementFieldItem) {
    try {
      await ElMessageBox.confirm(`确定移除列「${col.columnLabel || col.dictName}」吗？`, '提示', {
        type: 'warning'
      })
    } catch {
      return
    }
    try {
      await deleteFieldPlacement(col.id)
      if (selectedId.value === col.id) selectedId.value = null
      ElMessage.success('已移除列')
    } catch (error: any) {
      ElMessage.error(error.message || '移除失败')
    } finally {
      await load()
    }
  }

  /** 保存列属性（表头/列宽/对齐/格式化） */
  async function saveColumnProps(payload: {
    id: number
    columnLabel: string
    columnWidth: number | null
    columnAlign: string
    columnFormat: string
  }) {
    try {
      await updateFieldPlacement(payload as Partial<DictFieldPlacement> & { id: number })
      const col = columns.value.find((c) => c.id === payload.id)
      if (col) {
        col.columnLabel = payload.columnLabel
        col.columnWidth = payload.columnWidth
        col.columnAlign = payload.columnAlign as PlacementFieldItem['columnAlign']
        col.columnFormat = payload.columnFormat as PlacementFieldItem['columnFormat']
      }
      ElMessage.success('列属性已保存')
    } catch (error: any) {
      ElMessage.error(error.message || '保存列属性失败')
    }
  }

  watch(
    () => [props.location.menu, props.location.subPage, props.location.subModule],
    load,
    { immediate: true }
  )

  defineExpose({ reload: load })
</script>

<style lang="scss" scoped>
  .list-column-designer {
    display: flex;
    gap: 16px;
    flex: 1;
    min-width: 0;
  }

  .cols-panel {
    @include designer-panel;
    flex: 1;

    .panel-head {
      @include designer-panel-head;
    }

    .preview-wrap {
      padding: 16px 16px 0;
    }

    .col-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 16px;
      overflow-y: auto;
    }

    // 单列行：拖拽手柄 + 名称 + 格式标签 + 显隐开关 + 删除
    .col-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 12px;
      border: 1px solid var(--el-border-color-lighter);
      border-radius: 8px;
      background-color: var(--el-fill-color-light);
      font-size: 13px;
      cursor: pointer;
      transition: border-color 0.2s;

      &:hover {
        border-color: var(--el-color-primary);
      }

      &.is-active {
        border-color: var(--el-color-primary);
        background-color: var(--el-color-primary-light-9);
      }

      // 隐藏列：弱化展示
      &.is-hidden {
        opacity: 0.5;
      }

      .col-drag {
        cursor: grab;
        color: var(--el-text-color-secondary);
      }

      .col-name {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .col-del {
        color: var(--el-color-danger);
        cursor: pointer;
      }
    }
  }
</style>
