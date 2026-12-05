<!-- 详情抽屉信息块：统一标题栏（粗标题 + 状态标签 + 右侧 link 操作按钮）+ 白底内容区，供各详情抽屉复用 -->
<template>
  <section class="detail-section">
    <div class="section-head">
      <!-- 用 h3 而非 span：抽屉内的分区标题需要构成可被读屏软件识别的标题层级，
           区块内的子级标题（如合同详情「基本信息」下的「交付信息」）用 h4 接续。
           样式与编辑态的 .form-section-title 同基线，两态标题长得一样 -->
      <h3 class="section-title">{{ title }}</h3>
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
      gap: var(--detail-heading-gap, 10px);
      align-items: center;
      margin-bottom: var(--detail-heading-spacing, 12px);

      .section-title {
        // margin 归零：标题栏的外间距由 .section-head 承担，
        // h3 自带的浏览器默认上下 margin 会把 13 处详情抽屉的间距全顶开
        margin: 0;
        font-size: var(--detail-heading-size, 15px);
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
