<!-- 证照到期提醒规则配置页：按证照类型设置提前提醒天数，到期待办派给证照创建人与负责人并在工作台体现 -->
<template>
  <div class="license-expiry-rule">
    <ElCard shadow="never" class="config-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">证照到期提醒规则</span>
          <!-- 整张规则表为一个日志实体，entityId 固定 1 -->
          <AuditLogButton v-if="can('audit-log')" entity-type="licenseExpiryRule" :entity-id="1" />
        </div>
      </template>
      <p class="rule-tip">
        证照有效期截止日前 N
        天起（已过期的也算），系统给证照创建人、负责人各派一条「到期预警」待办（同一人只派一条），在工作台待办中处理；同一张证照同一截止日每人只派一次，续期（改截止日）、更换负责人或删除证照后未处理的待办自动关闭。证照类型来自数据字典「证照类型」，在字典中新增的类型会自动出现在下表；修改即时生效
      </p>
      <ElTable
        v-loading="loading"
        :data="rules"
        row-key="itemId"
        default-expand-all
        class="rule-table"
      >
        <ElTableColumn label="证照类型" min-width="240">
          <template #default="{ row }">
            <span>{{ row.itemName }}</span>
            <ElTag v-if="row.status !== 1" size="small" type="info" class="disabled-tag"
              >已停用</ElTag
            >
          </template>
        </ElTableColumn>
        <ElTableColumn label="提醒方式" width="200" align="center">
          <template #default="{ row }">
            <ElSelect
              v-model="row.mode"
              style="width: 150px"
              :disabled="!can('edit')"
              @change="(v: LicenseExpiryMode) => onModeChange(row as LicenseExpiryRuleNode, v)"
            >
              <ElOption v-if="!row.isTop" label="沿用上级" value="inherit" />
              <ElOption label="提前提醒" value="remind" />
              <ElOption label="不提醒" value="off" />
            </ElSelect>
          </template>
        </ElTableColumn>
        <ElTableColumn label="提前天数" width="220" align="center">
          <template #default="{ row }">
            <template v-if="row.mode === 'remind'">
              <ElInputNumber
                v-model="row.advanceDays"
                :min="1"
                :max="365"
                :step="1"
                step-strictly
                controls-position="right"
                :disabled="!can('edit')"
                @change="scheduleSave(row as LicenseExpiryRuleNode, DAYS_SAVE_DELAY)"
              />
              <span class="unit-text">天</span>
            </template>
            <span v-else>-</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="实际生效" width="180" align="center">
          <template #default="{ row }">
            <span v-if="effectiveDays(row as LicenseExpiryRuleNode) !== null"
              >提前 {{ effectiveDays(row as LicenseExpiryRuleNode) }} 天</span
            >
            <span v-else class="muted-text">不提醒</span>
          </template>
        </ElTableColumn>
      </ElTable>
    </ElCard>
  </div>
