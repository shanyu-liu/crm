<!-- 表单设计器·字段联动规则抽屉：管理当前页面位置下的显隐/必填联动规则，含条件编辑与循环依赖检测 -->
<template>
  <ElDrawer
    :model-value="visible"
    title="字段联动规则"
    size="560px"
    @update:model-value="(v) => emit('update:visible', v)"
  >
    <div class="linkage-body" v-loading="loading">
      <div class="linkage-head">
        <span class="head-tip">规则命中后对目标字段执行显隐或必填控制，仅在当前位置生效</span>
        <ElButton type="primary" :icon="Plus" @click="openEditor()">新建规则</ElButton>
      </div>

      <!-- 规则列表 -->
      <div v-if="rules.length" class="rule-list">
        <div v-for="r in rules" :key="r.id" class="rule-card">
          <div class="rule-card-head">
            <span class="rule-name">{{ r.name }}</span>
            <ElSwitch :model-value="r.enabled" @change="(v) => toggleEnabled(r, v as boolean)" />
            <ElIcon class="rule-edit" title="编辑" @click="openEditor(r)"><Edit /></ElIcon>
            <ElIcon class="rule-log" title="操作日志" @click="openHistory(r)"><Document /></ElIcon>
            <ElIcon class="rule-del" title="删除" @click="removeRule(r)"><Delete /></ElIcon>
          </div>
          <div class="rule-card-body">
            <span class="rule-summary">{{ ruleSummary(r) }}</span>
          </div>
          <div class="rule-time">
            <span>创建 {{ r.createTime || '-' }}</span>
            <span>更新 {{ r.updateTime || '-' }}</span>
          </div>
        </div>
      </div>
      <ElEmpty v-else :image-size="90" description="暂无联动规则，点击「新建规则」添加" />
    </div>

    <!-- 规则编辑对话框 -->
    <ElDialog
      v-model="editorVisible"
      :title="editing?.id ? '编辑联动规则' : '新建联动规则'"
      width="520px"
      append-to-body
    >
      <ElForm v-if="draft" label-position="top">
        <ElFormItem label="规则名称">
          <ElInput v-model="draft.name" maxlength="30" placeholder="请输入规则名称" />
        </ElFormItem>

        <!-- 触发动作 + 目标字段 -->
        <div class="editor-row">
          <ElFormItem label="当满足条件时" class="editor-col">
            <ElSelect fit-input-width filterable v-model="draft.action" class="full">
              <ElOption
                v-for="a in LINKAGE_ACTION_OPTIONS"
                :key="a.value"
                :label="a.label"
                :value="a.value"
              />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="目标字段" class="editor-col">
            <ElSelect
              fit-input-width
              filterable
              v-model="draft.targetPlacementId"
              placeholder="选择字段"
              class="full"
            >
              <ElOption v-for="f in fieldOptions" :key="f.id" :label="f.dictName" :value="f.id" />
            </ElSelect>
          </ElFormItem>
        </div>

        <!-- 条件逻辑 -->
        <ElFormItem label="条件关系">
          <ElRadioGroup v-model="draft.logic">
            <ElRadioButton value="and">全部满足</ElRadioButton>
            <ElRadioButton value="or">任一满足</ElRadioButton>
          </ElRadioGroup>
        </ElFormItem>

        <!-- 条件列表 -->
        <div class="cond-list">
          <div v-for="(c, i) in draft.conditions" :key="i" class="cond-item">
            <ElSelect
              fit-input-width
              filterable
              v-model="c.sourcePlacementId"
              placeholder="源字段"
              class="cond-field"
            >
              <ElOption v-for="f in fieldOptions" :key="f.id" :label="f.dictName" :value="f.id" />
            </ElSelect>
            <ElSelect fit-input-width filterable v-model="c.operator" class="cond-op">
              <ElOption
                v-for="op in LINKAGE_OPERATOR_OPTIONS"
                :key="op.value"
                :label="op.label"
                :value="op.value"
              />
            </ElSelect>
            <ElInput
              v-if="needValue(c.operator)"
              v-model="c.value as string"
              :type="numericOp(c.operator) ? 'number' : 'text'"
              :placeholder="numericOp(c.operator) ? '数值' : '比较值'"
              class="cond-val"
            />
            <ElIcon class="cond-del" @click="draft.conditions.splice(i, 1)"><Delete /></ElIcon>
          </div>
          <ElButton link type="primary" :icon="Plus" @click="addCondition">添加条件</ElButton>
        </div>
      </ElForm>
      <template #footer>
        <ElButton @click="editorVisible = false">取消</ElButton>
        <ElButton type="primary" @click="saveRule">保存</ElButton>
      </template>
    </ElDialog>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Edit, Delete, Document } from '@element-plus/icons-vue'
  import {
    getFieldLinkageRules,
    addFieldLinkageRule,
    updateFieldLinkageRule,
    deleteFieldLinkageRule,
    LINKAGE_ACTION_OPTIONS,
    LINKAGE_OPERATOR_OPTIONS,
    type FieldLinkageRule,
    type LinkageOperator,
    type PlacementFieldItem
  } from '@/api/dictionary'
  import { useAuditHistory } from '@/composables/useAuditHistory'

  const props = defineProps<{
    visible: boolean
    /** 当前页面位置三字段 */
    location: { menu: string; subPage: string; subModule: string }
    /** 当前位置的画布节点，供选源/目标字段（内部过滤掉容器节点） */
    fields: PlacementFieldItem[]
  }>()

  const emit = defineEmits<{
    'update:visible': [v: boolean]
  }>()

  const loading = ref(false)
  const rules = ref<FieldLinkageRule[]>([])

  // 入口是图标而非按钮，故直接调 composable 唤起全局操作日志抽屉
  const { openHistory: openAuditHistory } = useAuditHistory()
  function openHistory(rule: FieldLinkageRule) {
    if (rule.id == null) return
    openAuditHistory('dictLinkageRule', rule.id)
  }

  // 可选字段：排除布局容器节点（容器无业务值，不能作为源/目标）
  const fieldOptions = computed(() =>
    props.fields.filter((f) => !f.nodeType || f.nodeType === 'field')
  )

  // 字段 id → 名称，用于规则摘要展示
  const fieldNameMap = computed<Record<number, string>>(() => {
    const m: Record<number, string> = {}
    props.fields.forEach((f) => (m[f.id] = f.dictName))
    return m
  })

  /** 拉取当前位置的联动规则 */
  async function loadRules() {
    if (!props.location.menu) return
    loading.value = true
    try {
      const { data } = await getFieldLinkageRules(props.location)
      rules.value = data?.list ?? []
    } catch (error: any) {
      ElMessage.error(error.message || '加载联动规则失败')
    } finally {
      loading.value = false
    }
  }

  // 抽屉打开时加载规则
  watch(
    () => props.visible,
    (v) => {
      if (v) loadRules()
    }
  )

  // ==================== 规则编辑 ====================
  const editorVisible = ref(false)
  const editing = ref<FieldLinkageRule | null>(null)
  const draft = ref<FieldLinkageRule | null>(null)

  /** 打开编辑器：传入规则为编辑，否则新建 */
  function openEditor(rule?: FieldLinkageRule) {
    editing.value = rule ?? null
    draft.value = rule
      ? JSON.parse(JSON.stringify(rule))
      : {
          ...props.location,
          name: '',
          targetPlacementId: null as unknown as number,
          action: 'show',
          logic: 'and',
          conditions: [],
          enabled: true
        }
    editorVisible.value = true
  }

  /** 该运算符是否需要比较值（空/非空无需值） */
  function needValue(op: LinkageOperator) {
    return op !== 'empty' && op !== 'notEmpty'
  }

  /** 大于/小于为数值比较，比较值输入切换为数字类型，避免用户填入非数值 */
  function numericOp(op: LinkageOperator) {
    return op === 'gt' || op === 'lt'
  }

  /** 追加一条空条件 */
  function addCondition() {
    if (!draft.value) return
    draft.value.conditions.push({
      sourcePlacementId: null as unknown as number,
      operator: 'eq',
      value: ''
    })
  }

  /**
   * 循环依赖检测：目标字段不能直接或间接依赖自身
   * 构建「目标 ← 源」有向图（含本次草稿），只判定经本条规则新增的边构成的环：
   * 本条让目标依赖各源字段，若某个源字段沿依赖能走回目标即成环；与本条无关的既有环不误拦
   */
  function hasCircularDependency(rule: FieldLinkageRule, excludeId?: number): boolean {
    // 邻接表：key=目标字段，value=其依赖的源字段集合
    const graph = new Map<number, Set<number>>()
    const collect = (r: FieldLinkageRule) => {
      if (!r.enabled) return
      const t = r.targetPlacementId
      if (!graph.has(t)) graph.set(t, new Set())
      r.conditions.forEach((c) => {
        if (c.sourcePlacementId != null) graph.get(t)!.add(c.sourcePlacementId)
      })
    }
    // 其他规则 + 本次草稿（排除正在编辑的同一条，用草稿替代）
    const skipId = excludeId ?? editing.value?.id
    rules.value.filter((r) => r.id !== skipId).forEach(collect)
    collect(rule)
    // 本条停用时不新增任何边，不会引入新环（与服务端同口径）
    if (!rule.enabled) return false
    const start = rule.targetPlacementId
    // 可达性是静态的：已访问且没走到目标的节点，换个源出发也走不到，可共用 visited
    const visited = new Set<number>()
    const reaches = (node: number): boolean => {
      if (node === start) return true
      if (visited.has(node)) return false
      visited.add(node)
      for (const dep of graph.get(node) ?? []) {
        if (reaches(dep)) return true
      }
      return false
    }
    return rule.conditions.some((c) => c.sourcePlacementId != null && reaches(c.sourcePlacementId))
  }

  /** 保存规则（校验 + 循环检测 + 落库） */
  async function saveRule() {
    const d = draft.value
    if (!d) return
    if (!d.name.trim()) return ElMessage.warning('请输入规则名称')
    if (d.targetPlacementId == null) return ElMessage.warning('请选择目标字段')
    if (!d.conditions.length) return ElMessage.warning('请至少添加一个条件')
    const invalid = d.conditions.some(
      (c) => c.sourcePlacementId == null || (needValue(c.operator) && c.value === '')
    )
    if (invalid) return ElMessage.warning('请完整填写每个条件')
    // 条件源字段不可为目标字段自身（直接自环）
    if (d.conditions.some((c) => c.sourcePlacementId === d.targetPlacementId)) {
      return ElMessage.warning('条件的源字段不能是目标字段自身')
    }
    if (hasCircularDependency(d)) {
      return ElMessage.error('检测到循环依赖：该规则会导致字段间相互触发，请调整')
    }
    loading.value = true
    try {
      if (d.id) await updateFieldLinkageRule(d)
      else await addFieldLinkageRule(d)
      ElMessage.success('规则已保存')
      editorVisible.value = false
      await loadRules()
    } catch (error: any) {
      ElMessage.error(error.message || '保存规则失败')
    } finally {
      loading.value = false
    }
  }

  // ==================== 列表操作 ====================

  /** 启用/停用规则：启用前与保存同口径检测循环依赖（服务端同样拦截） */
  async function toggleEnabled(rule: FieldLinkageRule, enabled: boolean) {
    if (enabled) {
      // 显式排除列表里本条的旧形态，不借用 editing，避免清掉编辑器里正在编辑的对象
      const cyclic = hasCircularDependency({ ...rule, enabled: true }, rule.id)
      if (cyclic) {
        ElMessage.error('检测到循环依赖：该规则会导致字段间相互触发，请调整')
        return
      }
    }
    try {
      await updateFieldLinkageRule({ ...rule, enabled })
      rule.enabled = enabled
    } catch (error: any) {
      ElMessage.error(error.message || '切换状态失败')
    }
  }

  /** 删除规则 */
  async function removeRule(rule: FieldLinkageRule) {
    try {
      await ElMessageBox.confirm(`确定删除规则「${rule.name}」吗？`, '提示', { type: 'warning' })
    } catch {
      return
    }
    try {
      await deleteFieldLinkageRule(rule.id!)
      ElMessage.success('已删除')
      await loadRules()
    } catch (error: any) {
      ElMessage.error(error.message || '删除失败')
    }
  }

  /** 生成规则可读摘要：动作 目标字段 ← 逻辑(条件…) */
  function ruleSummary(rule: FieldLinkageRule) {
    const actionLabel = LINKAGE_ACTION_OPTIONS.find((a) => a.value === rule.action)?.label || ''
    const target = fieldNameMap.value[rule.targetPlacementId] || '目标字段'
    const joiner = rule.logic === 'and' ? ' 且 ' : ' 或 '
    const conds = rule.conditions
      .map((c) => {
        const src = fieldNameMap.value[c.sourcePlacementId] || '字段'
        const op = LINKAGE_OPERATOR_OPTIONS.find((o) => o.value === c.operator)?.label || ''
        return needValue(c.operator) ? `${src} ${op} ${c.value}` : `${src} ${op}`
      })
      .join(joiner)
    // 动作标签自带「目标字段」占位（如「显示目标字段」），替换成真实字段名才读得通；
    // target 的兜底值同为「目标字段」，字段名解析不出时替换退化为无操作，摘要仍可读
    return `当 ${conds} 时，${actionLabel.replace('目标字段', target)}`
  }
