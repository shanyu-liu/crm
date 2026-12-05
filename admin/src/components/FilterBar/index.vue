<!-- 通用筛选栏：统一列表页筛选区布局，筛选项过多时自动裁剪为一行并提供展开/收起 -->
<template>
  <ElForm :model="model" :label-width="labelWidth" class="filter-bar">
    <!-- 筛选项区：等宽栅格自动对齐，收起态裁剪到首行、其余隐藏 -->
    <div ref="fieldsRef" class="filter-bar__fields" :style="fieldsStyle">
      <slot />
    </div>
    <!-- 操作区：独立成行、右对齐，含搜索/重置与溢出时的展开收起切换 -->
    <div class="filter-bar__actions">
      <slot name="actions-extra" />
      <ElButton type="primary" :icon="Search" @click="emit('search')">搜索</ElButton>
      <ElButton :icon="RefreshLeft" @click="emit('reset')">重置</ElButton>
      <!-- 仅当筛选项超过一行时显示展开/收起，避免筛选项少时出现无意义按钮 -->
      <ElButton v-if="overflow" link type="primary" class="filter-bar__toggle" @click="toggle">
        {{ collapsed ? '展开' : '收起' }}
        <ElIcon class="toggle-icon" :class="{ 'is-expanded': !collapsed }">
          <ArrowDown />
        </ElIcon>
      </ElButton>
    </div>
  </ElForm>
</template>

<script setup lang="ts">
  import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
  import { Search, RefreshLeft, ArrowDown } from '@element-plus/icons-vue'

  defineOptions({ name: 'FilterBar' })

  const props = withDefaults(
    defineProps<{
      /** 筛选表单模型，透传给内部 ElForm 的 :model */
      model: Record<string, any>
      /** 表单标签宽度，栅格对齐需统一，默认 84px（容纳 4~5 个中文字） */
      labelWidth?: string | number
      /** 初始是否收起（默认收起，仅一行） */
      defaultCollapsed?: boolean
    }>(),
    {
      labelWidth: '84px',
      defaultCollapsed: true
    }
  )

  const emit = defineEmits<{
    search: []
    reset: []
  }>()

  // 标签最小宽度：数字按 px 处理，供样式 v-bind 使用
  const labelMinWidth = computed(() =>
    typeof props.labelWidth === 'number' ? `${props.labelWidth}px` : props.labelWidth
  )

  // 收起态：仅展示首行筛选项；overflow 标记筛选项是否真的超过一行（决定是否显示切换按钮）
  const collapsed = ref(props.defaultCollapsed)
  const overflow = ref(false)
  const fieldsRef = ref<HTMLElement>()
  // 首行高度（按首个筛选项高度测量），用于收起态裁剪
  const rowHeight = ref(32)

  // 收起且确有溢出时才限制高度裁剪首行，其余情况完全展开
  const fieldsStyle = computed(() => {
    if (collapsed.value && overflow.value) {
      return { maxHeight: `${rowHeight.value}px`, overflow: 'hidden' }
    }
    return {}
  })

  /** 测量筛选项区高度，判断是否超过一行 */
  function measure() {
    const el = fieldsRef.value
    if (!el) return
    const first = el.firstElementChild as HTMLElement | null
    if (first) rowHeight.value = first.offsetHeight
    // scrollHeight 忽略 maxHeight 限制，返回完整内容高度；超出一行阈值即判定溢出
    overflow.value = el.scrollHeight - rowHeight.value > 4
  }

  /** 切换展开/收起 */
  function toggle() {
    collapsed.value = !collapsed.value
  }

  // 监听筛选项区尺寸变化（窗口缩放导致换行数变化时重新判断溢出）
  let observer: ResizeObserver | null = null

  onMounted(async () => {
    await nextTick()
    measure()
    if (typeof ResizeObserver !== 'undefined' && fieldsRef.value) {
      observer = new ResizeObserver(() => measure())
      observer.observe(fieldsRef.value)
    }
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = null
  })
</script>

