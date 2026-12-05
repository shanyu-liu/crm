<!-- 字段位置矩阵：编辑抽屉内区块，铺该字段的每处位置 + 编码撞义提示 -->
<!-- 不含控件预览：抽屉上方「样式预览」已实时跟随表单未保存的改动，同屏放两份反而互相矛盾 -->
<template>
  <div class="field-positions">
    <!-- 位置表：一行一处位置，操作按位置粒度作用，不影响该字段其他位置 -->
    <section class="position-block">
      <div class="block-head">
        <span class="block-title">出现位置</span>
        <span class="block-hint"
          >共 {{ group.positions.length }} 处，停用与删除仅作用于所选位置</span
        >
      </div>
      <ElTable :data="group.positions" size="small" border class="position-table">
        <ElTableColumn prop="dictCode" label="当前字段编码" min-width="140" show-overflow-tooltip />
        <ElTableColumn label="位置" min-width="200" align="center">
          <template #default="{ row }">
            <span>{{ row.menuName }} / {{ positionLabel(row as DictFieldPosition) }}</span>
            <!-- 位置编码不在目录内时名称为空，标注出来而不是渲染成半截路径 -->
            <ElTooltip
              v-if="!row.subModuleName"
              content="该位置编码不在位置目录中，无法编排，请核对字段的所属位置配置"
              placement="top"
            >
              <ElTag size="small" type="danger" disable-transitions class="pos-warn"
                >位置失效</ElTag
              >
            </ElTooltip>
          </template>
        </ElTableColumn>
        <ElTableColumn label="生效方式" width="120" align="center">
          <template #default="{ row }">
            <ElTooltip :content="kindTip(row.nodeKind)" placement="top">
              <ElTag
                :type="row.nodeKind === 'form' ? 'primary' : 'info'"
                size="small"
                disable-transitions
              >
                {{ row.nodeKind === 'form' ? '表单录入' : '列表列' }}
              </ElTag>
            </ElTooltip>
          </template>
        </ElTableColumn>
        <ElTableColumn label="必填" width="80" align="center">
          <template #default="{ row }">
            <ElTag
              v-if="row.nodeKind === 'form'"
              :type="row.required === 1 ? 'danger' : 'info'"
              size="small"
              disable-transitions
            >
              {{ row.required === 1 ? '必填' : '选填' }}
            </ElTag>
            <span v-else>-</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="顺序" width="70" align="center">
          <template #default="{ row }">{{ row.orderNum ?? '-' }}</template>
        </ElTableColumn>
        <ElTableColumn label="宽度" width="90" align="center">
          <template #default="{ row }">
            <span v-if="row.nodeKind === 'list'">{{
              row.columnWidth ? `${row.columnWidth}px` : '自适应'
            }}</span>
            <span v-else>{{ colSpanLabel(row.colSpan) }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="状态" width="90" align="center">
          <template #default="{ row }">
            <ElTag :type="row.status === 1 ? 'success' : 'info'" size="small" disable-transitions>
              {{ row.status === 1 ? '启用' : '停用' }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="245" align="left">
          <template #default="{ row }">
            <div class="op-actions">
              <ElButton
                link
                type="primary"
                :disabled="row.definitionId === editingId"
                @click="emit('edit-position', row.definitionId)"
              >编辑</ElButton>
              <ElButton
                link
                type="primary"
                @click="emit('toggle-status', row as DictFieldPosition)"
              >
                {{ row.status === 1 ? '停用' : '启用' }}
              </ElButton>
              <!-- 位置失效（编码不在目录内）时编排页无法定位，禁用避免跳过去是空位置 -->
              <ElButton
                link
                type="primary"
                :disabled="!row.subModuleName"
                @click="emit('go-layout', row as DictFieldPosition)"
                >去编排</ElButton
              >
              <ElButton link type="danger" @click="emit('delete', row as DictFieldPosition)"
                >删除</ElButton
              >
            </div>
          </template>
        </ElTableColumn>
      </ElTable>
      <!-- 未编排提示：定义存在但没有位置绑定，业务页面上不会出现该字段 -->
      <p v-if="unboundCount" class="unbound-hint">
        其中 {{ unboundCount }} 处尚未编排进页面，业务页面暂不显示；可点「去编排」拖入画布
      </p>
    </section>

    <!-- 同一编码承载不同名称时提示撞义；跨模块复用已合并到同一字段的位置矩阵。 -->
    <section v-if="group.codeAliases.length" class="notice-block">
      <p v-if="group.codeAliases.length" class="notice-line">
        <ElIcon><WarningFilled /></ElIcon>
        编码 <b>{{ group.dictCode }}</b> 另承载 {{ group.codeAliases.length }} 种含义：
        <span class="notice-values">{{ group.codeAliases.join('、') }}</span>
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { WarningFilled } from '@element-plus/icons-vue'
  import { type DictFieldGroup, type DictFieldPosition } from '@/api/dictionary'

  const props = defineProps<{
    /** 当前编辑的聚合字段 */
    group: DictFieldGroup
    editingId?: number
  }>()

  const emit = defineEmits<{
    /** 停用/启用某处位置 */
    'toggle-status': [position: DictFieldPosition]
    /** 删除某处位置 */
    delete: [position: DictFieldPosition]
    /** 跳转字段编排页并预选该位置 */
    'go-layout': [position: DictFieldPosition]
    'edit-position': [definitionId: number]
  }>()

  const unboundCount = computed(
    () => props.group.positions.filter((p) => p.placementId === null).length
  )

  /** 位置显示名：子模块名缺失（编码不在目录内）时只显示子页面，不留半截分隔符 */
  function positionLabel(row: DictFieldPosition) {
    return row.subModuleName ? `${row.subPageName} › ${row.subModuleName}` : row.subPageName || '-'
  }

  /** 生效方式说明：解释字段类型在该位置是否参与渲染 */
  function kindTip(kind: 'form' | 'list') {
    return kind === 'form'
      ? '表单录入位置：字段类型决定录入控件形态'
      : '列表列位置：字段类型不参与渲染，展示形态由列格式配置决定'
  }

  /** 占列数转中文（24 栅格） */
  function colSpanLabel(span: number | null) {
    if (span === null || span === undefined) return '-'
    if (span >= 24) return '整行'
    if (span >= 12) return '二列'
    if (span >= 8) return '三列'
    return `${span}/24`
  }
</script>

<style lang="scss" scoped>
  .field-positions {
    display: flex;
    flex-direction: column;
    gap: 14px;

    .block-head {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;

      .block-title {
        font-size: 13px;
        font-weight: 600;
      }

      .block-hint {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    .position-table {
      background: var(--el-fill-color-blank);

      .pos-warn {
        margin-left: 6px;
      }
    }

    .unbound-hint {
      margin: 8px 0 0;
      font-size: 12px;
      color: var(--el-color-warning);
    }

    .notice-block {
      display: flex;
      flex-direction: column;
      gap: 6px;

      .notice-line {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px;
        margin: 0;
        font-size: 12px;
        color: var(--el-text-color-regular);

        .notice-values {
          color: var(--el-text-color-primary);
        }

      }
    }
  }
</style>
