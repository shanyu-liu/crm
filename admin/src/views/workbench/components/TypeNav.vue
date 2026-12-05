<!-- 工作台左侧类型导航：「全部」+ 各类型计数，审批与待办页签共用 -->
<template>
  <nav class="type-nav" :aria-label="title">
    <p class="nav-title">{{ title }}</p>
    <button
      type="button"
      class="nav-item"
      :class="{ active: modelValue === null }"
      :aria-pressed="modelValue === null"
      @click="emit('update:modelValue', null)"
    >
      <span class="nav-name">全部</span>
      <em>{{ total }}</em>
    </button>
    <template v-for="item in items" :key="item.key">
      <button
        type="button"
        class="nav-item group"
        :class="{ active: modelValue === item.key, empty: !item.count }"
        :aria-pressed="modelValue === item.key"
        @click="emit('update:modelValue', item.key)"
      >
        <span class="nav-name">{{ item.label }}</span>
        <em>{{ item.count }}</em>
      </button>
      <!-- 二级类型：缩进展示在分组下 -->
      <button
        v-for="child in item.children"
        :key="child.key"
        type="button"
        class="nav-item child"
        :class="{ active: modelValue === child.key, empty: !child.count }"
        :aria-pressed="modelValue === child.key"
        @click="emit('update:modelValue', child.key)"
      >
        <span class="nav-name">{{ child.label }}</span>
        <em>{{ child.count }}</em>
      </button>
    </template>
  </nav>
</template>

<script setup lang="ts">
  // 类型导航：受控组件，选中值 null 表示「全部」；项带 children 时渲染为一级分组
  export interface TypeNavItem {
    key: string
    label: string
    count: number
    children?: TypeNavItem[]
  }

  defineProps<{
    /** 导航标题（无障碍标签） */
    title: string
    /** 类型项（顺序即展示顺序） */
    items: TypeNavItem[]
    /** 全部计数 */
    total: number
    /** 当前选中类型 key，null 为全部 */
    modelValue: string | null
  }>()

  const emit = defineEmits<{
    'update:modelValue': [value: string | null]
  }>()
</script>

<style lang="scss" scoped>
  .type-nav {
    display: flex;
    flex-direction: column;
    gap: 2px;

    .nav-title {
      padding: 0 12px 10px;
      margin: 0;
      font-size: 12px;
      font-weight: 600;
      color: var(--el-text-color-secondary);
    }

    .nav-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 9px 12px;
      font-size: 14px;
      color: var(--el-text-color-regular);
      text-align: left;
      cursor: pointer;
      background: transparent;
      border: 0;
      border-radius: 6px;

      &:hover {
        background: var(--el-fill-color);
      }

      // 选中项白底+主色，在浅底导航上更醒目
      &.active {
        font-weight: 600;
        color: var(--el-color-primary);
        background: var(--el-bg-color);
        box-shadow: 0 1px 2px rgb(0 0 0 / 6%);
      }

      // 一级项（大类，以及未入组的单独类型）统一样式：加粗，上方分隔线与上一组拉开
      &.group {
        padding-top: 10px;
        margin-top: 8px;
        font-weight: 600;
        color: var(--el-text-color-primary);
        border-top: 1px solid var(--el-border-color-lighter);
        border-radius: 0 0 6px 6px;
      }

      // 二级类型：缩进、字号略小
      &.child {
        padding: 7px 12px 7px 24px;
        font-size: 13px;
      }

      // 计数为 0 的类型弱化，仍可点击查看空态
      &.empty:not(.active) {
        color: var(--el-text-color-placeholder);
      }

      // 计数右对齐、等宽数字，纵向成列便于比对
      em {
        min-width: 24px;
        font-size: 12px;
        font-style: normal;
        font-variant-numeric: tabular-nums;
        color: var(--el-text-color-secondary);
        text-align: right;
      }

      &.active em {
        color: inherit;
      }
    }
  }
</style>
