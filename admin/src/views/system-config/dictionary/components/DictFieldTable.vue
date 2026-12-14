<!-- 业务字段聚合表：一行一字段，位置明细经「使用范围」打开位置配置弹窗查看；列显隐由父级列配置驱动 -->
<template>
  <ElTable
    :data="data"
    v-loading="loading"
    height="100%"
    row-key="groupKey"
    empty-text="暂无字段数据"
  >
    <!-- ID 恒定可见：不受列显隐控制，故不写 v-if（详见 dictColumns.ts 注释） -->
    <ElTableColumn prop="primaryId" label="主定义 ID" width="108" align="center" />
    <ElTableColumn
      v-if="visible.dictName"
      label="字段名称"
      min-width="180"
      align="center"
      show-overflow-tooltip
    >
      <template #default="{ row }">
        <span class="field-name">
          <ElIcon class="field-icon"><component :is="iconOf(row.fieldType)" /></ElIcon>
          {{ row.dictName }}
        </span>
      </template>
    </ElTableColumn>
    <ElTableColumn
      v-if="visible.dictCode"
      label="字段编码"
      min-width="170"
      align="center"
      show-overflow-tooltip
    >
      <template #default="{ row }">
        <span class="code-cell">
          {{ row.dictCode }}
          <!-- 撞码徽标：同一编码承载多个不同字段，悬浮可查其他含义 -->
          <ElTooltip
            v-if="(row as DictFieldGroup).codeAliases.length"
            :content="`该编码另承载：${(row as DictFieldGroup).codeAliases.join('、')}`"
            placement="top"
          >
            <ElTag size="small" type="warning" disable-transitions>
              {{ (row as DictFieldGroup).codeAliases.length + 1 }} 义
            </ElTag>
          </ElTooltip>
        </span>
      </template>
    </ElTableColumn>
    <ElTableColumn
      v-if="visible.menuName"
      label="所属模块"
      width="120"
      align="center"
      show-overflow-tooltip
    >
      <template #default="{ row }">
        <span class="module-cell">
          {{ (row as DictFieldGroup).menuNames.join('、') || '-' }}
          <!-- 跨模块复用 -->
          <ElTooltip
            v-if="(row as DictFieldGroup).crossMenus.length"
            :content="`该字段还出现在：${(row as DictFieldGroup).crossMenus.join('、')}`"
            placement="top"
          >
            <ElIcon class="cross-icon"><InfoFilled /></ElIcon>
          </ElTooltip>
        </span>
      </template>
    </ElTableColumn>
    <ElTableColumn v-if="visible.fieldType" label="控件类型" width="140" align="center">
      <template #default="{ row }">
        <ElTag size="small" type="warning" disable-transitions>
          {{ FIELD_TYPE_LABEL_MAP[(row as DictFieldGroup).fieldType] }}
        </ElTag>
        <span v-if="isOptionBased(row.fieldType)" class="item-count">
          {{ isBusinessSource(row as DictFieldGroup) ? '业务数据' : `${row.itemCount || 0} 项` }}
        </span>
      </template>
    </ElTableColumn>
    <ElTableColumn v-if="visible.positions" label="使用范围" width="120" align="center">
      <template #default="{ row }">
        <!-- 按位置绑定数计；多位置高亮，点击打开字段位置配置弹窗 -->
        <ElTag
          :type="(row as DictFieldGroup).placementCount > 1 ? 'primary' : 'info'"
          size="small"
          disable-transitions
          class="position-tag"
          @click="emit('open-placement', row as DictFieldGroup)"
        >
          {{ (row as DictFieldGroup).placementCount }} 处位置
        </ElTag>
      </template>
    </ElTableColumn>
    <ElTableColumn v-if="visible.status" label="状态" width="110" align="center">
      <template #default="{ row }">
        <ElTag :type="statusOf(row as DictFieldGroup).type" size="small" disable-transitions>
          {{ statusOf(row as DictFieldGroup).label }}
        </ElTag>
      </template>
    </ElTableColumn>
    <ElTableColumn
      v-if="visible.createTime"
      prop="createTime"
      label="创建时间"
      width="170"
      align="center"
    >
      <template #default="{ row }">{{ row.createTime || '-' }}</template>
    </ElTableColumn>
    <ElTableColumn
      v-if="visible.updateTime"
      prop="updateTime"
      label="更新时间"
      width="170"
      align="center"
    >
      <template #default="{ row }">{{ row.updateTime || '-' }}</template>
    </ElTableColumn>
    <!-- 无任何行内按钮权限时整列隐藏 -->
    <ElTableColumn v-if="hasAnyRowAction" label="操作" width="200" fixed="right">
      <template #default="{ row }">
        <div class="op-actions">
          <ElButton
            v-if="
              can('item') &&
              isOptionBased(row.fieldType) &&
              !isBusinessSource(row as DictFieldGroup)
            "
            link
            type="primary"
            @click="emit('manage-items', row as DictFieldGroup)"
            >管理选项</ElButton
          >
          <ElButton
            v-if="can('edit')"
            link
            type="primary"
            @click="emit('edit', row as DictFieldGroup)"
            >编辑</ElButton
          >
          <AuditLogButton
            v-if="can('audit-log')"
            entity-type="dictDefinition"
            :entity-id="(row as DictFieldGroup).primaryId"
          />
        </div>
      </template>
    </ElTableColumn>
  </ElTable>