<style lang="scss" scoped>
  .filter-bar {
    // 横向：左侧筛选项栅格占满剩余宽度，右侧操作区固定同一行（筛选项少时不额外占一行）
    display: flex;
    gap: 16px;
    align-items: flex-start;

    // 筛选项区：等宽栅格自动填充，各项对齐、控件撑满每格
    .filter-bar__fields {
      display: grid;
      flex: 1;
      // 按半格（最小 120px）切分：普通筛选项占 2 个半格（120×2 + 间距 20 = 260px），
      // 区间类占 3 个半格（约 400px）——整两格太宽、一格放不下两段占位符，1.5 倍正好。
      // 刻意用 auto-fill 而非 auto-fit：筛选项较少时各控件维持约 260px 左对齐，
      // 比 auto-fit 把少量控件拉伸至半屏宽更符合筛选栏观感（宁可行尾留白）。
      grid-template-columns: repeat(auto-fill, minmax(min(120px, 100%), 1fr));
      gap: 16px 20px;
      min-width: 0;
      // 收起态靠 max-height 裁剪首行；不加 transition——按前端规范禁止动画 height 类
      // 会触发重排的属性，故收起/展开采用瞬时切换（仅箭头图标做 transform 动画）
      overflow: hidden;

      :deep(.el-form-item) {
        grid-column: span 2;
        // 占满栅格单元，标签不换行、内容撑满剩余宽度
        margin-right: 0;
        margin-bottom: 0;
      }

      // 区间类筛选项占 3 个半格：日期范围自动识别；自拼的区间（如金额上下限）
      // 在 ElFormItem 上加 class="filter-range" 声明
      :deep(.el-form-item:has(.el-range-editor)),
      :deep(.el-form-item.filter-range) {
        grid-column: span 3;
      }

      // 标签单行不折行：label-width 只作最小宽度，超长标签（如「投标截止时间」6 字）按内容自然撑宽。
      // 全局 el-ui.scss 允许标签折行是为普通表单服务，筛选栏折行会挤压右侧控件，故此处覆盖；
      // Element 以内联 style 写入 width，需 !important 才能覆盖
      :deep(.el-form-item__label) {
        width: auto !important;
        min-width: v-bind('labelMinWidth');
        white-space: nowrap;
      }

      // 所有筛选控件统一撑满栅格单元宽度，彻底消除输入框宽/下拉窄的参差
      :deep(.el-form-item__content) {
        > .el-select,
        > .el-input,
        > .el-cascader,
        > .el-tree-select,
        > .el-date-editor,
        > .el-input-number,
        > .filter-input,
        > .filter-select {
          width: 100%;
        }

        // 日期范围选择器默认最小宽度较大，强制撑满栅格
        > .el-date-editor.el-range-editor {
          width: 100%;
        }
      }
    }

    // 操作区：固定在右侧、与筛选项同排（顶对齐首行），始终可见
    .filter-bar__actions {
      display: flex;
      flex-shrink: 0;
      gap: 12px;
      align-items: center;
      // 与筛选控件基线对齐（表单项自带上下内边距，操作区补一点顶距贴合首行控件）
      padding-top: 1px;

      // flex 容器下清除 Element 相邻按钮默认 margin，间距统一由 gap 控制
      :deep(.el-button + .el-button) {
        margin-left: 0;
      }
    }

    // 展开/收起箭头：展开态旋转 180°，仅动画 transform（合成器友好）
    .toggle-icon {
      margin-left: 2px;
      transition: transform 0.2s ease;

      &.is-expanded {
        transform: rotate(180deg);
      }
    }
  }

  // 窄屏（iPad Pro 及以下）：筛选项栅格退化为单列，操作区移到下方右对齐
  @media only screen and (width <= 1180px) {
    .filter-bar {
      flex-direction: column;
      align-items: stretch;

      .filter-bar__fields {
        grid-template-columns: 1fr;

        // 单列时取消跨半格，否则会撑出隐式列
        :deep(.el-form-item),
        :deep(.el-form-item:has(.el-range-editor)),
        :deep(.el-form-item.filter-range) {
          grid-column: auto;
        }
      }

      .filter-bar__actions {
        justify-content: flex-end;
        padding-top: 0;
      }
    }
  }
</style>
