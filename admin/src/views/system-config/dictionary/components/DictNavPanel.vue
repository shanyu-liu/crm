<!-- 数据字典左侧导航容器：位置维度 / 字段维度两种浏览模式，向父级归一为一组筛选条件 -->
<template>
  <aside class="dict-nav" aria-label="字段导航">
    <div class="nav-head">
      <ElRadioGroup v-model="mode" size="small" @change="handleModeChange">
        <ElRadioButton value="location">按位置</ElRadioButton>
        <ElRadioButton value="field">按字段</ElRadioButton>
      </ElRadioGroup>
      <ElTooltip :content="modeHint" placement="right">
        <ElIcon class="nav-help"><QuestionFilled /></ElIcon>
      </ElTooltip>
    </div>

    <!-- 两棵树都常驻挂载：切换模式不重新取数，各自保留自己的关键词与滚动位置 -->
    <DictLocationTree
      v-show="mode === 'location'"
      ref="locationRef"
      @select="handleLocationSelect"
      @go-layout="emit('go-layout', $event)"
    />
    <DictFieldTree v-show="mode === 'field'" ref="fieldRef" @select="handleFieldSelect" />
  </aside>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { QuestionFilled } from '@element-plus/icons-vue'
  import DictLocationTree, { type LocationSelection } from './DictLocationTree.vue'
  import DictFieldTree, { type FieldSelection } from './DictFieldTree.vue'

  /**
   * 归一后的导航筛选条件：两种模式产出同一形状，父级不必判断当前模式。
   * 位置模式只填三级位置（或 onlyUnplaced），字段模式使用 groupKey。
   */
  export interface DictNavSelection {
    menu: string
    subPage: string
    subModule: string
    onlyUnplaced: boolean
    groupKey: string
    /** 当前选中项的显示名，供概览条展示；未选中时为空串 */
    label: string
  }

  const emit = defineEmits<{
    /** 导航选择变化，父级据此重取字段表 */
    select: [value: DictNavSelection]
    /** 透传位置树的「去编排页」，本组件不做处理——路由跳转是页面的职责 */
    'go-layout': [value: { menu: string; subPage: string; subModule: string }]
  }>()

  const EMPTY: DictNavSelection = {
    menu: '',
    subPage: '',
    subModule: '',
    onlyUnplaced: false,
    groupKey: '',
    label: ''
  }

  type NavMode = 'location' | 'field'

  const mode = ref<NavMode>('location')
  const locationRef = ref<InstanceType<typeof DictLocationTree>>()
  const fieldRef = ref<InstanceType<typeof DictFieldTree>>()

  const modeHint = computed(() =>
    mode.value === 'location'
      ? '按位置浏览回答「这个页面上有哪些字段」；计数为该节点下的字段数，同一字段跨子页面出现时各层级分别计入，故父节点数值不等于子节点之和'
      : '按业务字段浏览。点选字段后可查看它在各模块、各页面的使用位置'
  )

  /**
   * 切换模式时把两侧选中态一起清掉并重置筛选。
   * 不保留另一侧的选中：两种模式的筛选维度互斥（位置 vs 精确字段），
   * 同时生效会得到「某页面下的某字段」这种既非本意也无从取消的交叉结果。
   */
  function handleModeChange() {
    locationRef.value?.clearSelection()
    fieldRef.value?.clearSelection()
    emit('select', { ...EMPTY })
  }

  function handleLocationSelect(value: LocationSelection) {
    emit('select', {
      ...EMPTY,
      menu: value.menu,
      subPage: value.subPage,
      subModule: value.subModule,
      onlyUnplaced: value.onlyUnplaced ?? false,
      label: value.label || ''
    })
  }

  function handleFieldSelect(value: FieldSelection | null) {
    if (!value) return emit('select', { ...EMPTY })
    emit('select', {
      ...EMPTY,
      groupKey: value.groupKey,
      label: value.dictName
    })
  }

  /**
   * 刷新两棵树（字段增删后计数会变）。
   * 不能只刷当前模式那棵：两棵树常驻挂载，切换模式不重新取数，
   * 漏刷的那棵会一直僵在旧计数。
   */
  function refresh() {
    locationRef.value?.refresh()
    fieldRef.value?.refresh()
  }

  /** 清空选中但不触发 select（父级从概览条清筛选时调用，避免重复取数） */
  function clearSelection() {
    locationRef.value?.clearSelection()
    fieldRef.value?.clearSelection()
  }

  defineExpose({ refresh, clearSelection })
</script>

<style lang="scss" scoped>
  .dict-nav {
    width: 240px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 16px 12px;
    border-right: 1px solid var(--el-border-color-lighter);

    .nav-head {
      display: flex;
      align-items: center;
      gap: 6px;

      .nav-help {
        font-size: 14px;
        color: var(--el-text-color-placeholder);
        cursor: help;
      }
    }
  }
</style>
