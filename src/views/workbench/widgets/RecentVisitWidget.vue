<!-- 最近访问挂件：复用工作台标签页数据，展示最近打开的页面并快速回跳 -->
<template>
  <div class="recent-visit annot-workbench-index-field-recent-visit-widget">
    <ElScrollbar v-if="recentTabs.length" class="visit-scroll">
      <ul class="visit-list">
        <li
          v-for="tab in recentTabs"
          :key="tab.path"
          class="visit-item"
          @click="goPath(tab.path)"
        >
          <ElIcon class="visit-icon"><Clock /></ElIcon>
          <span class="visit-title ellipsis">{{ tab.title }}</span>
        </li>
      </ul>
    </ElScrollbar>
    <ElEmpty v-else description="暂无最近访问" :image-size="60" />
  </div>
</template>

<script setup lang="ts">
  // 最近访问：从 worktab 已打开标签派生，最多展示 8 条
  import { computed } from 'vue'
  import { useRouter } from 'vue-router'
  import { Clock } from '@element-plus/icons-vue'
  import { useWorktabStore } from '@/store/modules/worktab'

  const router = useRouter()
  const worktabStore = useWorktabStore()

  // 取最近打开的标签（倒序，最多 8 条），过滤无标题/无路径项
  const recentTabs = computed(() =>
    [...worktabStore.opened]
      .reverse()
      .filter((tab) => tab.path && tab.title)
      .slice(0, 8)
      .map((tab) => ({ path: tab.path, title: tab.customTitle || tab.title }))
  )

  function goPath(path: string) {
    if (path) router.push(path)
  }
</script>

<style lang="scss" scoped>
  .recent-visit {
    height: 100%;
    min-height: 0;

    :deep(.el-empty) {
      display: flex;
      height: 100%;
      margin: 0;
      align-items: center;
    }

    .visit-scroll {
      height: 100%;
    }

    .visit-list {
      padding: 0;
      margin: 0;
      list-style: none;
    }

    .visit-item {
      display: flex;
      gap: 8px;
      align-items: center;
      padding: 8px 10px;
      cursor: pointer;
      border-radius: 6px;

      &:hover {
        background: var(--el-fill-color-light);
      }

      .visit-icon {
        flex-shrink: 0;
        font-size: 14px;
        color: var(--el-text-color-placeholder);
      }

      .visit-title {
        flex: 1;
        min-width: 0;
        font-size: 13px;
        color: var(--el-text-color-primary);
      }
    }

    .ellipsis {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
</style>
