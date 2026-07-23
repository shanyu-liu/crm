<!-- 系统公告挂件：只读公告列表，展示标题、摘要与发布时间 -->
<template>
  <div class="announcement-widget annot-workbench-index-field-announcement-widget">
    <ElScrollbar v-if="list.length" class="ann-scroll">
      <ul class="ann-list">
        <li v-for="item in list" :key="item.id" class="ann-item">
          <h4 class="ann-title ellipsis">{{ item.title }}</h4>
          <p class="ann-summary">{{ item.summary }}</p>
          <span class="ann-time">{{ item.publishTime }}</span>
        </li>
      </ul>
    </ElScrollbar>
    <ElEmpty v-else description="暂无公告" :image-size="60" />
  </div>
</template>

<script setup lang="ts">
  // 公告挂件：自包含加载公告列表，加载失败以空态兜底
  import { onMounted, ref } from 'vue'
  import { getAnnouncementList } from '@/api/announcement'
  import type { Announcement } from '@/types/workbench-widget'

  const list = ref<Announcement[]>([])

  async function loadList() {
    try {
      const { data } = await getAnnouncementList()
      list.value = data || []
    } catch {
      list.value = []
    }
  }

  onMounted(loadList)
</script>

<style lang="scss" scoped>
  .announcement-widget {
    height: 100%;
    min-height: 0;

    :deep(.el-empty) {
      display: flex;
      height: 100%;
      margin: 0;
      align-items: center;
    }

    .ann-scroll {
      height: 100%;
    }

    .ann-list {
      padding: 0;
      margin: 0;
      list-style: none;
    }

    .ann-item {
      padding: 10px 0;

      & + .ann-item {
        border-top: 1px solid var(--el-border-color-lighter);
      }

      .ann-title {
        margin: 0 0 4px;
        font-size: 13px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .ann-summary {
        margin: 0 0 6px;
        font-size: 12px;
        line-height: 1.5;
        color: var(--el-text-color-regular);
        // 摘要最多两行
        display: -webkit-box;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }

      .ann-time {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    .ellipsis {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
</style>
