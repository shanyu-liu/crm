<!-- 合同列表扩展筛选项：按合同字段补充的筛选控件，放在 FilterBar 默认插槽内与基础筛选项同排 -->
<template>
  <ElFormItem label="甲方合同号">
    <ElInput v-model="form.partyAContractNo" placeholder="输入甲方合同编号" clearable />
  </ElFormItem>
  <ElFormItem label="合同新续">
    <ElSelect v-model="form.renewFlag" fit-input-width placeholder="请选择" clearable>
      <ElOption v-for="v in RENEW_FLAGS" :key="v" :label="v" :value="v" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="客户类别">
    <ElSelect v-model="form.customerCategory" fit-input-width placeholder="请选择" clearable>
      <ElOption v-for="o in categoryOptions" :key="o.value" :label="o.label" :value="o.value" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="我方合同主体">
    <ElSelect
      v-model="form.signSubjectId"
      fit-input-width
      filterable
      placeholder="请选择我方合同主体"
      clearable
    >
      <ElOption v-for="s in subjects" :key="s.id" :label="s.subjectName" :value="s.id" />
    </ElSelect>
  </ElFormItem>
  <!-- 部门：非严格勾选，勾父部门即含全部子部门 -->
  <ElFormItem label="经办部门">
    <ElTreeSelect
      :model-value="form.handlerDeptIds"
      :data="deptTree"
      :props="DEPT_PROPS"
      node-key="id"
      multiple
      show-checkbox
      filterable
      clearable
      :render-after-expand="false"
      placeholder="请选择经办部门"
      @update:model-value="form.handlerDeptIds = withCheckedAncestors($event || [])"
    />
  </ElFormItem>
  <ElFormItem label="交付部门">
    <ElTreeSelect
      :model-value="form.deliveryDeptIds"
      :data="deptTree"
      :props="DEPT_PROPS"
      node-key="id"
      multiple
      show-checkbox
      filterable
      clearable
      :render-after-expand="false"
      placeholder="请选择交付部门"
      @update:model-value="form.deliveryDeptIds = withCheckedAncestors($event || [])"
    />
  </ElFormItem>
  <ElFormItem label="市场人员">
    <ElSelect
      v-model="form.marketUserId"
      fit-input-width
      filterable
      placeholder="请选择市场人员"
      clearable
    >
      <ElOption v-for="u in users" :key="u.id" :label="u.name" :value="u.id" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="归档人">
    <ElSelect
      v-model="form.archivistId"
      fit-input-width
      filterable
      placeholder="请选择归档人"
      no-match-text="暂无匹配数据"
      no-data-text="暂无匹配数据"
      clearable
    >
      <!-- 选项显示「姓名（工号）」，无工号只显示姓名；按显示名搜索，姓名、工号都能搜到 -->
      <ElOption v-for="u in users" :key="u.id" :label="personOptionLabel(u)" :value="u.id" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="项目经理">
    <ElInput v-model="form.projectManager" placeholder="输入项目经理/负责人" clearable />
  </ElFormItem>
  <ElFormItem label="客户经办人">
    <ElInput v-model="form.customerContact" placeholder="输入客户经办人" clearable />
  </ElFormItem>
  <ElFormItem label="招投标项目">
    <RemoteNameSelect
      v-model="form.biddingName"
      :fetcher="searchBiddingNames"
      placeholder="请选择招投标项目"
    />
  </ElFormItem>
  <ElFormItem label="原件归档">
    <ElSelect v-model="form.archiveOriginal" fit-input-width placeholder="请选择" clearable>
      <ElOption v-for="v in YES_NO" :key="v" :label="v" :value="v" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="扫描件归档">
    <ElSelect v-model="form.archiveScan" fit-input-width placeholder="请选择" clearable>
      <ElOption v-for="v in YES_NO" :key="v" :label="v" :value="v" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="在审流程">
    <ElSelect v-model="form.pendingAction" fit-input-width placeholder="请选择" clearable>
      <ElOption v-for="v in PENDING_OPTIONS" :key="v" :label="v" :value="v" />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="作废原因">
    <ElSelect v-model="form.voidReason" fit-input-width placeholder="请选择" clearable>
      <ElOption
        v-for="o in CONTRACT_VOID_REASON_OPTIONS"
        :key="o.value"
        :label="o.label"
        :value="o.value"
      />
    </ElSelect>
  </ElFormItem>
  <ElFormItem label="到期日期">
    <ElDatePicker
      v-model="form.expiryRange"
      type="daterange"
      range-separator="至"
      start-placeholder="开始日期"
      end-placeholder="结束日期"
      value-format="YYYY-MM-DD"
      clearable
    />
  </ElFormItem>
</template>

<script setup lang="ts">
  // 合同列表扩展筛选项：候选数据（签订主体/部门树/用户）在本组件内自取，页面只管表单模型
  import { ref, onMounted } from 'vue'
  import { getContractSubjectList, type ContractSubject } from '@/api/contractSubject'
  import { getDepartmentTree, getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { personOptionLabel } from '@/utils/importPerson'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import { searchBiddingNames } from '@/components/business/RemoteNameSelect/sources'
  import { PENDING_ACTIONS } from '@/config/contractRules'
  import { CUSTOMER_ENUM } from '@/views/customer/archive/constants'
  import { useDictOptions } from '@/composables/useDictOptions'
  import type { DeptNode } from '@/views/contract/shared/useContractFormOptions'
  import { CONTRACT_VOID_REASON_OPTIONS } from '../constants'
  import { completeDeptKeys, type ContractFilterForm } from '../filterQuery'

  defineOptions({ name: 'ContractFilterFields' })

  // 父页面的 reactive 筛选表单，控件直接写入其字段
  const form = defineModel<ContractFilterForm>('form', { required: true })

  // 客户类别候选取客户档案的所属类别字典（只含启用项）
  const { options: categoryOptions } = useDictOptions(CUSTOMER_ENUM.category)
  const RENEW_FLAGS = ['新签', '续签']
  const YES_NO = ['是', '否']
  // 「无」= 当前没有作废/终止/变更流程在途
  const PENDING_OPTIONS = [...PENDING_ACTIONS, '无']
  const DEPT_PROPS = { label: 'name', children: 'children' }

  // 部门树回传只有叶子 id，补齐子孙全选的父/中间层部门（合同可挂在非叶子部门上）
  const withCheckedAncestors = (leaves: number[]) => completeDeptKeys(deptTree.value, leaves)

  const subjects = ref<ContractSubject[]>([])
  const deptTree = ref<DeptNode[]>([])
  const users = ref<{ id: number; name: string; code?: string }[]>([])

  // 候选数据：任一失败只影响对应下拉，不阻断其他筛选
  onMounted(async () => {
    const [subject, dept, user] = await Promise.allSettled([
      // 历史合同可能引用已停用主体/离职人员，故不按启用状态过滤
      fetchAllPages((p) => getContractSubjectList(p)),
      getDepartmentTree(),
      fetchAllPages((p) => getUserList(p))
    ])
    if (subject.status === 'fulfilled') subjects.value = subject.value
    if (dept.status === 'fulfilled') deptTree.value = (dept.value.data as DeptNode[]) || []
    if (user.status === 'fulfilled') {
      users.value = user.value.map((u: any) => ({ id: u.id, name: u.name, code: u.code || '' }))
    }
  })
</script>
