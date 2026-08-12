<!-- 字典分类列表面板：筛选 + 分类项列表，纯展示组件，业务逻辑由父级处理 -->
<template>
  <ElCard shadow="never" class="category-card">
    <div class="card-title">
      <span>字典分类</span>
      <ElButton type="primary" size="small" :icon="Plus" @click="emit('add')">新增分类</ElButton>
    </div>
    <ElForm :inline="false" class="category-filter">
      <ElInput
        :model-value="filterDictName"
        placeholder="按字典名称筛选"
        clearable
        :prefix-icon="Search"
        @update:model-value="emit('update:filterDictName', $event)"
        @input="emit('name-input')"
      />
      <ElCascader
        :model-value="filterPath"
        :options="cascaderOptions"
        :props="cascaderProps"
        placeholder="按所属位置筛选"
        filterable
        clearable
        @update:model-value="emit('update:filterPath', ($event as string[]) || [])"
        @change="emit('module-change')"
      />
    </ElForm>
    <div class="category-list" v-loading="loading">
      <div
        v-for="c in list"
        :key="c.id"
        class="category-item"
        :class="{ active: activeId === c.id }"
        @click="emit('select', c)"
      >
        <div class="category-item-main">
          <span class="category-name">{{ c.dictName }}</span>
          <ElTag size="small" type="warning" disable-transitions>
            {{ FIELD_TYPE_LABEL_MAP[c.fieldType] || '下拉（单选）' }}
          </ElTag>
          <ElTag :type="c.status === 1 ? 'success' : 'danger'" size="small" disable-transitions>
            {{ c.status === 1 ? '启用' : '停用' }}
          </ElTag>
        </div>
        <div class="category-item-sub">
          <span class="category-code">{{ c.dictCode }}</span>
          <span class="category-module">
            {{ formatLocation(c) }}
            <template v-if="c.fieldType === 'select'"> · {{ c.itemCount || 0 }}项</template>
          </span>
        </div>
        <div class="category-time">
          <span>创建 {{ c.createTime || '-' }}</span>
          <span>更新 {{ c.updateTime || '-' }}</span>
        </div>
        <div class="category-actions">
          <ElButton link type="primary" size="small" @click.stop="emit('edit', c)">编辑</ElButton>
          <ElButton link type="primary" size="small" @click.stop="emit('toggle-status', c)">
            {{ c.status === 1 ? '停用' : '启用' }}
          </ElButton>
          <ElButton link type="primary" size="small" @click.stop="emit('history', c)"
            >操作日志</ElButton
          >
          <ElButton link type="danger" size="small" @click.stop="emit('delete', c)">
            删除
          </ElButton>
        </div>
      </div>
      <ElEmpty v-if="!loading && !list.length" description="暂无字典数据" :image-size="80" />
    </div>
  </ElCard>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { type CascaderOption } from 'element-plus'
  import { Plus, Search } from '@element-plus/icons-vue'
  import { FIELD_TYPE_LABEL_MAP, type DictDefinition, type PlacementNode } from '@/api/dictionary'

  const props = defineProps<{
    /** 分类列表数据 */
    list: DictDefinition[]
    /** 列表加载状态 */
    loading: boolean
    /** 当前选中分类 id */
    activeId: number | null
    /** 名称筛选值（v-model:filterDictName） */
    filterDictName: string
    /** 所属位置筛选路径（v-model:filterPath，可选到任意层级） */
    filterPath: string[]
    /** 所属位置目录（菜单→子页面→子模块） */
    catalog: PlacementNode[]
  }>()

  const emit = defineEmits<{
    'update:filterDictName': [value: string]
    'update:filterPath': [value: string[]]
    'name-input': []
    'module-change': []
    add: []
    select: [row: DictDefinition]
    edit: [row: DictDefinition]
    'toggle-status': [row: DictDefinition]
    history: [row: DictDefinition]
    delete: [row: DictDefinition]
  }>()

  // 筛选级联允许选到任意层级（仅按菜单/仅到子页面均可筛选）
  const cascaderProps = { value: 'value', label: 'label', children: 'children', checkStrictly: true } as const
  // PlacementNode 结构与 CascaderOption 一致，断言以满足级联组件类型
  const cascaderOptions = computed(() => props.catalog as unknown as CascaderOption[])

  /** 拼接所属位置：菜单 / 子页面 / 子模块 */
  function formatLocation(row: DictDefinition) {
    const parts = [row.menuName, row.subPageName, row.subModuleName].filter(Boolean)
    return parts.length ? parts.join(' / ') : '-'
  }
</script>

<style lang="scss" scoped>
  .card-title {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16px;
    font-size: 15px;
    font-weight: 600;
  }

  // 左侧分类卡片：固定宽度
  .category-card {
    width: 360px;
    flex-shrink: 0;
    border: none !important;
    box-shadow: none !important;
    border-radius: 12px;
    overflow: hidden;

    :deep(.el-card__body) {
      padding: 20px;
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .category-filter {
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-bottom: 12px;
    }

    .category-list {
      flex: 1;
      overflow-y: auto;

      .category-item {
        padding: 10px 12px;
        border-radius: 8px;
        cursor: pointer;
        margin-bottom: 6px;
        border: 1px solid var(--el-border-color-lighter);
        transition: background-color 0.2s;

        &:hover {
          background-color: var(--el-fill-color-light);
        }

        &.active {
          background-color: var(--el-color-primary-light-9);
          border-color: var(--el-color-primary-light-5);
        }

        .category-item-main {
          display: flex;
          align-items: center;
          gap: 6px;

          .category-name {
            font-weight: 500;
            margin-right: auto;
          }
        }

        .category-item-sub {
          display: flex;
          justify-content: space-between;
          margin-top: 4px;
          font-size: 12px;
          color: var(--el-text-color-secondary);
        }

        // 创建/更新时间：更弱的次要信息，字号更小
        .category-time {
          display: flex;
          justify-content: space-between;
          margin-top: 4px;
          font-size: 11px;
          color: var(--el-text-color-placeholder);
        }

        .category-actions {
          margin-top: 6px;
          display: flex;
          gap: 4px;
        }
      }
    }
  }
</style>
