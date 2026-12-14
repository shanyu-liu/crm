<!-- 只渲染时间轴，不含区块标题与操作栏——标题即 Tab 标签，操作栏由宿主统一渲染在 Tab 头 -->
<template>
  <div>
    <ElTimeline v-if="list.length">
      <ElTimelineItem
        v-for="(item, index) in list"
        :key="item.id"
        :timestamp="item.createTime"
        placement="top"
      >
        <div class="follow-item">
          <span class="follow-type">第 {{ list.length - index }} 轮</span>
          <span class="follow-type">{{ item.followType }}</span>
          <ElTag
            class="business-status-tag"
            :style="getBusinessStatusTagStyle(stageTagMap[item.stage]?.color)"
            size="small"
            disable-transitions
            >{{ stageTagMap[item.stage]?.label }}</ElTag
          >
        </div>
        <p class="follow-content">{{ item.content }}</p>
        <p v-if="item.nextPlan" class="follow-plan">下次计划：{{ item.nextPlan }}</p>
        <p v-if="item.nextFollowTime" class="follow-plan">下次跟进：{{ item.nextFollowTime }}</p>
        <p class="follow-operator">操作人：{{ item.operator }}</p>
      </ElTimelineItem>
    </ElTimeline>
    <ElEmpty v-else description="暂无跟进记录" :image-size="60" />
  </div>
</template>

<script setup lang="ts">
  import { stageTagMap, type FollowRecord } from '@/api/opportunity'
  import { getBusinessStatusTagStyle } from '@/utils/businessStatusTag'

  defineProps<{
    list: FollowRecord[]
  }>()
</script>

<style lang="scss" scoped>
  .follow-item {
    display: flex;
    align-items: center;
    gap: 8px;

    .follow-type {
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
  }

  .follow-content {
    margin: 6px 0;
    color: var(--el-text-color-regular);
    line-height: 1.6;
  }

  .follow-plan,
  .follow-operator {
    margin: 2px 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
</style>
