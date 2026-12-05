<!-- 数据字典位置导航：菜单→子页面→子模块三级树，节点带字段计数，点选过滤右侧字段表 -->
<template>
  <div class="location-nav">
    <ElInput
      v-model="keyword"
      placeholder="搜索位置名称"
      :prefix-icon="Search"
      clearable
      size="small"
      class="nav-search"
    />

    <!-- 全部入口：清空位置筛选 -->
    <button
      type="button"
      class="nav-all"
      :class="{ active: !currentKey }"
      :aria-pressed="!currentKey"
      @click="handleSelectAll"
    >
      <span class="all-name">全部位置</span>
      <em>{{ totalCount }}</em>
    </button>

    <!-- 未配置位置：有定义但无编排记录的字段。它们不属于任何位置节点，故与「全部位置」同级独立列出 -->
    <!-- 选中期间即使计数归零也保留入口：否则用户把最后一个字段编排掉后，入口消失而筛选仍生效，无从取消 -->
    <button
      v-if="unplacedCount > 0 || currentKey === UNPLACED_KEY"
      type="button"
      class="nav-all nav-unplaced"
      :class="{ active: currentKey === UNPLACED_KEY }"
      :aria-pressed="currentKey === UNPLACED_KEY"
      @click="handleSelectUnplaced"
    >
      <span class="all-name">
        未配置位置
        <ElTooltip
          content="这些字段有字典定义，但从未被摆进任何页面的字段编排，因此在上方位置目录里看不到"
          placement="right"
        >
          <ElIcon class="nav-help"><QuestionFilled /></ElIcon>
        </ElTooltip>
      </span>
      <em>{{ unplacedCount }}</em>
    </button>

    <ElScrollbar class="nav-scroll">
      <ElTree
        ref="treeRef"
        :data="treeData"
        :props="treeProps"
        node-key="key"
        :filter-node-method="filterNode"
        :expand-on-click-node="false"
        :highlight-current="true"
        :current-node-key="currentKey"
        class="location-tree"
        @node-click="handleNodeClick"
      >
        <template #default="{ data }">
          <span class="tree-node">
            <span class="node-label" :title="data.label">{{ data.label }}</span>
            <!-- 列表列位置标记：该位置上字段类型不参与渲染，与表单位置区分 -->
            <ElTag v-if="data.nodeKind === 'list'" size="small" type="info" disable-transitions>
              列
            </ElTag>
            <em class="node-count">{{ data.count }}</em>
            <!--
              去编排页：仅三级节点可用（编排页需三级齐全）。
              用原生 button 而非纯图标：可 Tab 聚焦、可回车触发，读屏能念出 aria-label。
              只绑 click 不绑 keydown：原生 button 的 Enter/Space 本就派发 click，
              再加 keydown 处理器会让 Enter 触发两次（keydown 一次 + 原生 click 一次）。
              click.stop 拦冒泡，否则会连带触发 node-click 改掉筛选。
            -->
            <button
              v-if="data.level === 3"
              type="button"
              class="node-layout-entry"
              :aria-label="`到「${data.label}」的字段编排页`"
              title="到该位置的字段编排页"
              @click.stop="handleGoLayout(data)"
            >
              <ElIcon><Grid /></ElIcon>
            </button>
          </span>
        </template>
      </ElTree>
      <ElEmpty v-if="!treeData.length" :image-size="60" description="暂无位置数据" />
    </ElScrollbar>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch, onMounted } from 'vue'
  import { ElMessage, type TreeInstance } from 'element-plus'
  import type { TreeNodeData } from 'element-plus/es/components/tree/src/tree.type'
  // Grid 与概览条「页面字段编排」按钮同一图标，两处入口指向同一去处，图标须一致
  import { Search, QuestionFilled, Grid } from '@element-plus/icons-vue'
  import { getDictLocationTree, type DictLocationNode } from '@/api/dictionary'

  /** 选中的位置：三级编码，未选中层为空串 */
  export interface LocationSelection {
    menu: string
    subPage: string
    subModule: string
    /** 面包屑式显示名（如「客户管理 / 客户列表」），供父级展示已选位置 */
    label?: string
    /**
     * 「未配置位置」模式：这类字段有定义但没有任何编排记录，
     * 位置树是从编排数据反推的，故它们不在任何树节点下，只能作为独立入口。
     */
    onlyUnplaced?: boolean
  }

  const emit = defineEmits<{
    /** 位置选择变化，父级据此过滤字段表 */
    select: [value: LocationSelection]
    /**
     * 去该位置的字段编排页。仅三级节点触发——编排页需要菜单/子页面/子模块三级齐全，
     * 一二级节点不是合法编排目标，带不全参数跳过去等于裸跳。
     */
    'go-layout': [value: { menu: string; subPage: string; subModule: string }]
  }>()

  /**
   * 「未配置位置」的选中标记。真实节点 key 是「菜单/子页面/子模块」的路径拼接，
   * 菜单编码全为小写字母下划线，故双下划线包裹的串不会与之撞车；
   * 且它不在树里，keyExists 必然判否，loadTree 处已单独放行。
   */
  const UNPLACED_KEY = '__unplaced__'

  /**
   * 树节点：接口节点附加唯一 key（父路径拼接，避免同名子模块跨页面重复）。
   * 用 Omit 摘掉原 children 再重声明，否则交叉类型要求 children 同时满足两种元素类型。
   */
  type TreeNode = Omit<DictLocationNode, 'children'> & { key: string; children?: TreeNode[] }

  const treeRef = ref<TreeInstance>()
  const keyword = ref('')
  const rawTree = ref<DictLocationNode[]>([])
  const currentKey = ref('')
  /**
   * 未配置位置的字段数，与树同一接口取得，故与树上各节点计数同为全局口径，
   * 不随字段表的筛选条件浮动（列表摘要是筛选后口径，不能拿来驱动导航入口）。
   */
  const unplacedCount = ref(0)

  const treeProps = { label: 'label', children: 'children' } as const

  /** 顶部「全部位置」的计数：各菜单计数之和 */
  const totalCount = computed(() => rawTree.value.reduce((s, m) => s + m.count, 0))

  /** 给节点补 key：以 menu/subPage/subModule 路径为键，保证跨页面同名子模块不冲突 */
  const treeData = computed<TreeNode[]>(() =>
    rawTree.value.map((menu) => ({
      ...menu,
      key: menu.value,
      children: (menu.children || []).map((page) => ({
        ...page,
        key: `${menu.value}/${page.value}`,
        // 三级已是叶子，显式丢掉 children，否则残留的未补 key 子节点会破坏类型
        children: (page.children || []).map(({ children: _ignored, ...mod }) => ({
          ...mod,
          key: `${menu.value}/${page.value}/${mod.value}`
        }))
      }))
    }))
  )

  // 关键词变化时驱动 ElTree 内建过滤
  watch(keyword, (val) => treeRef.value?.filter(val))

  /** 过滤：命中自身即保留（ElTree 会自动保留命中节点的父链） */
  function filterNode(value: string, data: TreeNodeData) {
    if (!value) return true
    return String(data.label || '').includes(value)
  }

  /** 点选节点：按其层级拆出三级编码，父节点选中即汇总其子孙 */
  function handleNodeClick(data: TreeNode) {
    // 二次点击已选节点取消选择，避免必须借「全部位置」才能清空
    if (currentKey.value === data.key) {
      handleSelectAll()
      return
    }
    currentKey.value = data.key
    const [menu = '', subPage = '', subModule = ''] = data.key.split('/')
    emit('select', { menu, subPage, subModule, label: resolveLabelPath(menu, subPage, subModule) })
  }

  /**
   * 去该位置的编排页。不改变当前选中态——用户点的是「去编排」而非「筛选到这里」，
   * 顺手改掉筛选会让他回来时看到的列表变了。
   */
  function handleGoLayout(data: TreeNode) {
    const [menu = '', subPage = '', subModule = ''] = data.key.split('/')
    emit('go-layout', { menu, subPage, subModule })
  }

  function handleSelectAll() {
    currentKey.value = ''
    treeRef.value?.setCurrentKey(undefined)
    emit('select', { menu: '', subPage: '', subModule: '', label: '' })
  }

  /** 选中「未配置位置」：清掉树的位置筛选，改用 onlyUnplaced 标记 */
  function handleSelectUnplaced() {
    if (currentKey.value === UNPLACED_KEY) return handleSelectAll()
    currentKey.value = UNPLACED_KEY
    treeRef.value?.setCurrentKey(undefined)
    emit('select', {
      menu: '',
      subPage: '',
      subModule: '',
      label: '未配置位置',
      onlyUnplaced: true
    })
  }

  /** 按三级编码在树里逐层取显示名，拼成面包屑（缺层即止，不用编码兜底） */
  function resolveLabelPath(menu: string, subPage: string, subModule: string) {
    const menuNode = rawTree.value.find((m) => m.value === menu)
    if (!menuNode) return ''
    const pageNode = subPage ? menuNode.children?.find((p) => p.value === subPage) : undefined
    if (!pageNode) return menuNode.label
    const modNode = subModule ? pageNode.children?.find((s) => s.value === subModule) : undefined
    return modNode
      ? `${menuNode.label} / ${pageNode.label} / ${modNode.label}`
      : `${menuNode.label} / ${pageNode.label}`
  }

  /** 判断三级路径 key 在当前树里是否还存在（逐层下探，任一层缺失即不存在） */
  function keyExists(key: string) {
    const [menu = '', subPage = '', subModule = ''] = key.split('/')
    const menuNode = rawTree.value.find((m) => m.value === menu)
    if (!menuNode) return false
    if (!subPage) return true
    const pageNode = menuNode.children?.find((p) => p.value === subPage)
    if (!pageNode) return false
    if (!subModule) return true
    return !!pageNode.children?.some((s) => s.value === subModule)
  }

  /**
   * 加载位置树（服务端已剔除零计数节点）。
   * 刷新后若原选中节点已不存在（如删掉了该位置下最后一个字段），主动退回「全部位置」，
   * 否则父级的位置筛选会悬空指向一个树里已看不到的节点，表格空白且无从取消。
   * 「未配置位置」不是树节点，keyExists 必然判否，故要先排除，否则每次刷新都会把它踢回全部。
   */
  async function loadTree() {
    try {
      const { data } = await getDictLocationTree()
      rawTree.value = data?.tree || []
      unplacedCount.value = data?.unplacedCount || 0
      if (currentKey.value && currentKey.value !== UNPLACED_KEY && !keyExists(currentKey.value)) {
        handleSelectAll()
      }
    } catch (error: any) {
      rawTree.value = []
      unplacedCount.value = 0
      ElMessage.error(error.message || '获取位置目录失败')
    }
  }

  onMounted(loadTree)

  /** 清空选中但不触发 select（父级从概览条清位置时调用，避免与父级自身的刷新重复取数） */
  function clearSelection() {
    currentKey.value = ''
    treeRef.value?.setCurrentKey(undefined)
  }

  defineExpose({ refresh: loadTree, clearSelection })
