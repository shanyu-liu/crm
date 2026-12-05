<!-- 按字段维度导航，一行一个业务字段 -->
<template>
  <div class="field-nav">
    <ElInput
      v-model="keyword"
      placeholder="搜索字段名称或编码"
      :prefix-icon="Search"
      clearable
      size="small"
      class="nav-search"
    />

    <!-- 全部入口：清空字段筛选 -->
    <button
      type="button"
      class="nav-all"
      :class="{ active: !currentKey }"
      :aria-pressed="!currentKey"
      @click="handleSelectAll"
    >
      <span class="all-name">全部字段</span>
      <em>{{ nodes.length }}</em>
    </button>

    <ElScrollbar class="nav-scroll">
      <ul class="field-list">
        <li v-for="node in filtered" :key="keyOf(node)">
          <button
            type="button"
            class="field-item"
            :class="{ active: currentKey === keyOf(node) }"
            :aria-pressed="currentKey === keyOf(node)"
            @click="handleSelect(node)"
          >
            <span class="item-main">
              <span class="item-name" :title="node.dictName">{{ node.dictName }}</span>
              <span class="item-code" :title="codeLabel(node)">{{ codeLabel(node) }}</span>
            </span>
            <span class="item-meta">
              <em>{{ node.positionCount }} 处</em>
              <!-- 跨模块复用 -->
              <ElTooltip
                v-if="node.menuCount > 1"
                :content="`跨 ${node.menuCount} 个模块：${node.menuNames.join('、')}`"
                placement="right"
              >
                <ElTag size="small" type="warning" disable-transitions>
                  {{ node.menuCount }} 模块
                </ElTag>
              </ElTooltip>
            </span>
          </button>
        </li>
      </ul>
      <ElEmpty v-if="!filtered.length" :image-size="60" description="无匹配字段" />
    </ElScrollbar>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import { getDictFieldTree, type DictFieldTreeNode } from '@/api/dictionary'

  export interface FieldSelection {
    groupKey: string
    dictName: string
  }

  const emit = defineEmits<{
    /** 字段选择变化，父级据此精确过滤字段表；传 null 表示清空 */
    select: [value: FieldSelection | null]
  }>()

  const keyword = ref('')
  const nodes = ref<DictFieldTreeNode[]>([])
  const currentKey = ref('')

  const keyOf = (n: DictFieldTreeNode) => n.groupKey

  function codeLabel(node: DictFieldTreeNode) {
    return `${node.dictCode} · ${node.scope}`
  }

  /** 关键词同时匹配名称与编码，两者都是用户查字段的入口 */
  const filtered = computed(() => {
    const kw = keyword.value.trim().toLowerCase()
    if (!kw) return nodes.value
    const terms = (n: DictFieldTreeNode) => [...n.names, ...n.codes].map((s) => s.toLowerCase())
    const exact = nodes.value.filter((n) => terms(n).includes(kw))
    return exact.length ? exact : nodes.value.filter((n) => terms(n).some((s) => s.includes(kw)))
  })

  function handleSelect(node: DictFieldTreeNode) {
    const key = keyOf(node)
    // 再次点击已选项即取消，与位置树的交互口径一致
    if (currentKey.value === key) return handleSelectAll()
    currentKey.value = key
    emit('select', { groupKey: node.groupKey, dictName: node.dictName })
  }

  function handleSelectAll() {
    currentKey.value = ''
    emit('select', null)
  }

  /**
   * 加载字段目录。
   * 刷新后若原选中字段已不存在（如删掉了它最后一处位置，该字段整行消失），主动退回「全部字段」，
   * 否则父级的精确筛选会悬空指向一个列表里已看不到的字段，表格空白且没有节点高亮，无从取消。
   * 与位置树同一口径。
   */
  async function loadTree() {
    try {
      const { data } = await getDictFieldTree()
      nodes.value = data || []
      if (currentKey.value && !nodes.value.some((n) => keyOf(n) === currentKey.value)) {
        handleSelectAll()
      }
    } catch (error: any) {
      nodes.value = []
      ElMessage.error(error.message || '获取字段目录失败')
    }
  }

  onMounted(loadTree)

  /** 清空选中但不触发 select（切换浏览模式时由容器调用，筛选重置由容器统一负责） */
  function clearSelection() {
    currentKey.value = ''
  }

  // 暴露口径与位置树保持一致（refresh + clearSelection），容器可无差别调用两棵树
  defineExpose({ refresh: loadTree, clearSelection })
</script>

<style lang="scss" scoped>
  // 尺寸口径与位置树一致（13px 名称 / 12px 次要信息 / 6px 8px 内边距 / 10px 间距）：
  // 两种模式共用同一个导航容器，各写一套尺寸会让切换模式时整列文字忽大忽小
  .field-nav {
    display: flex;
    flex-direction: column;
    min-height: 0;
    flex: 1;
    gap: 10px;
  }

  .nav-search {
    flex-shrink: 0;
  }

  .nav-all,
  .field-item {
    display: flex;
    align-items: center;
    width: 100%;
    padding: 6px 8px;
    border: none;
    border-radius: 6px;
    background: transparent;
    font-size: 13px;
    // 原生 button 不继承 body 字体（reset.scss 的继承重置列表里没有 button），
    // 不显式 inherit 会回落到浏览器默认按钮字体，与树节点的 span 并排时拉丁字母/数字字形明显不同宽
    font-family: inherit;
    color: var(--el-text-color-primary);
    cursor: pointer;
    text-align: left;

    &:hover {
      background: var(--el-fill-color-light);
    }

    &.active {
      background: var(--el-color-primary-light-9);
      color: var(--el-color-primary);
      font-weight: 600;
    }
  }

  // 单行入口：12px 内边距 + 18px 行高 = 30px，与位置树 .el-tree-node__content 的固定行高对齐。
  // 行高不写进上方共享块——.field-item 是双行结构，套同一个 18px 会把编码行也撑开
  .nav-all {
    justify-content: space-between;
    line-height: 18px;

    em {
      font-style: normal;
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }

  .nav-scroll {
    flex: 1;
    min-height: 0;
  }

  .field-list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .field-item {
    justify-content: space-between;
    gap: 8px;

    .item-main {
      display: flex;
      flex-direction: column;
      min-width: 0;
      gap: 1px;
    }

    /* 名称与编码双行：编码是排查一致性的实际依据，不能只显示名称 */
    /* 两行都写死行高：button 默认的 line-height: normal 随字体与浏览器浮动，行高不定则整项高度不定 */
    .item-name {
      line-height: 18px; // 与位置树节点标签同行高
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .item-code {
      font-size: 12px;
      line-height: 16px;
      color: var(--el-text-color-placeholder);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .item-meta {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;

      em {
        font-style: normal;
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }
  }
</style>
