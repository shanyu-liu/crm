<!-- 客户基本信息编辑表单：新增/编辑共用。基本信息区由「页面字段编排」配置驱动渲染，
     枚举选项由引擎按字段 enumCode 从枚举字典拉取、特殊字段（部门/客户经理/上级客户）经字段插槽自定义；
     客户需求信息为固定分区。通过 ref 暴露 submit()，对外契约不变。 -->
<template>
  <div class="customer-info-edit">
    <ElAlert
      v-if="mappingWarning"
      :title="mappingWarning"
      type="warning"
      :closable="false"
      show-icon
    />
    <CustomerOcrPrefill
      v-if="!editData && formReady"
      :current="recognitionModel"
      :date-availability="recognitionDate"
      @apply="applyRecognition"
    />
    <!-- 基本信息：配置驱动 -->
    <h3 class="form-section-title">基本信息</h3>
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="customer"
      sub-page="customer_detail"
      sub-module="basic_info"
      :label-width="FORM_LABEL_WIDTH"
      :hidden-codes="['approvalStatus']"
      :extra-trees="extraTrees"
      @field-change="onFieldChange"
      @loaded="onLoaded"
    >
      <!-- 所属部门：由客户经理自动带出，不允许手工修改 -->
      <template #field:departmentId>
        <ElInput
          :model-value="extra.departmentName"
          placeholder="选择客户经理后自动带出"
          readonly
        />
      </template>

      <!-- 客户经理：选择后自动带出所属部门 -->
      <template #field:ownerId="{ value, set }">
        <ElSelect
          fit-input-width
          :model-value="toIdValue(value)"
          placeholder="请选择客户经理"
          clearable
          filterable
          style="width: 100%"
          @update:model-value="onManagerChange($event, set)"
        >
          <ElOption v-for="m in managerOptions" :key="m.id" :label="m.name" :value="m.id" />
        </ElSelect>
      </template>

      <!-- 协同归属：主客户经理之外的人员/部门，多行增删；人员候选不按所属部门过滤 -->
      <template #field:assignees="{ value, set }">
        <CustomerAssigneesField
          :model-value="(value as CustomerAssignee[]) || []"
          :exclude-user-id="ownerId"
          @update:model-value="set"
        />
      </template>

      <!-- 交付负责人：从组织架构人员中多选 -->
      <template #field:deliveryOwnerIds="{ value, set }">
        <ElSelect
          :model-value="(value as number[]) || []"
          placeholder="请选择交付负责人"
          multiple
          filterable
          style="width: 100%"
          @update:model-value="set"
        >
          <ElOption
            v-for="user in deliveryOwnerOptions"
            :key="user.id"
            :label="user.name"
            :value="user.id"
          />
        </ElSelect>
      </template>

      <!-- 上级客户：客户树（排除自身及子树防环） -->
      <template #field:parentId="{ value, set }">
        <ElTreeSelect
          filterable
          :model-value="toIdValue(value)"
          :data="parentTreeOptions"
          :props="{ label: 'name' }"
          node-key="id"
          placeholder="请选择上级客户（可空）"
          clearable
          check-strictly
          :render-after-expand="false"
          style="width: 100%"
          @update:model-value="set($event ?? null)"
        />
      </template>
    </DynamicFormRuntime>

    <!-- 非国企补充信息：所属类别≠国企 时才出现，字段与顺序由 non_soe_info 编排决定。
         区块内子字段（附件/原因/举例）的显隐走引擎联动规则，不在页面写死 -->
    <template v-if="isNonSoe">
      <h3 class="form-section-title">非国企补充信息</h3>
      <DynamicFormRuntime
        ref="nonSoeRef"
        menu="customer"
        sub-page="customer_detail"
        sub-module="non_soe_info"
        :label-width="FORM_LABEL_WIDTH"
        @field-change="onNonSoeFieldChange"
        @loaded="onNonSoeLoaded"
      >
        <!-- 公司成立时间：精确到日，锁定字符串值格式（引擎默认控件不设 value-format，会回传 Date 对象） -->
        <template #field:establishDate="{ value, set }">
          <ElDatePicker
            :model-value="value as string"
            type="date"
            placeholder="请选择公司成立日期"
            value-format="YYYY-MM-DD"
            style="width: 100%"
            @update:model-value="set"
          />
        </template>

        <!-- 无欠税证明附件：引擎无 file 控件，走插槽复用客户附件组件 -->
        <template #field:taxClearanceFiles="{ value, set }">
          <CustomerAttachmentField
            :model-value="(value as Customer['attachments']) || []"
            tip="不满足成立五年条件、但成立两年以上的，提供无欠税证明并上传"
            @update:model-value="set"
          />
        </template>
      </DynamicFormRuntime>
    </template>

    <!-- 客户需求信息：固定分区（非配置字段）。字段/顺序/标签须与详情读的 customer_detail/demand_info
         编排（fieldPlacements cdField 1564-1568）保持一致，改一边记得改另一边 -->
    <h3 class="form-section-title">客户需求信息</h3>
    <ElForm :label-width="FORM_LABEL_WIDTH" class="demand-form">
      <ElFormItem label="人力资源服务业务需求">
        <ElInput
          v-model="demand.hrServiceDemand"
          type="textarea"
          :rows="3"
          placeholder="包括但不限于企业用工现状、已用人力资源服务机构情况、客户痛点和需求"
          maxlength="2000"
        />
      </ElFormItem>
      <ElFormItem label="资金预算情况">
        <ElInput
          v-model="demand.budgetInfo"
          type="textarea"
          :rows="3"
          placeholder="包括但不限于客户本年度人力资源服务预算框架情况、历史支付方式、垫资周期、支付能力和支付信誉"
          maxlength="2000"
        />
      </ElFormItem>
      <ElFormItem label="竞争情况">
        <ElInput
          v-model="demand.competitionInfo"
          type="textarea"
          :rows="3"
          placeholder="包括但不限于主要竞争对手、竞争对手与客户的关系"
          maxlength="2000"
        />
      </ElFormItem>
      <ElFormItem label="合作情况">
        <ElInput
          v-model="demand.cooperationInfo"
          type="textarea"
          :rows="3"
          placeholder="包括但不限于客户是否有常规合作偏好？我方可以跟哪些合作伙伴合作？"
          maxlength="2000"
        />
      </ElFormItem>
      <!-- 标签与详情 demand_info 编排（cdField 1568「附件」）一致 -->
      <ElFormItem label="附件">
        <CustomerAttachmentField v-model="demand.attachments" />
      </ElFormItem>
    </ElForm>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    addCustomer,
    updateCustomer,
    getCustomerTree,
    getCustomerDeptTree,
    getManagerOptions,
    pruneHiddenNonSoeFields,
    type Customer,
    type CustomerAssignee,
    type ManagerOption
  } from '@/api/customer'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { CUSTOMER_LABEL_WIDTH, isNonSoeCategory } from '../constants'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { TreeOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import {
    getCustomerPrefillRows,
    type CustomerRecognition,
    type DateAvailability,
    type PrefillKey
  } from '@/api/customerOcr'
  import CustomerOcrPrefill from './CustomerOcrPrefill.vue'
  import CustomerAttachmentField from './CustomerAttachmentField.vue'
  import CustomerAssigneesField from './CustomerAssigneesField.vue'
  import { getRegionMarketManagers, type RegionMarketManager } from '@/api/regionMarketManager'
  import { mergeMappedAssignees, resolveRegionMarketManagers } from '../regionMarketAssignees'
  import { customerRegionPath } from './customerRegion'

  defineOptions({ name: 'CustomerInfoEdit' })

  const props = defineProps<{ editData?: Customer | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Customer): void }>()

  // 三个分区共用的标签列宽，与只读详情态同源（口径见 constants.ts 的 CUSTOMER_LABEL_WIDTH）
  const FORM_LABEL_WIDTH = CUSTOMER_LABEL_WIDTH

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const nonSoeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const formReady = ref(false)
  const submitting = ref(false)

  function applyRecognition(result: CustomerRecognition) {
    const runtime = runtimeRef.value
    if (!runtime) return
    for (const row of getCustomerPrefillRows(
      result,
      recognitionModel.value,
      recognitionDate.value
    )) {
      if (!row.fill) continue
      if (row.key === 'establishDate') {
        if (row.deferred) pendingOcrDate.value = row.value
        else onNonSoeOcrDate(row.value)
      } else {
        runtime.setField(row.key, row.value)
      }
    }
  }
  // 所属类别的本地镜像：区块显隐要随类别实时变化，而 getModel() 返回浅拷贝不具响应性，
  // 故由 onFieldChange / onLoaded 两处同步
  const category = ref('')
  // 非国企补充信息草稿：区块走 v-if，类别来回切换会重建运行时并清空 model，
  // 这里留一份缓存在 @loaded 时回填，避免用户填好的内容因误切类别丢失
  const nonSoeDraft = reactive<Record<string, unknown>>({})
  // 上级客户树（排除自身子树）、部门树（所属部门）、部门 id→name、客户经理候选
  const parentTreeOptions = ref<Customer[]>([])
  const deptTreeOptions = ref<TreeOption[]>([])
  const deptFlatMap = ref<Map<number, string>>(new Map())
  const managerOptions = ref<ManagerOption[]>([])
  const deliveryOwnerOptions = ref<ManagerOption[]>([])
  const regionMappings = ref<RegionMarketManager[]>([])
  const regionMappingsLoadFailed = ref(false)
  const mappingWarning = ref('')
  // 主客户经理镜像：协同归属的人员候选要实时排除他（getModel() 不具响应性）
  const ownerId = ref<number | null>(null)
  // 附加键：随 model 提交但不由配置字段录入（名称回显、附件、需求信息）
  const extra = reactive({
    departmentName: '',
    ownerName: ''
  })
  // 客户需求信息（固定分区，非配置字段）
  const demand = reactive({
    hrServiceDemand: '',
    budgetInfo: '',
    competitionInfo: '',
    cooperationInfo: '',
    attachments: [] as Customer['attachments']
  })

  // 枚举下拉（状态/来源/等级/类别/类型/行业线/无欠税证明/是否承接过国企项目）不再页面注入：
  // 字段定义已配 enumCode，DynamicFormRuntime 按枚举字典拉启用项，值类型由字典 valueType 决定
  // 无引擎树数据源注入（部门/客户经理/上级客户均走插槽自定义控件）
  const extraTrees = computed(() => ({}))
  // 是否需要补充非国企信息：已选所属类别且不是国企（未选类别时不出现）
  const isNonSoe = computed(() => isNonSoeCategory(category.value))
  const pendingOcrDate = ref('')
  const recognitionModel = computed(() => {
    const current: Partial<Record<PrefillKey, unknown>> = {}
    const form = runtimeRef.value
    const model = form?.getModel() ?? {}
    for (const key of ['name', 'taxNumber', 'address'] as const) {
      if (form?.isFieldEditable(key)) current[key] = model[key]
    }
    if (!category.value || nonSoeRef.value?.isFieldEditable('establishDate')) {
      current.establishDate = nonSoeDraft.establishDate || pendingOcrDate.value
    }
    return current
  })
  const recognitionDate = computed<DateAvailability>(() =>
    !category.value ? 'pending' : isNonSoe.value ? 'visible' : 'hidden'
  )

  /**
   * 把字段插槽回传的 unknown 标注成 id 值类型（部门/客户经理/上级客户三个插槽共用）
   *
   * 只做类型断言、不做运行时收窄：原本模板里写的就是 `value as number | null`，
   * 断言在运行时是空操作，若在这里改成 `typeof value === 'number' ? value : undefined`
   * 就会把 null 悄悄变成 undefined，属于行为变更。
   *
   * 之所以要绕到 script 里：联合类型的竖线在模板表达式中会被 vue/no-deprecated-filter
   * 当成 Vue 2 的过滤器管道符报错，而加括号规避又被 prettier 的「去多余括号」判为错——
   * 两条规则互相否决，模板里没有两全的写法。
   */
  function toIdValue(value: unknown) {
    return value as number | undefined
  }

  /** 客户经理选择变化：同步客户经理姓名及其所属部门 */
  function onManagerChange(val: number | undefined, set: (v: unknown) => void) {
    set(val)
    const manager = managerOptions.value.find((m) => m.id === val)
    extra.ownerName = manager?.name || ''
    ownerId.value = val ?? null
    const departmentId = manager?.departmentId ?? null
    runtimeRef.value?.setField('departmentId', departmentId)
    extra.departmentName = departmentId != null ? deptFlatMap.value.get(departmentId) || '' : ''
    refreshRegionMapping()
  }

  /** 字段值变化联动：所属类别变化时同步镜像，地区变化时刷新区域归属 */
  function onFieldChange(dictCode: string, value: unknown) {
    if (dictCode === 'category') {
      category.value = (value as string) || ''
    }
    if (dictCode === 'region') refreshRegionMapping(value as string[])
  }

  function refreshRegionMapping(region?: string[]) {
    const selected = region || (runtimeRef.value?.getValue('region') as string[] | undefined) || []
    const mapped = resolveRegionMarketManagers(regionMappings.value, selected)
    const owner = ownerId.value
    mappingWarning.value =
      mapped.length && owner && !mapped.some((item) => item.managerId === owner)
        ? `该客户所在地对应的市场人员为${mapped
            .map((item) => item.managerName)
            .filter(Boolean)
            .join('、')}，当前客户经理与区域配置不一致；仍可保存。`
        : ''
    // 读值用 getValue：协同归属若被字段权限设为只读，getModel 会剔除它，合并时会丢掉已有协同人
    const rt = runtimeRef.value
    if (rt)
      rt.setField(
        'assignees',
        mergeMappedAssignees(
          (rt.getValue('assignees') as CustomerAssignee[]) || [],
          mapped.map((item) => item.managerId),
          owner
        )
      )
  }

  /** 清空某个非国企字段：草稿与运行时 model 同步置空 */
  function clearNonSoeField(dictCode: string, emptyValue: unknown) {
    nonSoeDraft[dictCode] = emptyValue
    nonSoeRef.value?.setField(dictCode, emptyValue)
  }

  /**
   * 非国企补充信息字段变化：写入草稿，并清空被联动隐藏的互斥字段
   *
   * 联动规则只屏渲染不屏 model：选「有」填了附件再改成「无」，附件值仍会提交，
   * 而只读详情态不做联动过滤，会出现「无欠税证明: 无」与附件并列的矛盾展示
   */
  function onNonSoeFieldChange(dictCode: string, value: unknown) {
    nonSoeDraft[dictCode] = value
    if (dictCode === 'taxClearanceStatus') {
      // 清空下拉（value 既不是「有」也不是「无」）时两项都隐藏，故两项都清
      if (value !== '有') clearNonSoeField('taxClearanceFiles', [])
      if (value !== '无') clearNonSoeField('taxClearanceReason', '')
    }
    // 举例与甲方客户名称同受「是否承接过国企项目=是」控制，隐藏时成对清空
    if (dictCode === 'soeProjectExperience' && value !== '是') {
      clearNonSoeField('soeProjectExample', '')
      clearNonSoeField('clientPartyAName', '')
    }
  }

  /** 非国企补充信息配置加载完成：用草稿回填（含编辑态回填与切换类别后的恢复） */
  function onNonSoeLoaded() {
    nonSoeRef.value?.setModel({ ...nonSoeDraft })
    if (
      pendingOcrDate.value &&
      !nonSoeDraft.establishDate &&
      nonSoeRef.value?.isFieldEditable('establishDate')
    ) {
      onNonSoeOcrDate(pendingOcrDate.value)
    }
    pendingOcrDate.value = ''
  }

  function onNonSoeOcrDate(value: string) {
    nonSoeDraft.establishDate = value
    nonSoeRef.value?.setField('establishDate', value)
  }

  /** 递归展平部门树，建立 id → name 映射 */
  function flattenDept(nodes: any[], map: Map<number, string>) {
    nodes.forEach((n) => {
      map.set(n.id, n.name)
      if (n.children?.length) flattenDept(n.children, map)
    })
  }

  /** 排除指定客户及其子树，用于上级客户可选项（防止选自身或后代造成环） */
  function excludeSubtree(tree: Customer[], excludeId?: number): Customer[] {
    if (!excludeId) return tree
    return tree
      .filter((node) => node.id !== excludeId)
      .map((node) => ({
        ...node,
        children: node.children ? excludeSubtree(node.children, excludeId) : []
      }))
  }

  /** 加载客户经理候选（按部门筛选） */
  async function loadManagers(departmentId?: number) {
    try {
      managerOptions.value = await fetchAllPages((p) => getManagerOptions(departmentId, p))
    } catch {
      managerOptions.value = []
    }
  }

  async function loadDeliveryOwners() {
    try {
      deliveryOwnerOptions.value = await fetchAllPages((p) => getManagerOptions(undefined, p))
    } catch {
      deliveryOwnerOptions.value = []
    }
  }

  /** 加载上级客户树 + 部门树（独立于配置加载） */
  async function loadBaseData() {
    try {
      const [treeRes, deptRes] = await Promise.all([getCustomerTree(), getCustomerDeptTree()])
      parentTreeOptions.value = excludeSubtree(treeRes.data || [], props.editData?.id)
      deptTreeOptions.value = deptRes.data || []
      const map = new Map<number, string>()
      flattenDept(deptTreeOptions.value, map)
      deptFlatMap.value = map
    } catch (error: any) {
      ElMessage.warning(error.message || '基础数据加载失败')
    }
  }

  /** 运行时配置加载完成：回填 editData → model/extra/demand，或为新增设默认值 */
  async function onLoaded() {
    try {
      regionMappings.value = await fetchAllPages((page) => getRegionMarketManagers(page))
      regionMappingsLoadFailed.value = false
    } catch (error: any) {
      regionMappings.value = []
      regionMappingsLoadFailed.value = true
      ElMessage.warning(error?.message || '区域人员映射加载失败，本应归属人提示可能不准确')
    }
    const d = props.editData
    if (d) {
      runtimeRef.value?.setModel({
        customerStatus: d.customerStatus,
        category: d.category,
        name: d.name,
        shortName: d.shortName,
        taxNumber: d.taxNumber,
        customerType: d.customerType,
        industryLine: d.industryLine,
        region: customerRegionPath(d.province, d.city),
        address: d.address,
        departmentId: d.departmentId,
        ownerId: d.ownerId,
        deliveryOwnerIds: d.deliveryOwnerIds || [],
        // 只回填 type+id：名称由服务端实时反查，提交时带回旧名称没有意义
        assignees: (d.assignees || []).map((a) => ({ type: a.type, id: a.id })),
        customerGrade: d.customerGrade,
        source: d.source,
        parentId: d.parentId,
        remark: d.remark
      })
      category.value = d.category || ''
      ownerId.value = d.ownerId ?? null
      await loadDeliveryOwners()
      // 非国企补充信息回填走草稿：区块由 isNonSoe 控制挂载时机，此刻 nonSoeRef 可能还不存在，
      // 真正写进 model 由区块自身的 @loaded 完成
      const loadedNonSoe = {
        establishDate: d.establishDate || '',
        taxClearanceStatus: d.taxClearanceStatus || '',
        taxClearanceFiles: Array.isArray(d.taxClearanceFiles) ? [...d.taxClearanceFiles] : [],
        taxClearanceReason: d.taxClearanceReason || '',
        soeProjectExperience: d.soeProjectExperience || '',
        soeProjectExample: d.soeProjectExample || '',
        clientPartyAName: d.clientPartyAName || ''
      }
      // 回填时先剔掉被联动隐藏的字段值：清空原先只挂在 change 事件上，
      // 打开一条已有矛盾数据的记录（如经验=否 却带着甲方客户名称）时那个字段不渲染，
      // 用户不碰源字段直接保存，getModel() 的全量 model 会把矛盾值原样写回去
      Object.assign(nonSoeDraft, loadedNonSoe, pruneHiddenNonSoeFields(loadedNonSoe))
      extra.departmentName = d.departmentName || ''
      extra.ownerName = d.ownerName || ''
      Object.assign(demand, {
        hrServiceDemand: d.hrServiceDemand,
        budgetInfo: d.budgetInfo,
        competitionInfo: d.competitionInfo,
        cooperationInfo: d.cooperationInfo,
        attachments: Array.isArray(d.attachments) ? [...d.attachments] : []
      })
      await loadManagers()
      refreshRegionMapping([d.province, d.city])
      const manager = managerOptions.value.find((m) => m.id === d.ownerId)
      const departmentId = manager?.departmentId ?? d.departmentId ?? null
      runtimeRef.value?.setField('departmentId', departmentId)
      extra.departmentName =
        departmentId != null ? deptFlatMap.value.get(departmentId) || d.departmentName || '' : ''
    } else {
      // 新增默认：潜在客户 + 等级 C（与原表单一致）
      runtimeRef.value?.setModel({ customerStatus: 1, customerGrade: 'C', assignees: [] })
      category.value = ''
      ownerId.value = null
      await loadManagers()
      await loadDeliveryOwners()
      refreshRegionMapping()
      formReady.value = true
    }
  }

  /** 提交表单：由父级通过 ref 调用（新增/编辑均须审批，审批人由服务端取默认值），成功返回 true */
  async function submit(): Promise<boolean> {
    if (regionMappingsLoadFailed.value) {
      ElMessage.warning('区域人员映射加载失败，请刷新后重试，避免遗漏本应归属人')
      return false
    }
    const valid = await runtimeRef.value?.validate()
    if (!valid) return false
    // 非国企区块存在时一并校验（字段均非必填，此处拦的是长度上限）
    if (isNonSoe.value) {
      const nonSoeValid = await nonSoeRef.value?.validate()
      if (!nonSoeValid) return false
    }
    try {
      submitting.value = true
      const model = runtimeRef.value?.getModel() || {}
      // region 数组拆回 province/city，剔除仅表单用的 region 字段
      delete model.approvalStatus
      const { region, assignees, ...rest } = model
      const regionArr = (region as string[]) || []
      const mapped = resolveRegionMarketManagers(regionMappings.value, regionArr)
      const finalAssignees = mergeMappedAssignees(
        ((assignees as CustomerAssignee[]) || []).filter((a) => a.id > 0),
        mapped.map((item) => item.managerId),
        Number(rest.ownerId) || null
      )
      const payload: any = {
        ...rest,
        // 未选对象的空行不提交
        assignees: finalAssignees,
        ...extra,
        ...demand,
        // 类别=国企 时不提交这批键，由服务端按类别清空（口径见 mock resolveNonSoeInfo）
        ...(isNonSoe.value ? nonSoeRef.value?.getModel() || {} : {}),
        province: regionArr[0] || '',
        city: regionArr[1] || ''
      }
      let saved: Customer
      if (props.editData?.id) {
        // 编辑转待生效变更：原记录审批通过前不变，故 saved 只是本次提交内容
        const { data } = await updateCustomer({ ...payload, id: props.editData.id })
        saved = { ...payload, id: props.editData.id } as Customer
        ElMessage.success(data?.pending ? '已提交变更审批，审批通过后生效' : '未修改任何内容')
      } else {
        const { data } = await addCustomer(payload)
        saved = data && typeof data === 'object' ? data : (payload as Customer)
        ElMessage.success('已提交新增审批，审批通过后可被其他模块引用')
      }
      emit('success', saved)
      return true
    } catch (error: any) {
      if (error?.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  watch(() => props.editData, loadBaseData, { immediate: true })

  defineExpose({ submit, submitting })
</script>

<style lang="scss" scoped>
  .customer-info-edit {
    display: flex;
    flex-direction: column;

    // 分区标题样式走全局 .form-section-title（见 app.scss），此处不重复定义
  }
</style>
