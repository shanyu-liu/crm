<!-- 工作台左侧业务域导航：按业务域归组带计数与色点，附该域概览统计 -->
<template>
  <nav class="domain-nav" aria-label="业务域导航">
    <p class="nav-title">业务域</p>
    <!-- 全部待办入口 -->
    <button
      type="button"
      class="domain-all"
      :class="{ active: selection.domain === 'all' && !selection.type }"
      :aria-pressed="selection.domain === 'all' && !selection.type"
      @click="selectAll"
    >
      <span class="dot" :style="{ background: 'var(--el-text-color-secondary)' }" />
      <span class="nav-name">全部</span>
      <em>{{ total }}</em>
    </button>

    <ElScrollbar class="domain-scroll">
      <ul class="domain-groups">
        <li v-for="node in nodes" :key="node.key" class="domain-group">
          <!-- 业务域标题：点击展开/折叠，同时选中该域 -->
          <div class="group-head">
            <button
              type="button"
              class="group-toggle"
              :aria-expanded="isExpanded(node.key)"
              :aria-label="'展开或折叠' + node.label"
              @click="toggleExpand(node.key)"
            >
              <ElIcon :class="{ rotated: isExpanded(node.key) }"><ArrowRight /></ElIcon>
            </button>
            <button
              type="button"
              class="group-label"
              :class="{ active: selection.domain === node.key && !selection.type }"
              :aria-pressed="selection.domain === node.key && !selection.type"
              @click="selectDomain(node.key)"
            >
              <span class="dot" :style="{ background: node.color }" />
              <span class="nav-name">{{ node.label }}</span>
              <em>{{ node.count }}</em>
            </button>
          </div>

          <!-- 该业务域下的具体类型 -->
          <ul v-show="isExpanded(node.key)" class="type-list">
            <li v-for="child in node.children" :key="child.type">
              <button
                type="button"
                class="type-item"
                :class="{ active: selection.type === child.type }"
                :aria-pressed="selection.type === child.type"
                @click="selectType(node.key, child.type)"
              >
                <span>{{ child.type }}</span>
                <em>{{ child.count }}</em>
              </button>
            </li>
          </ul>
        </li>
      </ul>
    </ElScrollbar>

    <!-- 当前选中范围的概览统计 -->
    <dl class="nav-stat">
      <div class="ns-row"><dt>待处理</dt><dd>{{ overview.pending }}</dd></div>
      <div class="ns-row"><dt>今日到期</dt><dd class="warning">{{ overview.today }}</dd></div>
      <div class="ns-row"><dt>已逾期</dt><dd class="danger">{{ overview.overdue }}</dd></div>
    </dl>
  </nav>
</template>

<script setup lang="ts">
  // 业务域分组导航：受控组件，选中状态由父级维护，展开状态组件内部维护
  import { ref } from 'vue'
  import { ArrowRight } from '@element-plus/icons-vue'
  import type { DomainKey, DomainNavNode, DomainSelection, DomainOverview } from '../workbench'

  const props = defineProps<{
    /** 业务域导航节点 */
    nodes: DomainNavNode[]
    /** 全部待办总数 */
    total: number
    /** 当前选中项 */
    selection: DomainSelection
    /** 当前选中范围的概览统计 */
    overview: DomainOverview
  }>()

  const emit = defineEmits<{
    select: [selection: DomainSelection]
  }>()

  // 手动折叠的业务域集合；默认全部展开，只记录被用户折叠的域，规避 nodes 异步加载后展开态丢失
  const collapsed = ref<Set<DomainKey>>(new Set())

  function isExpanded(key: DomainKey) {
    return !collapsed.value.has(key)
  }

  function toggleExpand(key: DomainKey) {
    const next = new Set(collapsed.value)
    if (next.has(key)) {
      next.delete(key)
    } else {
      next.add(key)
    }
    collapsed.value = next
  }

  function selectAll() {
    emit('select', { domain: 'all', type: null })
  }

  function selectDomain(key: DomainKey) {
    // 选中业务域时确保其展开，方便查看下属类型
    if (collapsed.value.has(key)) toggleExpand(key)
    emit('select', { domain: key, type: null })
  }

  function selectType(key: DomainKey, type: string) {
    emit('select', { domain: key, type })
  }
</script>

<style lang="scss" scoped>
  .domain-nav {
    display: flex;
    flex-direction: column;
    gap: 4px;
    height: 100%;
    min-height: 0;

    // 分区小标题
    .nav-title {
      padding: 4px 12px 2px;
      margin: 0;
      font-size: 12px;
      color: var(--el-text-color-placeholder);
    }

    // 业务域色点
    .dot {
      flex-shrink: 0;
      width: 8px;
      height: 8px;
      border-radius: 50%;
    }

    .nav-name {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    // 概览统计页脚
    .nav-stat {
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex-shrink: 0;
      padding: 12px;
      margin: 4px 0 0;
      border-top: 1px solid var(--el-border-color-lighter);

      .ns-row {
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        color: var(--el-text-color-secondary);

        dt {
          margin: 0;
        }

        dd {
          margin: 0;
          font-size: 14px;
          font-weight: 600;
          color: var(--el-text-color-primary);

          &.warning {
            color: var(--el-color-warning);
          }

          &.danger {
            color: var(--el-color-danger);
          }
        }
      }
    }

    // 统一的可点击行样式
    .domain-all,
    .group-label,
    .type-item {
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 9px 12px;
      font-size: 13px;
      color: var(--el-text-color-regular);
      text-align: left;
      cursor: pointer;
      background: transparent;
      border: 0;
      border-radius: 8px;

      span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      em {
        flex-shrink: 0;
        font-size: 12px;
        font-style: normal;
        color: var(--el-text-color-secondary);
      }

      &:hover {
        background: var(--el-fill-color-light);
      }

      &.active {
        font-weight: 600;
        color: var(--el-color-primary);
        background: var(--el-color-primary-light-9);

        em {
          color: var(--el-color-primary);
        }
      }
    }

    .domain-all {
      flex-shrink: 0;
      font-weight: 600;
    }

    .domain-scroll {
      flex: 1;
      min-height: 0;
    }

    .domain-groups,
    .type-list {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 0;
      margin: 0;
      list-style: none;
    }

    .domain-group + .domain-group {
      margin-top: 4px;
    }

    .group-head {
      display: flex;
      align-items: center;
    }

    .group-toggle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 32px;
      color: var(--el-text-color-placeholder);
      cursor: pointer;
      background: transparent;
      border: 0;

      .el-icon {
        font-size: 12px;
        // 仅动画 transform，符合前端规范
        transition: transform 0.2s;
      }

      .el-icon.rotated {
        transform: rotate(90deg);
      }
    }

    .group-label {
      flex: 1;
      min-width: 0;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }

    // 类型子项相对业务域缩进
    .type-list {
      padding-left: 24px;
      margin-top: 2px;
    }

    .type-item {
      padding: 7px 12px;
      font-size: 12px;
    }
  }
</style>
