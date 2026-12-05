<!-- 企业资信-基本信息编辑表单：配置驱动（页面字段编排生效）。
     常规字段走引擎渲染，营业执照/租赁合同/公司简介走文件上传插槽；
     分支机构、财务信息两个子表走固定分区。通过 ref 暴露 submit()。 -->
<template>
  <div class="credit-basic-edit">
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_credit"
      sub-module="credit_basic"
      label-width="120px"
      @loaded="onLoaded"
    >
      <!-- 营业执照：PDF/图片，必填 -->
      <template #field:licenseFile="{ value, set }">
        <FileUploadField
          :model-value="value as string"
          accept="PDF/图片"
          @update:model-value="set"
        />
      </template>
      <!-- 租赁地址合同：PDF/图片 -->
      <template #field:leaseFile="{ value, set }">
        <FileUploadField
          :model-value="value as string"
          accept="PDF/图片"
          @update:model-value="set"
        />
      </template>
      <!-- 公司简介：PDF/Word -->
      <template #field:introFile="{ value, set }">
        <FileUploadField
          :model-value="value as string"
          accept="PDF/Word"
          @update:model-value="set"
        />
      </template>
    </DynamicFormRuntime>

    <!-- 固定分区：分支机构明细子表 -->
    <div class="sub-table-block">
      <div class="sub-table-head">
        <span>分支机构</span>
        <ElButton type="primary" size="small" :icon="Plus" @click="openBranchDialog(null)"
          >添加分支</ElButton
        >
      </div>
      <ElTable :data="branches" border size="small" empty-text="暂无分支机构，可点击添加">
        <ElTableColumn
          prop="companyName"
          label="公司名称"
          min-width="180"
          align="center"
          show-overflow-tooltip
        />
        <ElTableColumn
          prop="registerAddress"
          label="注册地址"
          min-width="180"
          align="center"
          show-overflow-tooltip
        />
        <ElTableColumn prop="leader" label="负责人" width="120" align="center" />
        <ElTableColumn prop="establishDate" label="成立时间" width="130" align="center" />
        <ElTableColumn prop="province" label="所属省份" width="110" align="center" />
        <ElTableColumn label="操作" width="110" align="left"
          ><template #default="{ row, $index }">
            <div class="op-actions">
              <ElButton link type="primary" @click="openBranchDialog(row as CompanyBranch, $index)"
                >编辑</ElButton
              >
              <ElButton link type="danger" @click="removeBranch($index)">删除</ElButton>
            </div>
          </template></ElTableColumn
        >
      </ElTable>
    </div>

    <!-- 固定分区：财务信息子表，显关键列，编辑/新增走二级弹窗 -->
    <div class="sub-table-block">
      <div class="sub-table-head">
        <span>财务信息</span>
        <ElButton type="primary" size="small" :icon="Plus" @click="openFinanceDialog(null)"
          >添加财务</ElButton
        >
      </div>
      <ElTable :data="finances" border size="small" empty-text="暂无财务信息，可点击添加">
        <ElTableColumn prop="year" label="年度" width="90" align="center" />
        <ElTableColumn label="资产总额(元)" min-width="130" align="center"
          ><template #default="{ row }">{{
            formatAmount(row.totalAssets)
          }}</template></ElTableColumn
        >
        <ElTableColumn label="负债总额(元)" min-width="130" align="center"
          ><template #default="{ row }">{{
            formatAmount(row.totalLiabilities)
          }}</template></ElTableColumn
        >
        <ElTableColumn label="营业收入(元)" min-width="130" align="center"
          ><template #default="{ row }">{{ formatAmount(row.revenue) }}</template></ElTableColumn
        >
        <ElTableColumn label="净利润(元)" min-width="130" align="center"
          ><template #default="{ row }">{{ formatAmount(row.netProfit) }}</template></ElTableColumn
        >
        <ElTableColumn label="操作" width="110" align="left"
          ><template #default="{ row, $index }">
            <div class="op-actions">
              <ElButton link type="primary" @click="openFinanceDialog(row as CreditFinance, $index)"
                >编辑</ElButton
              >
              <ElButton link type="danger" @click="removeFinance($index)">删除</ElButton>
            </div>
          </template></ElTableColumn
        >
      </ElTable>
    </div>

    <!-- 分支机构二级弹窗 -->
    <BranchSubDialog v-model="branchDialogVisible" :branch="editingBranch" @save="saveBranch" />
    <!-- 财务信息二级弹窗 -->
    <FinanceSubDialog
      v-model="financeDialogVisible"
      :finance="editingFinance"
      @save="saveFinance"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import {
    addBasic,
    updateBasic,
    type CreditBasic,
    type CompanyBranch,
    type CreditFinance
  } from '@/api/enterpriseCredit'
  import FileUploadField from './FileUploadField.vue'
  import BranchSubDialog from './BranchSubDialog.vue'
  import FinanceSubDialog from './FinanceSubDialog.vue'

  defineOptions({ name: 'CreditBasicInfoEdit' })

  const props = defineProps<{ editData?: CreditBasic | null }>()
  const emit = defineEmits<{ (e: 'success', saved: CreditBasic): void }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)

  // 分支机构、财务信息子表（固定分区，本地承载，提交时并入 payload）
  const branches = ref<CompanyBranch[]>([])
  const finances = ref<CreditFinance[]>([])

  function formatAmount(v?: number) {
    return v || v === 0 ? v.toLocaleString('zh-CN') : '-'
  }

  // 分支机构子表：二级弹窗新增/编辑
  const branchDialogVisible = ref(false)
  const editingBranch = ref<CompanyBranch | null>(null)
  const editingBranchIndex = ref(-1)
  /** 打开分支弹窗：row 为空表示新增，否则编辑对应行 */
  function openBranchDialog(row: CompanyBranch | null, index = -1) {
    editingBranch.value = row ? { ...row } : null
    editingBranchIndex.value = index
    branchDialogVisible.value = true
  }
  /** 二级弹窗保存回调：按索引替换或追加到分支子表 */
  function saveBranch(data: CompanyBranch) {
    if (editingBranchIndex.value >= 0) {
      branches.value.splice(editingBranchIndex.value, 1, data)
    } else {
      branches.value.push(data)
    }
  }
  function removeBranch(index: number) {
    branches.value.splice(index, 1)
  }

  // 财务子表：二级弹窗新增/编辑
  const financeDialogVisible = ref(false)
  const editingFinance = ref<CreditFinance | null>(null)
  const editingFinanceIndex = ref(-1)
  /** 打开财务弹窗：row 为空表示新增，否则编辑对应行 */
  function openFinanceDialog(row: CreditFinance | null, index = -1) {
    editingFinance.value = row ? { ...row } : null
    editingFinanceIndex.value = index
    financeDialogVisible.value = true
  }
  /** 二级弹窗保存回调：按索引替换或追加到财务子表 */
  function saveFinance(data: CreditFinance) {
    if (editingFinanceIndex.value >= 0) {
      finances.value.splice(editingFinanceIndex.value, 1, data)
    } else {
      finances.value.push(data)
    }
  }
  function removeFinance(index: number) {
    finances.value.splice(index, 1)
  }
  /** 引擎配置加载完成：回填 editData → model（编辑）或清空（新建） */
  function onLoaded(_fields: PlacementFieldItem[]) {
    const rt = runtimeRef.value
    if (!rt) return
    const d = props.editData
    if (d) {
      rt.setModel({
        companyName: d.companyName || '',
        creditCode: d.creditCode || '',
        legalPerson: d.legalPerson || '',
        financeLeader: d.financeLeader || '',
        registerCapital: d.registerCapital || '',
        paidCapital: d.paidCapital || '',
        registerAddress: d.registerAddress || '',
        officeAddress: d.officeAddress || '',
        businessScope: d.businessScope || '',
        director: d.director || '',
        supervisor: d.supervisor || '',
        licenseFile: d.licenseFile || '',
        leaseFile: d.leaseFile || '',
        introFile: d.introFile || ''
      })
      // 子表深拷贝，避免行内编辑污染列表原始数据
      branches.value = (d.branches || []).map((b) => ({ ...b }))
      finances.value = (d.finances || []).map((f) => ({ ...f }))
    } else {
      // 新建态：清空全部配置字段与子表，避免同实例复用残留脏值
      rt.setModel({
        companyName: '',
        creditCode: '',
        legalPerson: '',
        financeLeader: '',
        registerCapital: '',
        paidCapital: '',
        registerAddress: '',
        officeAddress: '',
        businessScope: '',
        director: '',
        supervisor: '',
        licenseFile: '',
        leaseFile: '',
        introFile: ''
      })
      branches.value = []
      finances.value = []
    }
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true */
  async function submit(): Promise<boolean> {
    const rt = runtimeRef.value
    if (!rt) return false
    // 引擎校验（必填/长度由字段配置驱动）
    const ok = await rt.validate()
    if (!ok) return false
    // 分支子表数组级兜底校验：拦截未经弹窗触碰的历史脏数据（公司名称/所属省份必填）
    const invalidBranch = branches.value.some((b) => !b.companyName?.trim() || !b.province?.trim())
    if (invalidBranch) {
      ElMessage.warning('请完善分支机构的公司名称与所属省份')
      return false
    }
    try {
      submitting.value = true
      const model = rt.getModel() as Partial<CreditBasic>
      const payload = { ...model, branches: branches.value, finances: finances.value }
      let saved: CreditBasic
      if (props.editData && props.editData.id) {
        const { data } = await updateBasic({ ...payload, id: props.editData.id })
        saved =
          data && typeof data === 'object'
            ? (data as CreditBasic)
            : ({ ...payload, id: props.editData.id } as unknown as CreditBasic)
        ElMessage.success('保存成功')
      } else {
        const { data } = await addBasic({ ...payload })
        saved =
          data && typeof data === 'object'
            ? (data as CreditBasic)
            : (payload as unknown as CreditBasic)
        ElMessage.success('新增成功')
      }
      emit('success', saved)
      return true
    } catch (e: any) {
      if (e !== false && e?.message) ElMessage.error(e.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  /** 重置表单：重新加载配置并清空子表（reload 完成后触发 onLoaded） */
  function resetForm() {
    branches.value = []
    finances.value = []
    runtimeRef.value?.reload()
  }

  defineExpose({ submit, submitting, resetForm })
</script>

<style lang="scss" scoped>
  .sub-table-block {
    margin-top: 8px;
    .sub-table-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
      font-weight: 500;
    }
  }
</style>
