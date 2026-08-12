<!-- 客户基本信息编辑表单：新增/编辑共用。基本信息区由「页面字段编排」配置驱动渲染，
     编码枚举经 extraOptions 注入、特殊字段（编码/部门/客户经理/上级客户）经字段插槽自定义；
     客户需求信息为固定分区。通过 ref 暴露 submit()，对外契约不变。 -->
<template>
  <div class="customer-info-edit">
    <!-- 基本信息：配置驱动 -->
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="customer"
      sub-page="customer_detail"
      sub-module="basic_info"
      label-width="120px"
      :extra-options="extraOptions"
      :extra-trees="extraTrees"
      @field-change="onFieldChange"
      @loaded="onLoaded"
    >
<!-- 客户编码：只读 + 重新生成（由客户简称拼音首字母生成） -->
      <template #field:customerCode="{ value, set }">
        <ElInput :model-value="value as string" placeholder="由客户简称自动生成" readonly>
          <template #append>
            <ElButton @click="regenCode(set)">重新生成</ElButton>
          </template>
        </ElInput>
      </template>

      <!-- 所属业务板块：部门树选择，同步板块名称 -->
      <template #field:businessSegmentId="{ value, set }">
        <ElTreeSelect
          :model-value="value as number | null"
          :data="deptTreeOptions"
          :props="{ label: 'name', children: 'children' }"
          node-key="id"
          placeholder="按组织架构选到部门"
          clearable
          check-strictly
          :render-after-expand="false"
          style="width: 100%"
          @update:model-value="onBusinessSegmentChange($event, set)"
        />
      </template>

      <!-- 所属部门：部门树选择，同步部门名称并按部门刷新客户经理候选 -->
      <template #field:departmentId="{ value, set }">
        <ElTreeSelect
          :model-value="value as number | null"
          :data="deptTreeOptions"
          :props="{ label: 'name', children: 'children' }"
          node-key="id"
          placeholder="按组织架构选到部门"
          clearable
          check-strictly
          :render-after-expand="false"
          style="width: 100%"
          @update:model-value="onDepartmentChange($event, set)"
        />
      </template>

      <!-- 客户经理：按部门过滤的扁平下拉 -->
      <template #field:ownerId="{ value, set }">
        <ElSelect
          :model-value="value as number | undefined"
          placeholder="请选择客户经理"
          clearable
          filterable
          style="width: 100%"
          @update:model-value="onManagerChange($event, set)"
        >
          <ElOption v-for="m in managerOptions" :key="m.id" :label="m.name" :value="m.id" />
        </ElSelect>
      </template>

      <!-- 上级客户：客户树（排除自身及子树防环） -->
      <template #field:parentId="{ value, set }">
        <ElTreeSelect
          :model-value="value as number | null"
          :data="parentTreeOptions"
          :props="{ label: 'name' }"
          node-key="id"
          placeholder="请选择上级客户（可空）"
          clearable
          check-strictly
          :render-after-expand="false"
          style="width: 100%"
          @update:model-value="set($event)"
        />
      </template>
    </DynamicFormRuntime>