</script>

<style lang="scss" scoped>
  .linkage-body {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .linkage-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;

    .head-tip {
      font-size: 12px;
      color: var(--el-text-color-secondary);
      line-height: 1.5;
    }
  }

  .rule-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  // 单条规则卡片
  .rule-card {
    padding: 12px 14px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
    background-color: var(--el-fill-color-blank);

    .rule-card-head {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 6px;

      .rule-name {
        font-weight: 600;
        font-size: 14px;
      }

      // 编辑/删除图标靠右
      .rule-edit {
        margin-left: auto;
        cursor: pointer;
        color: var(--el-text-color-secondary);

        &:hover {
          color: var(--el-color-primary);
        }
      }

      .rule-log {
        cursor: pointer;
        color: var(--el-text-color-secondary);

        &:hover {
          color: var(--el-color-primary);
        }
      }

      .rule-del {
        cursor: pointer;
        color: var(--el-text-color-secondary);

        &:hover {
          color: var(--el-color-danger);
        }
      }
    }

    .rule-summary {
      font-size: 13px;
      color: var(--el-text-color-regular);
      line-height: 1.5;
    }

    // 创建/更新时间：最弱的次要信息
    .rule-time {
      display: flex;
      gap: 16px;
      margin-top: 6px;
      font-size: 11px;
      color: var(--el-text-color-placeholder);
    }
  }

  // 编辑器：动作 + 目标字段并排
  .editor-row {
    display: flex;
    gap: 12px;

    .editor-col {
      flex: 1;
    }
  }

  .full {
    width: 100%;
  }

  // 条件列表
  .cond-list {
    display: flex;
    flex-direction: column;
    gap: 10px;

    .cond-item {
      display: flex;
      align-items: center;
      gap: 8px;

      .cond-field {
        flex: 1.2;
      }

      .cond-op {
        flex: 1;
      }

      .cond-val {
        flex: 1;
      }

      .cond-del {
        cursor: pointer;
        color: var(--el-text-color-secondary);

        &:hover {
          color: var(--el-color-danger);
        }
      }
    }
  }
</style>
