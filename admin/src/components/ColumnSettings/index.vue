<!-- 列表字段显示配置：右上角按钮，弹出面板勾选控制各列显隐 -->
<template>
  <ElPopover placement="bottom-end" :width="panelWidth" trigger="click">
    <template #reference>
      <ElButton :icon="Setting" plain>字段配置</ElButton>
    </template>

    <div class="column-settings">
      <div class="cs-header">
        <span class="cs-title">显示字段</span>
        <span class="cs-count">{{ checkedCount }}/{{ props.modelValue.length }}</span>
        <div class="cs-header-actions">
          <ElButton link type="primary" :disabled="allChecked" @click="checkAll">全选</ElButton>
          <ElButton link @click="emit('reset')">恢复默认</ElButton>
        </div>
      </div>

      <ElInput
        v-if="showSearch"
        v-model="keyword"
        class="cs-search"
        placeholder="搜索字段名称"
        :prefix-icon="Search"
        clearable
      />

      <div class="cs-body">
        <!-- 已配列与候选列分两组：候选列是「同实体其它位置有、本列表未配」的字段，
             与已配列混排会让用户以为列被误关，故分段并各自标注数量 -->
        <template v-for="group in groups" :key="group.key">
          <div v-if="group.items.length" class="cs-group">
            <div class="cs-group-title">
              {{ group.title }}
              <span class="cs-group-count">{{ group.items.length }}</span>
            </div>
            <div class="cs-grid">
              <ElCheckbox
                v-for="item in group.items"
                :key="item.prop"
                v-model="item.checked"
                class="cs-item"
                :title="item.label"
                :disabled="item.checked && checkedCount === 1"
              >
                {{ item.label }}
              </ElCheckbox>
            </div>
          </div>
        </template>

        <ElEmpty v-if="isEmpty" :image-size="48" description="没有匹配的字段" />
      </div>
    </div>
  </ElPopover>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { Search, Setting } from '@element-plus/icons-vue'
  import type { ColumnCheckItem } from '@/composables/useColumnSettings'

  defineOptions({ name: 'ColumnSettings' })

  // v-model 绑定列勾选项数组，直接修改 item.checked 触发列显隐
  const props = defineProps<{ modelValue: ColumnCheckItem[] }>()
  const emit = defineEmits<{ reset: [] }>()

  const keyword = ref('')

  // 字段少时搜索框是多余噪音，超过一屏（两列 × 6 行）才出现
  const showSearch = computed(() => props.modelValue.length > 12)
  // 字段多时用双列，少时单列——避免 3 个字段也撑出一个半屏宽的空面板
  const isWide = computed(() => props.modelValue.length > 8)
  const panelWidth = computed(() => (isWide.value ? 520 : 260))

  const checkedCount = computed(() => props.modelValue.filter((c) => c.checked).length)

  function matched(items: ColumnCheckItem[]) {
    const kw = keyword.value.trim().toLowerCase()
    if (!kw) return items
    return items.filter((c) => c.label.toLowerCase().includes(kw))
  }

  // 按「默认显示 / 默认不显示」分两组：defaultVisible 缺省视为显示
  const groups = computed(() => [
    {
      key: 'on',
      title: '当前列表字段',
      items: matched(props.modelValue.filter((c) => c.defaultVisible !== false))
    },
    {
      key: 'off',
      title: '更多字段（默认不显示）',
      items: matched(props.modelValue.filter((c) => c.defaultVisible === false))
    }
  ])

  const isEmpty = computed(() => groups.value.every((g) => !g.items.length))

  // 「全选」只作用于当前可见项：搜索过滤后若仍勾全量，会把用户没看到的候选列一并打开，
  // 与「精简可见列」的本意相反
  const visibleItems = computed(() => groups.value.flatMap((g) => g.items))
  const allChecked = computed(
    () => visibleItems.value.length > 0 && visibleItems.value.every((c) => c.checked)
  )

  function checkAll() {
    visibleItems.value.forEach((c) => {
      c.checked = true
    })
  }
</script>

<style lang="scss" scoped>
  .column-settings {
    .cs-header {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--el-border-color-lighter);

      .cs-title {
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      // 已选/总数：让用户知道关掉了多少列，不用逐个数
      .cs-count {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }

      .cs-header-actions {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-left: auto;
      }
    }

    .cs-search {
      margin-top: 10px;
    }

    .cs-body {
      max-height: 360px;
      margin-top: 4px;
      overflow-y: auto;
    }

    .cs-group + .cs-group {
      margin-top: 4px;
    }

    .cs-group-title {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 10px 0 6px;
      font-size: 12px;
      color: var(--el-text-color-secondary);

      .cs-group-count {
        padding: 0 5px;
        font-size: 11px;
        line-height: 16px;
        color: var(--el-text-color-secondary);
        background: var(--el-fill-color-light);
        border-radius: 8px;
      }
    }

    // auto-fill + minmax 让列数跟着面板宽度自适应：520px 出两列，260px 退单列，
    // 不用再为宽窄各写一套 class
    .cs-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 2px 12px;
    }

    .cs-item {
      display: flex;
      align-items: center;
      height: 30px;
      padding: 0 8px;
      margin-right: 0;
      border-radius: 4px;

      // 排除禁用态：仅剩一列勾中时那项点不动，再给 hover 高亮会像可交互
      &:not(.is-disabled):hover {
        background: var(--el-fill-color-light);
      }

      :deep(.el-checkbox__label) {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      // 勾中项默认变主题色，24 项全蓝会糊成一片、反而看不出勾没勾，故文字统一常规色，
      // 只靠勾选框本身表达状态。选择器必须带 .is-checked：只写 .el-checkbox__label
      // 与 Element Plus 的 .el-checkbox__input.is-checked+.el-checkbox__label 特异性
      // 打平（均 0,3,0），平局靠源序决胜负、不可靠
      :deep(.el-checkbox__label),
      :deep(.el-checkbox__input.is-checked + .el-checkbox__label) {
        color: var(--el-text-color-regular);
      }

      &.is-disabled :deep(.el-checkbox__label) {
        color: var(--el-text-color-placeholder);
      }
    }
  }
</style>
