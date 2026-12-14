<!-- 线索分配规则卡片：加载配置与人员，组装概览条、地域组表格与抽屉；每次改动确认后立即保存。 -->
<template>
  <section v-loading="configLoading" class="rule-panel" :aria-label="title">
    <div class="rule-body">
      <div v-show="!tableToolbar" ref="fallbackToolbar" class="fallback-toolbar"></div>
      <Teleport v-if="fallbackToolbar" :to="tableToolbar || fallbackToolbar">
        <div class="op-actions rule-actions">
          <ElButton
            v-if="allow('export')"
            :icon="Document"
            :loading="exporting"
            :disabled="!configReady || !userOptionsReady || isBusy"
            @click="handleExport"
          >
            导出 Excel
          </ElButton>
          <ElButton
            v-if="allow('import')"
            :icon="Upload"
            :disabled="!configReady || !userOptionsReady || isBusy || exporting"
            @click="importVisible = true"
          >
            批量导入
          </ElButton>
          <slot name="audit-action" />
          <ElButton
            v-if="allow('add')"
            type="primary"
            :icon="Plus"
            :disabled="!tableToolbar || !canEdit"
            @click="openEditor(undefined)"
          >
            新增地域组
          </ElButton>
        </div>
      </Teleport>
      <DynamicFormRuntime
        v-if="configReady"
        v-show="!formLoadFailed"
        ref="formRef"
        menu="system_config"
        sub-page="sys_assign_rule"
        sub-module="rule_basic"
        class="rule-form"
        label-width="0px"
        :inert="!formReady || isLocked || undefined"
        @loaded="handleFieldsLoaded"
        @load-error="handleFieldLoadError"
      >
        <template #label:enabled><span class="slot-label" aria-hidden="true"> </span></template>
        <template #label:regionAssignments>
          <span class="slot-label" aria-hidden="true"> </span>
        </template>
        <template #label:remark><span class="slot-label" aria-hidden="true"> </span></template>
        <template #field:enabled="{ value, row }">
          <div class="rule-overview">
            <label class="rule-switch">
              <ElSwitch
                :model-value="Boolean(value)"
                :aria-label="row.dictName"
                :loading="saving"
                :disabled="!formReady || !userOptionsReady || isLocked || !allow('enable')"
                :before-change="confirmToggle"
              />
              {{ row.dictName }}
            </label>
            <span class="rule-hint">{{ summary }}</span>
            <ElTooltip
              :content="tip"
              placement="bottom-start"
              :popper-style="{ maxWidth: '420px' }"
            >
              <ElIcon class="rule-tip" tabindex="0" aria-label="适用范围说明">
                <InfoFilled />
              </ElIcon>
            </ElTooltip>
          </div>
        </template>
        <template #field:remark="{ row }">
          <RuleRemarkEditor
            :value="config.remark"
            :label="row.dictName"
            :placeholder="row.placeholder || '补充说明分配规则'"
            :max-length="row.validation?.maxLength ?? 200"
            :disabled="!formReady || isBusy || !allow('edit')"
            :save="saveRemark"
            @cancel="cancelRemark"
          />
        </template>
        <template #field:regionAssignments="{ row }">
          <RegionAssignmentTable
            :title="row.dictName"
            :rows="config.regionAssignments"
            :users="userOptions"
            :can-edit="canEdit"
            :can-update="allow('edit')"
            :can-remove="allow('delete')"
            @edit="openEditor"
            @remove="removeAssignment"
          >
            <template #toolbar><div ref="tableToolbar"></div></template>
          </RegionAssignmentTable>
        </template>
      </DynamicFormRuntime>
      <ElEmpty v-else-if="!configLoading" description="规则配置加载失败">
        <ElButton @click="loadConfig">重新加载</ElButton>
      </ElEmpty>
      <ElEmpty v-if="formLoadFailed" description="规则字段加载失败">
        <ElButton type="primary" plain @click="retryFields">重新加载字段</ElButton>
      </ElEmpty>
    </div>
    <RegionAssignmentDrawer
      v-model="editorVisible"
      :assignment="editorTarget"
      :occupied="editorOccupied"
      :users="userOptions"
      :saved-rows="config.regionAssignments"
      :save="saveAssignment"
    />
    <ImportDialog
      v-model="importVisible"
      :object-name="title"
      :fields="REGION_ASSIGNMENT_FIELDS"
      :notice="REGION_ASSIGNMENT_NOTICE"
      :preload="preloadImport"
      :enrich="validateImportRow"
      :submit-row="submitImportRow"
      :batch-size="1"
    />
  </section>
