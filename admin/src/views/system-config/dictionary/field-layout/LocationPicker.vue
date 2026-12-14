<!-- 页面位置选择器：Popover + ElTree，父节点点整行展开（不置灰），仅叶子（具体页面位置）可选，可搜索；
     切换 / 清空前先调 beforeChange 确认，通过后上抛 change（从编排页 index.vue 拆出，控制单文件行数） -->
<template>
  <ElPopover
    v-model:visible="pickerVisible"
    placement="bottom-end"
    :width="320"
    trigger="click"
    popper-class="location-popover"
  >
    <template #reference>
      <div class="location-trigger" :class="{ 'is-active': pickerVisible }">
        <span :class="['trigger-text', { 'is-placeholder': !label }]">
          {{ label || '请选择页面位置' }}
        </span>
        <ElIcon v-if="label" class="trigger-clear" @click.stop="clearLocation">
          <CircleClose />
        </ElIcon>
        <ElIcon class="trigger-arrow" :class="{ 'is-reverse': pickerVisible }">
          <ArrowDown />
        </ElIcon>
      </div>
    </template>
    <ElInput
      v-model="locationFilter"
      placeholder="搜索页面位置"
      :prefix-icon="Search"
      clearable
      size="small"
      class="location-search"
    />
    <ElTree
      ref="locationTreeRef"
      :data="locationTree"
      :props="{ label: 'label', children: 'children' }"
      node-key="key"
      :filter-node-method="filterLocationNode"
      :expand-on-click-node="true"
      :highlight-current="true"
      :current-node-key="currentKey"
      class="location-tree"
      @node-click="handleNodeClick"
    />
  </ElPopover>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElTree, type TreeNodeData } from 'element-plus'
  import { ArrowDown, CircleClose, Search } from '@element-plus/icons-vue'
  import type { PlacementNode } from '@/api/dictionary'

  /** 位置树节点：在目录基础上派生唯一 key（全路径），保证跨分支唯一 */
  interface LocationTreeNode {
    key: string
    label: string
    isLeaf: boolean
    children?: LocationTreeNode[]
  }

  const props = defineProps<{
    /** 位置目录（菜单→子页面→子模块） */
    catalog: PlacementNode[]
    /** 当前选中叶子 key（全路径 menu/subPage/subModule），未选为空串 */
    currentKey: string
    /** 触发器显示的已选位置全名，未选为空串 */
    label: string
    /** 切换 / 清空前的确认，返回 false 时保持当前位置 */
    beforeChange: () => Promise<boolean>
  }>()

  const emit = defineEmits<{
    /** 位置已确认切换：新叶子 key，清空时为空串 */
    (e: 'change', key: string): void
  }>()

  // 浮层显隐、搜索关键词、树实例
  const pickerVisible = ref(false)
  const locationFilter = ref('')
  const locationTreeRef = ref<InstanceType<typeof ElTree>>()

  /** 递归把位置目录转成树数据：key 用全路径保证唯一，isLeaf 标记具体页面位置 */
  function toTreeNodes(nodes: PlacementNode[], prefix: string[]): LocationTreeNode[] {
    return nodes.map((n) => {
      const trail = [...prefix, n.value]
      const children = n.children?.length ? toTreeNodes(n.children, trail) : undefined
      return { key: trail.join('/'), label: n.label, isLeaf: !children, children }
    })
  }

  const locationTree = computed<LocationTreeNode[]>(() => toTreeNodes(props.catalog, []))

  /** 树搜索过滤：按节点 label 命中 */
  function filterLocationNode(value: string, data: TreeNodeData) {
    if (!value) return true
    return String(data.label || '').includes(value)
  }

  /** 点击树节点：父节点仅展开（ElTree 自动处理），叶子才选中并关闭浮层 */
  async function handleNodeClick(data: LocationTreeNode) {
    if (!data.isLeaf || data.key === props.currentKey) {
      if (data.isLeaf) pickerVisible.value = false
      return
    }
    pickerVisible.value = false
    if (!(await props.beforeChange())) {
      // 用户选择继续编辑：树的高亮退回当前位置
      locationTreeRef.value?.setCurrentKey(props.currentKey || undefined)
      return
    }
    emit('change', data.key)
  }

  /** 清空已选位置 */
  async function clearLocation() {
    if (!(await props.beforeChange())) return
    emit('change', '')
  }

  // 搜索关键词变化时驱动树过滤
  watch(locationFilter, (val) => {
    locationTreeRef.value?.filter(val)
  })
</script>

<style scoped lang="scss">
  // 位置选择触发器：仿 ElSelect 输入框观感，点击弹出树浮层
  .location-trigger {
    display: flex;
    gap: 6px;
    align-items: center;
    width: 320px;
    height: 32px;
    padding: 0 12px;
    cursor: pointer;
    background-color: var(--el-fill-color-blank);
    border: 1px solid var(--el-border-color);
    border-radius: var(--el-border-radius-base);
    transition: border-color 0.2s;

    &:hover,
    &.is-active {
      border-color: var(--el-color-primary);
    }

    .trigger-text {
      flex: 1;
      overflow: hidden;
      font-size: 14px;
      color: var(--el-text-color-regular);
      text-overflow: ellipsis;
      white-space: nowrap;

      &.is-placeholder {
        color: var(--el-text-color-placeholder);
      }
    }

    .trigger-clear:hover {
      color: var(--el-color-danger);
    }

    .trigger-arrow {
      color: var(--el-text-color-secondary);
      transition: transform 0.2s;

      &.is-reverse {
        transform: rotate(180deg);
      }
    }
  }
</style>

<!-- 位置选择浮层：Popover 内容 teleport 到 body，需非 scoped 样式 -->
<style lang="scss">
  .location-popover {
    .location-search {
      margin-bottom: 8px;
    }

    // 树区限高滚动，层级再多也不撑爆浮层
    .location-tree {
      max-height: 320px;
      overflow-y: auto;
    }
  }
</style>
