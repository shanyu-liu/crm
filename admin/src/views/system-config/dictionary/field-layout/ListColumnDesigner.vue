<!-- 列表列编排器：列表类位置(nodeKind=list)的画布形态。
     中间列清单(拖拽排序/显隐/删除) + 实时表格预览，右侧列属性面板。
     从左侧字段库拖字段进列清单即新增一列(nodeType=column)。 -->
<template>
  <div class="list-column-designer">
    <!-- 中：列清单 + 预览 -->
    <!-- 保存期间遮罩锁住列清单和属性面板，避免期间的改动被部分提交或被保存结果覆盖 -->
    <section class="cols-panel" v-loading="loading || saving">
      <div class="panel-head">
        <span class="panel-title">列表列</span>
        <span class="panel-count">已配置 {{ columns.length }} 列</span>
        <ElTag v-if="isDirty" size="small" type="warning" disable-transitions>未保存</ElTag>
        <span class="panel-hint"
          >拖入字段成列，点选配置，拖动排序，开关控制显隐；点「保存」后生效</span
        >
        <ElButton size="small" :disabled="!isDirty || saving || loading" @click="cancelDraft">
          取消
        </ElButton>
        <!-- 列保存归 edit；无权限时隐藏保存，草稿可浏览、可取消，提交由接口守卫兜底 -->
        <ElButton
          v-if="can('edit')"
          type="primary"
          size="small"
          :disabled="!isDirty || loading"
          :loading="saving"
          @click="saveDraft"
        >
          保存
        </ElButton>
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
            <template #default="{ row }">{{ row[fieldKey(col)] }}</template>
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
          <ElTag size="small" type="info" disable-transitions>{{
            formatLabel(col.columnFormat)
          }}</ElTag>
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
    <ColumnPropertyPanel
      ref="propertyPanelRef"
      v-loading="saving"
      :disabled="saving"
      :column="selectedColumn"
      @save="saveColumnProps"
      @pending="widthPending = $event"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch, nextTick, toRaw, onMounted, onBeforeUnmount } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { VueDraggable } from 'vue-draggable-plus'
  import { Rank, Delete } from '@element-plus/icons-vue'
  import {
    getFieldsByPlacement,
    addFieldPlacement,
    deleteFieldPlacement,
    sortFieldPlacements,
    updateFieldPlacement,
    type PlacementFieldItem
  } from '@/api/dictionary'
  import { supportsPlacementField } from '@/config/placementFieldSupport'
  import ColumnPropertyPanel from './ColumnPropertyPanel.vue'
  import { useColumnPreview } from './useColumnPreview'
  import { fieldKey } from '@/components/DynamicForm/fieldKey'
  import {
    buildSortPayload,
    columnProps,
    findForeignColumns,
    findGoneColumns,
    diffColumns,
    hasColumnChanges,
    matchServerIds
  } from './columnDraft'
  import { useDictPerm } from '../composables/useDictPerm'

  defineOptions({ name: 'ListColumnDesigner' })

  // 按钮权限：列保存归 edit（本组件只在编排页使用，取 system:dict-field-layout:* 前缀）
  const { can } = useDictPerm()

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

  // loaded：列清单（草稿）每次变化都上抛，父组件据此标注字段库「已添加」
  const emit = defineEmits<{ loaded: [columns: PlacementFieldItem[]] }>()

  const loading = ref(false)
  const saving = ref(false)
  let loadRequest = 0
  // 上次加载 / 保存后的列配置快照：用于比对草稿差异，以及「取消」时还原
  const original = ref<PlacementFieldItem[]>([])
  // 编辑中的草稿（nodeType=column）：拖入、删除、排序、显隐、列属性都只改这里，点「保存」才提交
  const columns = ref<PlacementFieldItem[]>([])
  const selectedId = ref<number | null>(null)
  // 草稿新增列的临时 id（负数递减），保存成功后换成后端返回的 id
  let tempId = 0

  // 保存失败且没能拉到服务端现状：快照可能过时，此时一律视为有改动（可保存 / 可取消重载）
  const snapshotStale = ref(false)

  // 属性面板实例：保存 / 离开前把还在防抖中的列宽写进草稿
  const propertyPanelRef = ref<InstanceType<typeof ColumnPropertyPanel>>()
  // 属性面板有还没同步的列宽（防抖中）：也算未保存，「保存」可点、关页签会提醒
  const widthPending = ref(false)

  const isDirty = computed(
    () =>
      widthPending.value ||
      snapshotStale.value ||
      hasColumnChanges(diffColumns(original.value, columns.value))
  )

  /** 浅拷贝列数组：快照与草稿互不影响（差异比对只看列属性这些基本类型字段） */
  function cloneColumns(list: readonly PlacementFieldItem[]) {
    return list.map((c) => ({ ...toRaw(c) }))
  }

  const selectedColumn = computed(
    () => columns.value.find((c) => c.id === selectedId.value) || null
  )
  // 实时表格预览（显示列、自适应填充列、预览列宽、示例行）
  const { visibleColumns, previewWidth, previewMinWidth, previewRows } = useColumnPreview(columns)

  /** 格式化类型显示名 */
  function formatLabel(f?: string): string {
    return { text: '文本', tag: '标签', amount: '金额', date: '日期' }[f || 'text'] || '文本'
  }

  /** 用列表同时刷新快照与草稿（两份独立拷贝） */
  function resetColumns(list: readonly PlacementFieldItem[]) {
    original.value = cloneColumns(list)
    columns.value = cloneColumns(list)
    snapshotStale.value = false
    if (!columns.value.some((c) => c.id === selectedId.value)) selectedId.value = null
  }

  /**
   * 拉取当前位置的列配置（仅 column 节点，按 orderNum 升序），会丢弃未保存的草稿。
   * keepOnError：拉取失败时保留草稿和快照（用于快照过时后的「取消」），不清空成 0 列
   */
  async function load(opts: { keepOnError?: boolean } = {}) {
    const requestId = ++loadRequest
    if (!props.location.menu) {
      resetColumns([])
      return
    }
    loading.value = true
    const { menu, subPage, subModule } = props.location
    try {
      // 列编排设计态：要看到全部列，不受当前人员字段权限过滤
      const { data } = await getFieldsByPlacement({ menu, subPage, subModule, scene: 'design' })
      if (requestId !== loadRequest) return
      resetColumns(
        (data?.list || [])
          .filter((c) => c.nodeType === 'column')
          .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
      )
    } catch (error: any) {
      if (requestId !== loadRequest) return
      ElMessage.error(error.message || '加载列配置失败')
      // 快照过时后「取消」重载失败：保留草稿和过时标记，用户可再点「取消」或「保存」，
      // 不清空成 0 列（否则字段库「已添加」消失，可能重复拖入服务端已有的列）
      if (opts.keepOnError) return
      resetColumns([])
    } finally {
      if (requestId === loadRequest) loading.value = false
    }
  }

  /** 拖入的克隆项带 __ref 标记，用来在草稿里认出它 */
  function isDropped(c: unknown) {
    return !!(c as { __ref?: boolean } | null)?.__ref
  }

  /** 从字段库拖入 = 草稿里新增一列（临时负 id），点「保存」才落库 */
  async function onAdd(e: { data?: { dictCode?: string; dictName?: string; fieldType?: string } }) {
    // 等 v-model 把克隆项写回 columns 后再处理，避免与拖拽库的更新互相覆盖
    await nextTick()
    const index = columns.value.findIndex(isDropped)
    const raw = (index >= 0 ? columns.value[index] : e?.data) as
      { dictCode?: string; dictName?: string; fieldType?: string } | undefined
    const dropClone = () => {
      columns.value = columns.value.filter((c) => !isDropped(c))
    }
    const dictCode = raw?.dictCode
    if (!dictCode) {
      dropClone()
      return
    }
    if (!supportsPlacementField(props.location, dictCode)) {
      ElMessage.warning('该位置不支持该字段，无法添加')
      dropClone()
      return
    }
    // 重复列守卫：除刚拖入项外已有同码列则撤销
    if (columns.value.some((c) => c.dictCode === dictCode && !isDropped(c))) {
      ElMessage.warning('该字段已作为列存在')
      dropClone()
      return
    }
    const col = {
      ...props.location,
      id: --tempId,
      dictCode,
      dictName: raw?.dictName || '',
      fieldType: raw?.fieldType,
      nodeType: 'column',
      orderNum: 0,
      required: 0,
      status: 1,
      ...columnProps({}),
      createTime: '',
      updateTime: ''
    } as PlacementFieldItem
    if (index >= 0) columns.value.splice(index, 1, col)
    else columns.value.push(col)
    selectedId.value = col.id
  }

  /** 切换列显隐（只改草稿） */
  function toggleVisible(col: PlacementFieldItem, show: boolean) {
    col.visible = show ? 1 : 0
  }

  /** 删除列（只从草稿移除，「取消」可恢复） */
  function removeColumn(col: PlacementFieldItem) {
    columns.value = columns.value.filter((c) => c.id !== col.id)
    if (selectedId.value === col.id) selectedId.value = null
  }

  /** 修改列属性（表头/列宽/对齐/格式化，只改草稿） */
  function saveColumnProps(payload: {
    id: number
    columnLabel: string
    columnWidth: number | null
    columnAlign: string
    columnFormat: string
  }) {
    // 保存期间不接受属性改动（如迟到的列宽防抖）：否则会被保存结果覆盖，或写到已换 id 的列上
    if (saving.value) return
    const col = columns.value.find((c) => c.id === payload.id)
    if (!col) return
    col.columnLabel = payload.columnLabel
    col.columnWidth = payload.columnWidth
    col.columnAlign = payload.columnAlign as PlacementFieldItem['columnAlign']
    col.columnFormat = payload.columnFormat as PlacementFieldItem['columnFormat']
  }

  type ColumnLocation = typeof props.location

  /** 拉取服务端当前列配置（不动草稿）；保存时传入固定下来的位置，避免中途切换位置后拉错 */
  async function fetchServerColumns(loc: ColumnLocation = props.location) {
    const { menu, subPage, subModule } = loc
    // 设计态取全量列，保存比对时不能漏掉当前人员不可见的列
    const { data } = await getFieldsByPlacement({ menu, subPage, subModule, scene: 'design' })
    return (data?.list || [])
      .filter((c) => c.nodeType === 'column')
      .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
  }

  /**
   * 草稿里的临时列若已在服务端落库，换成真实 id，避免重试保存时重复新增。
   * knownIds：本次保存前就存在的列 id，不会被临时列认领（见 matchServerIds）
   */
  function adoptServerIds(server: readonly PlacementFieldItem[], knownIds: ReadonlySet<number>) {
    const mapping = matchServerIds(columns.value, server, knownIds)
    for (const col of columns.value) {
      const realId = mapping.get(col.id)
      if (realId === undefined) continue
      if (selectedId.value === col.id) selectedId.value = realId
      col.id = realId
    }
  }

  /**
   * 保存中途把快照换成服务端现状（快照过时刷新、保存失败后都会走这里）。
   * 他人同时新增的列并到草稿末尾：否则它们在新快照里有、草稿里没有，下次保存会被当成删除。
   */
  function refreshSnapshot(server: readonly PlacementFieldItem[], knownIds: ReadonlySet<number>) {
    // 顺序不能换：先认领本次新增成功的列，否则它们会被误判成他人新增的列
    adoptServerIds(server, knownIds)
    const foreign = findForeignColumns(original.value, server, columns.value)
    if (foreign.length) {
      columns.value.push(...cloneColumns(foreign))
      ElMessage.warning(`有 ${foreign.length} 列是他人刚添加的，已排在末尾，请确认`)
    }
    // 他人同时删掉的列从草稿剔除：否则成了比对看不见、排序却带着的「幽灵列」
    const gone = new Set(findGoneColumns(original.value, server, columns.value).map((c) => c.id))
    if (gone.size) {
      columns.value = columns.value.filter((c) => !gone.has(c.id))
      if (selectedId.value !== null && gone.has(selectedId.value)) selectedId.value = null
      ElMessage.warning(`有 ${gone.size} 列已被他人删除，已从列表移除`)
    }
    original.value = cloneColumns(server)
    snapshotStale.value = false
  }

  /** 保存：按草稿与快照的差异依次提交 删除 → 新增 → 改属性 → 排序 */
  async function saveDraft() {
    // 属性面板里还在防抖中的列宽先写进草稿，再判断是否有改动
    propertyPanelRef.value?.flush()
    // 加载中（如快照过时后「取消」正在重载）不允许保存：遮罩挡不住键盘回车
    if (saving.value || loading.value || !isDirty.value) return
    const requestId = loadRequest
    // 保存开始时固定位置：之后所有新增、拉取都用它，不再读可能已变化的 props.location
    const loc: ColumnLocation = { ...props.location }
    // 位置被切换 / 重新加载过：后续请求一律不再发，避免写到别的位置
    const stale = () => requestId !== loadRequest
    saving.value = true
    // 本次保存前就存在的列 id：临时列只认领本次新增出来的服务端列
    let knownIds = new Set(original.value.map((c) => c.id))
    try {
      // 上次保存失败后没拉到服务端现状：先刷新快照，避免重发已成功的删除 / 新增
      if (snapshotStale.value) {
        const server = await fetchServerColumns(loc)
        if (stale()) return
        refreshSnapshot(server, knownIds)
        knownIds = new Set(server.map((c) => c.id))
      }
      const diff = diffColumns(original.value, columns.value)
      // 先删后加：同一字段删掉又拖回来时不会撞上重复列校验
      for (const id of diff.removed) {
        await deleteFieldPlacement(id)
        if (stale()) return
      }
      for (const col of diff.added) {
        await addFieldPlacement({
          menu: loc.menu,
          subPage: loc.subPage,
          subModule: loc.subModule,
          dictCode: col.dictCode,
          nodeType: 'column',
          ...columnProps(col)
        })
        if (stale()) return
      }
      let server = await fetchServerColumns(loc)
      if (stale()) return
      adoptServerIds(server, knownIds)
      // 新增列已换成真实 id，再与服务端比对：剩下的就是属性改动和顺序
      const rest = diffColumns(server, columns.value)
      for (const u of rest.updated) {
        await updateFieldPlacement(u)
        if (stale()) return
      }
      // 他人同时新增的列（服务端有、草稿没有）排到末尾一起重新编号，避免 orderNum 重复
      const sort = buildSortPayload(columns.value, server)
      if (rest.orderChanged || diff.orderChanged || sort.extraIds.length) {
        await sortFieldPlacements(sort.items)
        if (stale()) return
      }
      server = await fetchServerColumns(loc)
      if (stale()) return
      resetColumns(server)
      // 最后一次拉取成功后才提示：拉取失败时由 refreshSnapshot 提示，避免重复
      if (sort.extraIds.length) {
        ElMessage.warning(`有 ${sort.extraIds.length} 列是他人刚添加的，已排在末尾，请确认`)
      }
      ElMessage.success('列配置已保存')
    } catch (error: any) {
      if (stale()) return
      ElMessage.error(error.message || '保存失败，请重试')
      // 部分提交可能已成功：快照换成服务端现状，草稿保留，再点保存只提交剩余差异
      try {
        const server = await fetchServerColumns(loc)
        if (!stale()) refreshSnapshot(server, knownIds)
      } catch {
        // 拉取也失败：快照可能已和服务端不一致。打上标记，
        // 「取消」时改为重新加载，再次「保存」时先刷新快照再比对
        if (!stale()) snapshotStale.value = true
      }
    } finally {
      saving.value = false
    }
  }

  /** 取消：草稿恢复到上次加载 / 保存的状态；快照已过时则重新拉取服务端现状 */
  function cancelDraft() {
    if (snapshotStale.value) {
      load({ keepOnError: true })
      return
    }
    columns.value = cloneColumns(original.value)
    if (!columns.value.some((c) => c.id === selectedId.value)) selectedId.value = null
  }

  /** 有未保存改动时弹窗确认是否放弃；返回 true 表示可以继续（无改动或用户确认放弃） */
  async function confirmDiscard() {
    // 保存进行中不允许放弃或离开：否则剩下的请求会基于已还原的草稿继续提交
    if (saving.value) {
      ElMessage.warning('正在保存，请稍候')
      return false
    }
    // 防抖中的列宽先写进草稿，否则只改了列宽就离开时会被判成「无改动」
    propertyPanelRef.value?.flush()
    if (!isDirty.value) return true
    try {
      await ElMessageBox.confirm('列表列有未保存的改动，确定放弃吗？', '提示', {
        type: 'warning',
        confirmButtonText: '放弃改动',
        cancelButtonText: '继续编辑'
      })
      cancelDraft()
      return true
    } catch {
      return false
    }
  }

  // 草稿每次变化都上抛，父组件据此标注字段库「已添加」
  watch(columns, (list) => emit('loaded', [...list]), { deep: true })

  // 侦听源必须是可按值比较的字符串：父组件每次渲染都会传入新的 location 对象，
  // 若 getter 返回新数组，引用必变 → 每次父渲染都重拉 → emit loaded 又触发父渲染，形成死循环卡死页面
  watch(
    () => `${props.location.menu}/${props.location.subPage}/${props.location.subModule}`,
    // 包一层：watch 回调会把新值（字符串）作为第一个参数传入，不能直接当 load 的 opts
    () => load(),
    { immediate: true }
  )

  // 有未保存改动时关闭 / 刷新浏览器页签给出原生提示
  function onBeforeUnload(e: BeforeUnloadEvent) {
    // 防抖中的列宽先写进草稿再判断，避免改回原值时误报
    propertyPanelRef.value?.flush()
    if (!isDirty.value) return
    e.preventDefault()
    e.returnValue = ''
  }
  onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))

  defineExpose({ reload: load, isDirty, confirmDiscard })
</script>

<style lang="scss" scoped src="./ListColumnDesigner.scss"></style>