<!-- 客户需求信息：固定分区（非配置字段） -->
    <ElForm label-width="120px" class="demand-form">
      <ElDivider content-position="left">客户需求信息</ElDivider>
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
      <ElFormItem label="附件上传">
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
    GRADE_OPTIONS,
    type Customer,
    type ManagerOption
  } from '@/api/customer'
  import { getFirstLetters } from '@/utils/pinyin'
  import {
    INDUSTRY_LINE_OPTIONS,
    CATEGORY_OPTIONS,
    CUSTOMER_TYPE_OPTIONS,
    STATUS_OPTIONS,
    SOURCE_OPTIONS
  } from '../constants'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption, TreeOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import CustomerAttachmentField from './CustomerAttachmentField.vue'

  defineOptions({ name: 'CustomerInfoEdit' })

  const props = defineProps<{ editData?: Customer | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Customer): void }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)
  // 上级客户树（排除自身子树）、部门树（业务板块/所属部门共用）、部门 id→name、客户经理候选
  const parentTreeOptions = ref<Customer[]>([])
  const deptTreeOptions = ref<TreeOption[]>([])
  const deptFlatMap = ref<Map<number, string>>(new Map())
  const managerOptions = ref<ManagerOption[]>([])
  // 附加键：随 model 提交但不由配置字段录入（名称回显、附件、需求信息）
  const extra = reactive({
    businessSegmentName: '',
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

// 注入编码枚举选项：status/source/grade 为编码对象，category/type/industry 为名称字符串
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    customerStatus: STATUS_OPTIONS,
    source: SOURCE_OPTIONS,
    customerGrade: GRADE_OPTIONS as FieldOption[],
    category: CATEGORY_OPTIONS,
    customerType: CUSTOMER_TYPE_OPTIONS,
    industryLine: INDUSTRY_LINE_OPTIONS
  }))
  // 无引擎树数据源注入（部门/客户经理/上级客户均走插槽自定义控件）
  const extraTrees = computed(() => ({}))

  /** 手动重新生成客户编码（由客户简称拼音首字母生成） */
  function regenCode(set: (v: unknown) => void) {
    const shortName = (runtimeRef.value?.getModel().shortName as string) || ''
    const code = getFirstLetters(shortName)
    set(code)
    if (!code) ElMessage.warning('请先填写客户简称')
  }

  /** 业务板块选择变化：写回 id 并同步板块名称 */
  function onBusinessSegmentChange(val: number | null, set: (v: unknown) => void) {
    set(val)
    extra.businessSegmentName = val != null ? deptFlatMap.value.get(val) || '' : ''
  }

  /** 所属部门选择变化：写回 id、同步部门名称、清空客户经理并按部门刷新候选 */
  async function onDepartmentChange(val: number | null, set: (v: unknown) => void) {
    set(val)
    extra.departmentName = val != null ? deptFlatMap.value.get(val) || '' : ''
    // 部门变化后客户经理需重选
    runtimeRef.value?.setField('ownerId', undefined)
    extra.ownerName = ''
    // 带过期检查：快速切换部门时丢弃乱序返回的过期候选
    const requested = val
    const { data } = await getManagerOptions(requested ?? undefined)
    if (requested !== (runtimeRef.value?.getModel().departmentId ?? null)) return
    managerOptions.value = data?.list || []
  }

  /** 客户经理选择变化：写回 id 并同步姓名 */
  function onManagerChange(val: number | undefined, set: (v: unknown) => void) {
    set(val)
    extra.ownerName = managerOptions.value.find((m) => m.id === val)?.name || ''
  }

  /** 字段值变化联动：客户简称变化时自动生成编码 */
  function onFieldChange(dictCode: string, value: unknown) {
    if (dictCode === 'shortName') {
      runtimeRef.value?.setField('customerCode', getFirstLetters((value as string) || ''))
    }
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
      const { data } = await getManagerOptions(departmentId)
      managerOptions.value = data?.list || []
    } catch {
      managerOptions.value = []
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
    const d = props.editData
    if (d) {
      runtimeRef.value?.setModel({
        customerStatus: d.customerStatus,
        category: d.category,
        name: d.name,
        shortName: d.shortName,
        customerCode: d.customerCode,
        taxNumber: d.taxNumber,
        customerType: d.customerType,
        industryLine: d.industryLine,
        region: [d.province, d.city].filter(Boolean),
        address: d.address,
        businessSegmentId: d.businessSegmentId,
        departmentId: d.departmentId,
        ownerId: d.ownerId,
        customerGrade: d.customerGrade,
        source: d.source,
        parentId: d.parentId,
        remark: d.remark
      })
      extra.businessSegmentName = d.businessSegmentName || ''
      extra.departmentName = d.departmentName || ''
      extra.ownerName = d.ownerName || ''
      Object.assign(demand, {
        hrServiceDemand: d.hrServiceDemand,
        budgetInfo: d.budgetInfo,
        competitionInfo: d.competitionInfo,
        cooperationInfo: d.cooperationInfo,
        attachments: Array.isArray(d.attachments) ? [...d.attachments] : []
      })
      await loadManagers(d.departmentId ?? undefined)
    } else {
      // 新增默认：潜在客户 + 等级 C（与原表单一致）
      runtimeRef.value?.setModel({ customerStatus: 1, customerGrade: 'C' })
      await loadManagers()
    }
  }

/** 提交表单：由父级通过 ref 调用，成功返回 true */
  async function submit(): Promise<boolean> {
    const valid = await runtimeRef.value?.validate()
    if (!valid) return false
    try {
      submitting.value = true
      const model = runtimeRef.value?.getModel() || {}
      // region 数组拆回 province/city，剔除仅表单用的 region 字段
      const { region, ...rest } = model
      const regionArr = (region as string[]) || []
      const payload: any = {
        ...rest,
        ...extra,
        ...demand,
        province: regionArr[0] || '',
        city: regionArr[1] || ''
      }
      let saved: Customer
      if (props.editData?.id) {
        const { data } = await updateCustomer({ ...payload, id: props.editData.id })
        saved =
          data && typeof data === 'object'
            ? (data as Customer)
            : ({ ...payload, id: props.editData.id } as Customer)
        ElMessage.success('更新成功')
      } else {
        const { data } = await addCustomer(payload)
        saved =
          data && typeof data === 'object' ? (data as Customer) : (payload as Customer)
        ElMessage.success('新增客户成功')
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
  }
</style>