</template>
<script setup lang="ts">
  // 证照到期提醒规则配置页：一行一个证照类型，改动即时生效；「实际生效」按沿用链路实时计算
  import { computed, ref, onMounted, onBeforeUnmount, onDeactivated } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getLicenseExpiryRules,
    saveLicenseExpiryRules,
    type LicenseExpiryMode,
    type LicenseExpiryRuleInput,
    type LicenseExpiryRuleNode
  } from '@/api/licenseExpiryRule'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { errorText } from '@/views/system-config/assign-rule/useRegionRuleSave'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'LicenseExpiryRule' })

  // 按钮权限：本页改动即自动保存，无保存权限时禁用行内选择与天数输入，避免改值触发保存后被接口拒绝
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:license-expiry-rule:${action}`)

  const rules = ref<LicenseExpiryRuleNode[]>([])
  const loading = ref(false)

  /** 提前天数改动的防抖时长：连点步进按钮只提交最后一次，避免每一步都留一条日志 */
  const DAYS_SAVE_DELAY = 500
  /** 各行最近一次已保存的规则：跳过无变化的提交，校验失败时回退 */
  const savedRules = new Map<number, LicenseExpiryRuleInput>()
  /** 各行待提交的防抖任务 */
  const pendingSaves = new Map<
    number,
    { timer: ReturnType<typeof setTimeout>; row: LicenseExpiryRuleNode }
  >()
  /** 提交队列：串行提交，保证后改的覆盖先改的 */
  let saveQueue: Promise<void> = Promise.resolve()

  /** 行 → 提交规则；非提前提醒时天数不提交 */
  function toInput(row: LicenseExpiryRuleNode): LicenseExpiryRuleInput {
    return {
      itemId: row.itemId,
      mode: row.mode,
      advanceDays: row.mode === 'remind' ? row.advanceDays : null
    }
  }

  /** 树形规则拍平（先序），供校验与提交 */
  function flatten(nodes: LicenseExpiryRuleNode[]): LicenseExpiryRuleNode[] {
    return nodes.flatMap((n) => [n, ...flatten(n.children || [])])
  }

  // itemId → 当前表格里的行对象：重新加载后旧行对象作废，据此丢弃排队中的过期提交
  const rowById = computed(() => new Map(flatten(rules.value).map((r) => [r.itemId, r] as const)))

  // 子 → 父映射：沿用上级时向上找生效规则
  const parentOf = computed(() => {
    const map = new Map<number, LicenseExpiryRuleNode>()
    const walk = (nodes: LicenseExpiryRuleNode[]) =>
      nodes.forEach((n) => {
        ;(n.children || []).forEach((c) => map.set(c.itemId, n))
        walk(n.children || [])
      })
    walk(rules.value)
    return map
  })

  /** 实际生效天数：沿用上级则逐级向上找，链路顶端仍是沿用按不提醒；与服务端解析口径一致 */
  function effectiveDays(row: LicenseExpiryRuleNode): number | null {
    let cur: LicenseExpiryRuleNode | undefined = row
    while (cur) {
      if (cur.mode === 'remind') return cur.advanceDays
      if (cur.mode === 'off') return null
      cur = parentOf.value.get(cur.itemId)
    }
    return null
  }

  /** 切换提醒方式即时生效；切到「提前提醒」时没有天数则给个起始值，免得空着被拦 */
  function onModeChange(row: LicenseExpiryRuleNode, mode: LicenseExpiryMode) {
    if (mode === 'remind' && !row.advanceDays) row.advanceDays = 30
    scheduleSave(row, 0)
  }

  /** 取消全部待提交任务（重新加载后行对象已替换，旧任务作废） */
  function clearPendingSaves() {
    pendingSaves.forEach(({ timer }) => clearTimeout(timer))
    pendingSaves.clear()
  }

  /** 加载规则树，并记下各行已保存的规则 */
  async function loadRules() {
    try {
      loading.value = true
      const { data } = await getLicenseExpiryRules()
      clearPendingSaves()
      rules.value = Array.isArray(data) ? data : []
      savedRules.clear()
      flatten(rules.value).forEach((r) => savedRules.set(r.itemId, toInput(r)))
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '获取规则配置失败'))
    } finally {
      loading.value = false
    }
  }

  /** 单行校验：一级不能沿用上级；提前提醒时天数须为 1-365 的整数（与服务端一致） */
  function validateRule(row: LicenseExpiryRuleNode): string | null {
    if (row.mode === 'inherit' && row.isTop) return `「${row.itemName}」是一级类型，没有上级可沿用`
    const days = row.advanceDays
    const validDays = typeof days === 'number' && Number.isInteger(days) && days >= 1 && days <= 365
    if (row.mode === 'remind' && !validDays) {
      return `请填写「${row.itemName}」1-365 之间的提前天数`
    }
    return null
  }

  /** 校验不通过时把该行恢复为已保存的规则 */
  function revertRow(row: LicenseExpiryRuleNode) {
    const saved = savedRules.get(row.itemId)
    if (!saved) return
    row.mode = saved.mode
    row.advanceDays = saved.advanceDays
  }

  /**
   * 安排一行的即时保存：同一行在延迟内再次改动只提交最后一次
   * @param row 改动的行
   * @param delay 延迟毫秒数；切换提醒方式传 0
   */
  function scheduleSave(row: LicenseExpiryRuleNode, delay: number) {
    const pending = pendingSaves.get(row.itemId)
    if (pending) clearTimeout(pending.timer)
    const timer = setTimeout(() => enqueueSave(row), delay)
    pendingSaves.set(row.itemId, { timer, row })
  }

  /** 放入提交队列，串行执行 */
  function enqueueSave(row: LicenseExpiryRuleNode) {
    pendingSaves.delete(row.itemId)
    // 兜底吞掉异常，避免某次提交意外抛错后队列断链
    saveQueue = saveQueue.then(() => saveRow(row)).catch(() => undefined)
  }

  /** 离开页面时立即提交还在防抖中的改动，避免丢失 */
  function flushPendingSaves() {
    pendingSaves.forEach(({ timer, row }) => {
      clearTimeout(timer)
      enqueueSave(row)
    })
  }

  /**
   * 保存一行：先读最新已保存规则，只替换本行后整表提交，不覆盖他人刚保存的其他行
   * 失败时重新加载，页面回到服务端状态
   */
  async function saveRow(row: LicenseExpiryRuleNode) {
    // 行对象已不在当前表格（期间重新加载过），放弃这次提交，避免把过期改动写回服务端
    if (rowById.value.get(row.itemId) !== row) return
    const input = toInput(row)
    const saved = savedRules.get(row.itemId)
    if (saved && saved.mode === input.mode && saved.advanceDays === input.advanceDays) return
    const errMsg = validateRule(row)
    if (errMsg) {
      ElMessage.warning(errMsg)
      revertRow(row)
      return
    }
    try {
      const { data } = await getLicenseExpiryRules()
      const latest = flatten(Array.isArray(data) ? data : [])
      if (!latest.some((r) => r.itemId === row.itemId))
        throw new Error('证照类型不存在，请刷新后重试')
      await saveLicenseExpiryRules(
        latest.map((r) => (r.itemId === row.itemId ? input : toInput(r)))
      )
      savedRules.set(row.itemId, input)
      ElMessage.success(`「${row.itemName}」已生效`)
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '保存失败'))
      // 先退回本地已保存的值，重新加载也失败时界面仍与服务端一致
      revertRow(row)
      await loadRules()
    }
  }

  onMounted(loadRules)
  onBeforeUnmount(flushPendingSaves)
  // 页面被缓存时离开不会卸载，同样立即提交防抖中的改动
  onDeactivated(flushPendingSaves)
</script>

<style lang="scss" scoped>
  .license-expiry-rule {
    height: 100%;
    overflow: auto;

    .config-card {
      border: none !important;
      border-radius: 12px;
      box-shadow: none !important;

      // 标题栏：标题居左、操作日志入口居右
      .card-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .card-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    // 规则说明提示文字
    .rule-tip {
      margin: 0 0 16px;
      font-size: 12px;
      line-height: 1.6;
      color: var(--el-text-color-secondary);
    }

    .disabled-tag {
      margin-left: 8px;
    }

    // 天数单位文字，紧随数字输入框
    .unit-text {
      margin-left: 8px;
      color: var(--el-text-color-regular);
    }

    .muted-text {
      color: var(--el-text-color-secondary);
    }
  }
</style>