</template>

<script setup lang="ts">
  import { InfoFilled } from '@element-plus/icons-vue'
  import * as ElIcons from '@element-plus/icons-vue'
  import {
    FIELD_TYPE_LABEL_MAP,
    FIELD_WIDGET_METAS,
    OPTION_BASED_TYPES,
    type DictFieldGroup,
    type DictFieldType
  } from '@/api/dictionary'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useDictPerm } from '../composables/useDictPerm'
  import type { DictColumnKey } from './dictColumns'

  defineProps<{
    data: DictFieldGroup[]
    loading: boolean
    /**
     * 列显隐映射，键必须齐备。
     * 用字面量联合而非 Record<string, boolean>：键缺失时取值为 undefined 会让该列静默消失，
     * 而父级列配置是另一个文件里的字符串数组，改名不会有任何编译期信号。
     */
    visible: Record<DictColumnKey, boolean>
  }>()

  const emit = defineEmits<{
    'manage-items': [group: DictFieldGroup]
    /** 进编辑抽屉 */
    edit: [group: DictFieldGroup]
    /** 打开字段位置配置弹窗（位置级操作统一在弹窗内） */
    'open-placement': [group: DictFieldGroup]
  }>()

  // 行内按钮权限：管理选项归 item，编辑归 edit
  const { can } = useDictPerm()
  const hasAnyRowAction = computed(() => ['item', 'edit', 'audit-log'].some((a) => can(a)))

  const iconMap = ElIcons as unknown as Record<string, unknown>

  /** 取控件类型对应的图标组件，缺省用文本图标兜底 */
  function iconOf(type: DictFieldType) {
    const meta = FIELD_WIDGET_METAS.find((w) => w.value === type)
    return iconMap[meta?.icon || 'EditPen'] || iconMap.EditPen
  }

  function isOptionBased(type: DictFieldType) {
    return OPTION_BASED_TYPES.includes(type)
  }

  /** 选项取自业务数据（人员、合同、项目等）的字段：不在字典维护选项，不显示项数与「管理选项」 */
  function isBusinessSource(row: DictFieldGroup) {
    return row.optionSource === 'business'
  }

  /**
   * 聚合行状态：一个字段跨多处位置，各位置状态可能不同，
   * 全启用/全停用直接显示，混合态显示「部分停用 N/M」避免用单一状态误导。
   */
  function statusOf(row: DictFieldGroup) {
    const total = row.positions.length
    const enabled = row.enabledCount
    if (enabled === total) return { label: '启用', type: 'success' as const }
    if (enabled === 0) return { label: '停用', type: 'danger' as const }
    return { label: `部分停用 ${total - enabled}/${total}`, type: 'warning' as const }
  }
</script>

<style lang="scss" scoped>
  // 字段名称：类型图标 + 名称，图标让控件类型在扫读时先于文字被识别
  .field-name {
    display: inline-flex;
    align-items: center;
    gap: 6px;

    .field-icon {
      color: var(--el-color-primary);
      font-size: 14px;
    }
  }

  .code-cell,
  .module-cell {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .code-cell {
    font-family: var(--el-font-family-mono, monospace);
    font-size: 13px;
  }

  .cross-icon {
    color: var(--el-color-warning);
    font-size: 14px;
  }

  .item-count {
    margin-left: 6px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .position-tag {
    cursor: pointer;
  }

  // 展开行内容去掉表格默认内边距，交由子组件自行控制
  :deep(.el-table__expanded-cell) {
    padding: 0 !important;
  }
</style>
