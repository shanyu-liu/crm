<!-- 详情抽屉信息块：统一标题栏（粗标题 + 状态标签 + 右侧 link 操作按钮）+ 白底内容区，供各详情抽屉复用 -->
<template>
  <section class="detail-section">
    <div class="section-head">
      <span class="section-title">{{ title }}</span>
      <!-- 状态标签插槽：紧跟标题右侧 -->
      <slot name="tag" />
      <!-- 操作按钮插槽：靠右对齐，统一使用 link 型按钮 -->
      <div v-if="$slots.actions" class="section-actions">
        <slot name="actions" />
      </div>
    </div>
    <!-- 内容区：描述表 / 表格 / 时间轴等 -->
    <slot />
  </section>
</template>

<script setup lang="ts">
  defineOptions({ name: 'DetailSection' })

  defineProps<{
    /** 信息块标题 */
    title: string
  }>()
</script>

<style lang="scss" scoped>
  .detail-section {
    .section-head {
      display: flex;
      gap: 10px;
      align-items: center;
      margin-bottom: 12px;

      .section-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      // 操作按钮推到最右
      .section-actions {
        display: flex;
        gap: 4px;
        align-items: center;
        margin-left: auto;
      }
    }
  }
</style>