</script>

<style lang="scss" scoped>
  // 外框与宽度由 DictNavPanel 持有，这里只负责填满容器
  .location-nav {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;

    .nav-help {
      font-size: 14px;
      color: var(--el-text-color-placeholder);
      cursor: help;
    }

    .nav-search {
      flex-shrink: 0;
    }

    // 全部入口与树节点保持同一视觉节奏，选中态复用树的高亮色
    .nav-all {
      display: flex;
      align-items: center;
      width: 100%;
      padding: 6px 8px;
      border: none;
      border-radius: 6px;
      background: transparent;
      font-size: 13px;
      // 原生 button 不继承 body 字体（reset.scss 的继承重置列表里没有 button），
      // 不显式 inherit 会回落到浏览器默认按钮字体，与下方树节点的 span 并排时字形明显不同宽
      font-family: inherit;
      // 12px 内边距 + 18px 行高 = 30px，与 .el-tree-node__content 的固定行高一致
      line-height: 18px;
      color: var(--el-text-color-primary);
      cursor: pointer;

      &:hover {
        background: var(--el-fill-color-light);
      }

      &.active {
        background: var(--el-color-primary-light-9);
        color: var(--el-color-primary);
        font-weight: 600;
      }

      .all-name {
        flex: 1;
        text-align: left;
      }

      em {
        font-style: normal;
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    // 未配置位置属于待治理数据，计数用警示色与「全部位置」区分
    .nav-unplaced {
      .all-name {
        display: flex;
        align-items: center;
        gap: 4px;
      }

      em {
        color: var(--el-color-warning);
      }
    }

    .nav-scroll {
      flex: 1;
      min-height: 0;
    }

    .location-tree {
      background: transparent;

      // 节点内容撑满可用宽度，让计数稳定贴右
      :deep(.el-tree-node__content) {
        height: 30px;
      }
    }

    .tree-node {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 1;
      min-width: 0;
      padding-right: 8px;
      font-size: 13px;

      .node-label {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .node-count {
        font-style: normal;
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }

      // 去编排入口：常态隐藏，hover 该节点才显出，避免每行都挂图标压掉标签宽度
      // 用 opacity 而非 display 切换：不触发重排，且合成器友好
      .node-layout-entry {
        // 原生 button 复位：只借它的语义与可聚焦性，不要默认外观
        padding: 0;
        border: none;
        background: none;
        display: inline-flex;
        align-items: center;

        opacity: 0;
        // 隐藏时禁用鼠标命中：opacity:0 的元素仍可点击，否则会点到看不见的图标。
        // 注意它拦不住键盘聚焦，故下方 :focus-visible 必须单独显出。
        pointer-events: none;
        font-size: 14px;
        color: var(--el-color-primary);
        cursor: pointer;
        transition: opacity 0.15s;

        &:hover {
          color: var(--el-color-primary-light-3);
        }

        // 键盘聚焦时显出并描边：否则焦点会停在一个看不见的按钮上
        &:focus-visible {
          opacity: 1;
          pointer-events: auto;
          outline: 2px solid var(--el-color-primary);
          outline-offset: 2px;
          border-radius: 2px;
        }
      }
    }

    // hover 整行时显出该行的编排入口；选中行常显——触屏与键盘用户没有 hover 态
    :deep(.el-tree-node__content:hover) .node-layout-entry,
    :deep(.el-tree-node.is-current > .el-tree-node__content) .node-layout-entry {
      opacity: 1;
      pointer-events: auto;
    }
  }
</style>