</template>

<script setup lang="ts">
  import {
    h,
    ref,
    reactive,
    computed,
    shallowRef,
    onMounted,
    onActivated,
    onDeactivated
  } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Document, InfoFilled, Plus, Upload } from '@element-plus/icons-vue'
  import type { ClueAssignConfig, ClueRegionAssignment } from '@/api/clue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import { useExcelExport } from '@/composables/useExcelExport'
  import { formatRegionPath } from '@/utils/constants/chinaRegion'
  import RegionAssignmentDrawer from './RegionAssignmentDrawer.vue'
  import RegionAssignmentTable from './RegionAssignmentTable.vue'
  import RuleRemarkEditor from './RuleRemarkEditor.vue'
  import { listInactiveAssignments, validateAssignmentRowsUsers } from '../regionAssignmentDraft'
  import {
    REGION_ASSIGNMENT_FIELDS,
    REGION_ASSIGNMENT_NOTICE,
    buildRegionAssignmentExportRows,
    isRegionConflict,
    mergeRegionAssignment,
    resolveRegionAssignmentRow,
    type RegionAssignmentUser
  } from '../regionAssignmentExcel'
  import {
    cloneRuleConfig,
    copyRuleConfigInto,
    errorText,
    upsertAssignment,
    useRegionRuleSave,
    withoutAssignment
  } from '../useRegionRuleSave'

  const props = defineProps<{
    /** 卡片标题 */
    title: string
    /** 当前规则的命中条件和未匹配去向，显示在开关右侧 */
    summary: string
    /** 适用范围的长说明，收进 ⓘ 提示 */
    tip: string
    /** 市场人员选项由父组件统一加载后传入，避免重复请求 */
    userOptions: RegionAssignmentUser[]
    userOptionsReady: boolean
    /** 读取配置接口 */
    loadApi: () => Promise<{ data: ClueAssignConfig }>
    /** 保存配置接口 */
    saveApi: (data: ClueAssignConfig) => Promise<unknown>
    /** 按钮权限判断，由父页按权限码传入；未传时按无权限处理 */
    canAction?: (action: string) => boolean
  }>()

  const allow = (action: string) => props.canAction?.(action) ?? false

  // 页面展示的始终是最近一次读取或保存成功的配置，没有本地草稿
  const config = reactive<ClueAssignConfig>(cloneRuleConfig())
  const configLoading = ref(false)
  const configReady = ref(false)
  const formReady = ref(false)
  const formLoadFailed = ref(false)
  const formRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const fallbackToolbar = ref<HTMLElement>()
  const tableToolbar = ref<HTMLElement>()
  const editorVisible = ref(false)
  // 被编辑的地域组；为空表示新增
  const editorTarget = shallowRef<ClueRegionAssignment>()
  const editorOccupied = computed(() =>
    config.regionAssignments
      .filter((row) => row !== editorTarget.value)
      .flatMap((row) => row.regionPaths)
  )
  const importVisible = ref(false)

  const { saving, saveChange } = useRegionRuleSave({
    loadApi: () => props.loadApi(),
    saveApi: (data) => props.saveApi(data),
    users: () => props.userOptions,
    usersReady: () => props.userOptionsReady
  })
  const isLocked = computed(() => configLoading.value || saving.value)
  const isBusy = computed(() => isLocked.value || importVisible.value || editorVisible.value)
  // 停用只表示不参与自动分配，地域组在停用状态下仍可增删改
  const canEdit = computed(() => props.userOptionsReady && !isBusy.value)

  /** 用保存成功（或刚读取）的配置刷新页面与表单模型 */
  function applySaved(next: ClueAssignConfig) {
    copyRuleConfigInto(config, next)
    formRef.value?.setModel({ ...config })
  }

  /** 加载分配规则配置 */
  async function loadConfig() {
    configLoading.value = true
    try {
      const { data } = await props.loadApi()
      applySaved(cloneRuleConfig(data))
      configReady.value = true
    } catch (error: unknown) {
      ElMessage.error(errorText(error, `获取${props.title}失败`))
    } finally {
      configLoading.value = false
    }
  }

  function handleFieldsLoaded() {
    formRef.value?.setModel({ ...config })
    formLoadFailed.value = false
    formReady.value = true
  }

  function handleFieldLoadError() {
    formReady.value = false
    formLoadFailed.value = true
  }

  function retryFields() {
    if (!formRef.value) return
    formReady.value = false
    formLoadFailed.value = false
    void formRef.value.reload()
  }

  /** 涉及停用或已删除人员时先确认；返回是否继续保存 */
  async function confirmInactive(rows: ClueRegionAssignment[]): Promise<boolean> {
    const inactive = listInactiveAssignments(rows, props.userOptions)
    if (!inactive.length) return true
    try {
      await ElMessageBox.confirm(
        h('div', [
          h('p', '以下人员已停用或已删除，分配时会自动跳过，建议移除：'),
          ...inactive.map((item) =>
            h(
              'p',
              item.noActive
                ? `${item.region}：${item.names.join('、')}。该组已无可用人员，这些地域的线索将转入公海池，不会转给上级地域的人员`
                : `${item.region}：${item.names.join('、')}`
            )
          ),
          h('p', '仍要保存吗？')
        ]),
        '存在已停用人员',
        { type: 'warning', confirmButtonText: '仍然保存', cancelButtonText: '返回修改' }
      )
      return true
    } catch {
      return false
    }
  }

  function openEditor(row: ClueRegionAssignment | undefined) {
    if (!canEdit.value || !allow(row ? 'edit' : 'add')) return
    editorTarget.value = row
    editorVisible.value = true
  }

  /** 抽屉确定：读最新配置后替换或追加这一组。返回 false 表示用户取消；失败抛错，由抽屉展示 */
  async function saveAssignment(assignment: ClueRegionAssignment): Promise<boolean> {
    if (!(await confirmInactive([assignment]))) return false
    const original = editorTarget.value
    const next = await saveChange((latest) => ({
      ...latest,
      regionAssignments: upsertAssignment(latest.regionAssignments, original, assignment)
    }))
    applySaved(next)
    ElMessage.success('已保存')
    return true
  }

  async function removeAssignment(row: ClueRegionAssignment) {
    if (!canEdit.value || !allow('delete')) return
    if (config.enabled && config.regionAssignments.length <= 1) {
      ElMessage.warning('启用自动分配时至少保留一个地域组')
      return
    }
    try {
      await ElMessageBox.confirm('删除该地域组？删除后立即生效。', '删除地域组', {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    try {
      const next = await saveChange((latest) => ({
        ...latest,
        regionAssignments: withoutAssignment(latest.regionAssignments, row)
      }))
      applySaved(next)
      ElMessage.success('已删除')
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '删除失败'))
    }
  }

  /**
   * 开关的 before-change：二次确认并保存成功后由 applySaved 刷新开关状态。
   * 始终返回 false，不让开关再自行翻转一次（保存后模型已是新值，再翻转会回到旧值）。
   */
  async function confirmToggle(): Promise<boolean> {
    await toggleEnabled(!config.enabled)
    return false
  }

  /** 开关受控：二次确认并保存成功后才改变状态，取消或失败保持原状 */
  async function toggleEnabled(enabled: boolean) {
    if (isLocked.value || enabled === config.enabled || !allow('enable')) return
    try {
      await ElMessageBox.confirm(
        enabled
          ? '启用后新线索将按地域组自动分配。'
          : '停用后，审核有效的爬虫线索及合同到期、投标未中标线索将进入公海池；开启按市场人员分配的线索仍分给市场人员，手工录入、批量导入的线索仍归当前登录人。',
        enabled ? '启用自动分配' : '停用自动分配',
        { type: 'warning', confirmButtonText: enabled ? '启用' : '停用', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    try {
      // 停用只改开关、不动地域组，不做地域校验，避免已存数据不合规时无法紧急停用；启用时照常校验
      const next = await saveChange((latest) => ({ ...latest, enabled }), {
        checkRegions: enabled
      })
      applySaved(next)
      ElMessage.success(enabled ? '已启用' : '已停用')
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '保存失败'))
    }
  }

  /** 规则说明：先过字段校验（如超长），再只提交 remark */
  async function saveRemark(text: string): Promise<boolean> {
    if (!formRef.value) return false
    formRef.value.setField('remark', text)
    if (!(await formRef.value.validate())) return false
    try {
      const next = await saveChange((latest) => ({ ...latest, remark: text }), {
        checkRegions: false
      })
      applySaved(next)
      ElMessage.success('已保存')
      return true
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '保存失败'))
      return false
    }
  }

  // 取消编辑时把表单模型恢复为已保存的说明，清掉校验残留
  function cancelRemark() {
    formRef.value?.setField('remark', config.remark)
    formRef.value?.clearValidate()
  }

  let savedRowsForPreview: ClueRegionAssignment[] = []
  let importedPaths: string[][] = []

  const { exporting, handleExport } = useExcelExport({
    columns: REGION_ASSIGNMENT_FIELDS.map(({ prop, label }) => ({ prop, label })),
    fileName: () => `${props.title}地域人员配置`,
    mainSheetName: '地域人员配置',
    fetchAll: async () => {
      const { data } = await props.loadApi()
      return buildRegionAssignmentExportRows(data.regionAssignments ?? [], props.userOptions)
    }
  })

  async function preloadImport() {
    if (!props.userOptions.length) throw new Error('暂无可用于配置分配规则的人员')
    const { data } = await props.loadApi()
    savedRowsForPreview = data.regionAssignments ?? []
    importedPaths = []
  }

  function validateImportRow(payload: Record<string, unknown>): string[] {
    try {
      const assignment = resolveRegionAssignmentRow(
        String(payload.regions ?? ''),
        String(payload.assignees ?? ''),
        props.userOptions,
        String(payload.employeeCodes ?? '')
      )
      const conflict = assignment.regionPaths.find((path) => isRegionConflict(path, importedPaths))
      if (conflict) return [`「地域」在文件中重复或重叠：「${formatRegionPath(conflict)}」`]
      mergeRegionAssignment(savedRowsForPreview, assignment)
      // 预览阶段就校验人员状态：新加入的停用或不存在人员当行报错，不拖到提交时才失败
      const userError = validateAssignmentRowsUsers(
        [assignment],
        props.userOptions,
        savedRowsForPreview
      )
      if (userError) return [userError]
      importedPaths.push(...assignment.regionPaths)
      payload.assignment = assignment
      return []
    } catch (error: unknown) {
      return [errorText(error, '地域人员配置校验失败')]
    }
  }

  // 导入逐行串行提交，每行都基于最新已保存配置合并，与单项即时保存同一入口
  async function submitImportRow(payload: Record<string, unknown>) {
    const next = await saveChange(
      (latest) => ({
        ...latest,
        regionAssignments: mergeRegionAssignment(
          latest.regionAssignments,
          payload.assignment as ClueRegionAssignment
        )
      }),
      { checkRegions: false }
    )
    applySaved(next)
  }

  onMounted(loadConfig)
  let wasDeactivated = false
  // 重新激活时刷新配置，避免显示切走期间他人改过的旧数据；
  // 首次挂载由 onMounted 加载；加载、保存、抽屉或导入进行中时不打断（也避免抽屉打开期间行对象被替换）
  onActivated(() => {
    if (!wasDeactivated || isBusy.value) return
    const hadConfig = configReady.value
    void loadConfig()
    if (hadConfig) retryFields()
  })
  onDeactivated(() => {
    wasDeactivated = true
  })
</script>

<style lang="scss" scoped src="./RegionAssignRuleCard.scss"></style>
