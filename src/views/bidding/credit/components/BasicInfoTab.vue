<!-- 企业基础信息页签：投标主体基础信息登记，列表 + 新增/编辑/删除 -->
<template>
  <div class="tab-wrap">
    <div class="tab-toolbar">
      <ElInput
        v-model="filterName"
        placeholder="按公司名称筛选"
        clearable
        :prefix-icon="Search"
        style="width: 240px"
        @input="handleFilter"
      />
      <div class="toolbar-actions">
        <ElButton
          plain
          type="primary"
          :icon="Download"
          :disabled="!selectedRows.length"
          @click="handleBatchDownload"
          >批量下载{{ selectedRows.length ? `(${selectedRows.length})` : '' }}</ElButton
        >
        <ElButton type="primary" :icon="Plus" @click="handleAdd">新增投标主体</ElButton>
      </div>
    </div>
    <div class="tab-table">
      <ElTable
        v-loading="loading"
        :data="list"
        border
        stripe
        height="100%"
        empty-text="暂无数据"
        @selection-change="handleSelectionChange"
      >
        <ElTableColumn type="selection" width="46" align="center" />
        <ElTableColumn prop="companyName" label="公司名称" min-width="220" show-overflow-tooltip />
        <ElTableColumn
          prop="creditCode"
          label="统一社会信用代码"
          width="190"
          show-overflow-tooltip
        />
        <ElTableColumn prop="legalPerson" label="法定代表人" width="110" />
        <ElTableColumn prop="registerCapital" label="注册资本" width="110" />
        <ElTableColumn prop="financeLeader" label="财务负责人" width="110" />
        <ElTableColumn prop="updateTime" label="更新时间" width="160" />
        <ElTableColumn label="操作" width="270" align="center" fixed="right">
          <template #default="{ row }">
            <ElButton link type="primary" @click="handleDetail(row as CreditBasic)">详情</ElButton>
            <ElButton link type="primary" @click="handleEdit(row as CreditBasic)">编辑</ElButton>
            <ElButton link type="primary" @click="openHistory((row as CreditBasic).id)"
              >操作日志</ElButton
            >
            <ElButton link type="danger" @click="handleDelete(row as CreditBasic)">删除</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
    </div>
    <div class="tab-pager">
      <ElPagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next"
        @size-change="fetchList"
        @current-change="fetchList"
      />
    </div>

    <ElDialog
      v-model="dialogVisible"
      :title="isEditing ? '编辑投标主体' : '新增投标主体'"
      width="760px"
      @closed="resetForm"
    >
      <ElForm ref="formRef" :model="form" :rules="rules" label-width="120px">
        <ElRow :gutter="16">
          <ElCol :span="12"
            ><ElFormItem label="公司名称" prop="companyName"
              ><ElInput v-model="form.companyName" maxlength="100" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="信用代码" prop="creditCode"
              ><ElInput v-model="form.creditCode" maxlength="18" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="法定代表人" prop="legalPerson"
              ><ElInput v-model="form.legalPerson" maxlength="50" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="财务负责人"
              ><ElInput v-model="form.financeLeader" maxlength="50" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="注册资本"><ElInput v-model="form.registerCapital" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="实缴资本"><ElInput v-model="form.paidCapital" /></ElFormItem
          ></ElCol>
          <ElCol :span="24"
            ><ElFormItem label="注册地址" prop="registerAddress"
              ><ElInput v-model="form.registerAddress" maxlength="200" /></ElFormItem
          ></ElCol>
          <ElCol :span="24"
            ><ElFormItem label="办公地址"
              ><ElInput v-model="form.officeAddress" maxlength="200" /></ElFormItem
          ></ElCol>
          <ElCol :span="24"
            ><ElFormItem label="经营范围" prop="businessScope"
              ><ElInput
                v-model="form.businessScope"
                type="textarea"
                :rows="2"
                maxlength="2000" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="董事"
              ><ElInput v-model="form.director" maxlength="200" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="监事"
              ><ElInput v-model="form.supervisor" maxlength="200" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="营业执照" prop="licenseFile"
              ><FileUploadField v-model="form.licenseFile" accept="PDF/图片" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="租赁地址合同"
              ><FileUploadField v-model="form.leaseFile" accept="PDF/图片" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="公司简介"
              ><FileUploadField v-model="form.introFile" accept="PDF/Word" /></ElFormItem
          ></ElCol>
        </ElRow>

        <!-- 分支机构明细子表 -->
        <div class="sub-table-block">
          <div class="sub-table-head">
            <span>分支机构</span>
            <ElButton type="primary" size="small" :icon="Plus" @click="addBranch"
              >添加分支</ElButton
            >
          </div>
          <ElTable :data="form.branches" border size="small" empty-text="暂无分支机构，可点击添加">
            <ElTableColumn label="公司名称" min-width="180"
              ><template #default="{ row }"
                ><ElInput v-model="row.companyName" placeholder="公司名称" /></template
            ></ElTableColumn>
            <ElTableColumn label="注册地址" min-width="180"
              ><template #default="{ row }"
                ><ElInput v-model="row.registerAddress" placeholder="注册地址" /></template
            ></ElTableColumn>
            <ElTableColumn label="负责人" width="120"
              ><template #default="{ row }"
                ><ElInput v-model="row.leader" placeholder="负责人" /></template
            ></ElTableColumn>
            <ElTableColumn label="成立时间" width="150"
              ><template #default="{ row }"
                ><ElDatePicker
                  v-model="row.establishDate"
                  type="date"
                  value-format="YYYY-MM-DD"
                  style="width: 100%" /></template
            ></ElTableColumn>
            <ElTableColumn label="所属省份" width="120"
              ><template #default="{ row }"
                ><ElInput v-model="row.province" placeholder="所属省份" /></template
            ></ElTableColumn>
            <ElTableColumn label="操作" width="60" align="center"
              ><template #default="{ $index }"
                ><ElButton link type="danger" @click="removeBranch($index)"
                  >删除</ElButton
                ></template
              ></ElTableColumn
            >
          </ElTable>
        </div>

        <!-- 财务信息子表：显关键列，编辑/新增走二级弹窗 -->
        <div class="sub-table-block">
          <div class="sub-table-head">
            <span>财务信息</span>
            <ElButton type="primary" size="small" :icon="Plus" @click="openFinanceDialog(null)"
              >添加财务</ElButton
            >
          </div>
          <ElTable :data="form.finances" border size="small" empty-text="暂无财务信息，可点击添加">
            <ElTableColumn prop="year" label="年度" width="90" align="center" />
            <ElTableColumn label="资产总额(元)" min-width="130" align="right"
              ><template #default="{ row }">{{ formatAmount(row.totalAssets) }}</template></ElTableColumn
            >
            <ElTableColumn label="负债总额(元)" min-width="130" align="right"
              ><template #default="{ row }">{{
                formatAmount(row.totalLiabilities)
              }}</template></ElTableColumn
            >
            <ElTableColumn label="营业收入(元)" min-width="130" align="right"
              ><template #default="{ row }">{{ formatAmount(row.revenue) }}</template></ElTableColumn
            >
            <ElTableColumn label="净利润(元)" min-width="130" align="right"
              ><template #default="{ row }">{{ formatAmount(row.netProfit) }}</template></ElTableColumn
            >
            <ElTableColumn label="操作" width="110" align="center"
              ><template #default="{ row, $index }">
                <ElButton link type="primary" @click="openFinanceDialog(row as CreditFinance, $index)"
                  >编辑</ElButton
                >
                <ElButton link type="danger" @click="removeFinance($index)">删除</ElButton>
              </template></ElTableColumn
            >
          </ElTable>
        </div>
      </ElForm>
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
      </template>
    </ElDialog>

    <!-- 财务信息二级弹窗 -->
    <FinanceSubDialog v-model="financeDialogVisible" :finance="editingFinance" @save="saveFinance" />

    <AssetDetailDrawer
      v-model="detailVisible"
      :title="detailTitle"
      :fields="detailFields"
      :detail-tables="detailTables"
      :attachments="detailAttachments"
    />

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="creditBasic"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive } from 'vue'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { Plus, Search, Download } from '@element-plus/icons-vue'
  import {
    getBasicList,
    addBasic,
    updateBasic,
    deleteBasic,
    type CreditBasic,
    type CompanyBranch,
    type CreditFinance
  } from '@/api/enterpriseCredit'
  import FileUploadField from './FileUploadField.vue'
  import FinanceSubDialog from './FinanceSubDialog.vue'
  import AssetDetailDrawer from '@/components/AssetDetailDrawer/index.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import { useCreditList } from '../useCreditList'
  import { useCreditAssets } from '../useCreditAssets'

  const filterName = ref('')

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  /** 打开某条记录的操作日志 */
  function openHistory(id: number) {
    historyId.value = id
    historyVisible.value = true
  }
  const { loading, list, pagination, submitLoading, fetchList } = useCreditList<CreditBasic>((p) =>
    getBasicList({ companyName: filterName.value || undefined, ...p })
  )
  const handleFilter = useDebounceFn(() => {
    pagination.page = 1
    fetchList()
  }, 300)

  // 多选批量下载 + 查看详情
  const {
    selectedRows,
    handleSelectionChange,
    handleBatchDownload,
    detailVisible,
    detailTitle,
    detailFields,
    detailTables,
    detailAttachments,
    openDetail
  } = useCreditAssets<CreditBasic>((row) => [row.licenseFile, row.leaseFile, row.introFile])

  function handleDetail(row: CreditBasic) {
    openDetail({
      title: `投标主体详情 - ${row.companyName}`,
      fields: [
        { label: '公司名称', value: row.companyName, span: 2 },
        { label: '统一社会信用代码', value: row.creditCode },
        { label: '法定代表人', value: row.legalPerson },
        { label: '注册资本', value: row.registerCapital },
        { label: '实缴资本', value: row.paidCapital },
        { label: '财务负责人', value: row.financeLeader },
        { label: '董事', value: row.director },
        { label: '监事', value: row.supervisor, span: 2 },
        { label: '注册地址', value: row.registerAddress, span: 2 },
        { label: '办公地址', value: row.officeAddress, span: 2 },
        { label: '经营范围', value: row.businessScope, span: 2 },
        { label: '更新时间', value: row.updateTime, span: 2 }
      ],
      tables: [
        {
          title: '分支机构',
          exportFileName: `${row.companyName}-分支机构`,
          columns: [
            { prop: 'companyName', label: '公司名称' },
            { prop: 'registerAddress', label: '注册地址' },
            { prop: 'leader', label: '负责人' },
            { prop: 'establishDate', label: '成立时间' },
            { prop: 'province', label: '所属省份' }
          ],
          rows: (row.branches || []) as unknown as Record<string, unknown>[]
        },
        {
          title: '财务信息',
          exportFileName: `${row.companyName}-财务信息`,
          columns: [
            { prop: 'year', label: '年度' },
            { prop: 'totalAssets', label: '资产总额' },
            { prop: 'totalLiabilities', label: '负债总额' },
            { prop: 'revenue', label: '营业收入' },
            { prop: 'netProfit', label: '净利润' }
          ],
          rows: (row.finances || []) as unknown as Record<string, unknown>[]
        }
      ],
      attachments: [
        { label: '营业执照', fileName: row.licenseFile },
        { label: '租赁地址合同', fileName: row.leaseFile },
        { label: '公司简介', fileName: row.introFile }
      ]
    })
  }

  const dialogVisible = ref(false)
  const isEditing = ref(false)
  const formRef = ref<FormInstance>()
  const initialForm = (): Partial<CreditBasic> => ({
    id: undefined,
    companyName: '',
    creditCode: '',
    legalPerson: '',
    registerAddress: '',
    officeAddress: '',
    businessScope: '',
    registerCapital: '',
    paidCapital: '',
    director: '',
    supervisor: '',
    financeLeader: '',
    licenseFile: '',
    leaseFile: '',
    introFile: '',
    branches: [],
    finances: []
  })
  const form = reactive<Partial<CreditBasic>>(initialForm())
  const rules: FormRules = {
    companyName: [
      { required: true, message: '请输入公司名称', trigger: 'blur' },
      { min: 2, max: 100, message: '2-100个字符', trigger: 'blur' }
    ],
    creditCode: [
      { required: true, message: '请输入信用代码', trigger: 'blur' },
      { len: 18, message: '需18位', trigger: 'blur' }
    ],
    legalPerson: [{ required: true, message: '请输入法定代表人', trigger: 'blur' }],
    registerAddress: [{ required: true, message: '请输入注册地址', trigger: 'blur' }],
    businessScope: [{ required: true, message: '请输入经营范围', trigger: 'blur' }],
    licenseFile: [{ required: true, message: '请上传营业执照', trigger: 'change' }]
  }

  function handleAdd() {
    isEditing.value = false
    dialogVisible.value = true
  }
  function handleEdit(row: CreditBasic) {
    isEditing.value = true
    // 深拷贝分支机构/财务子表，避免行内编辑直接污染列表原始数据
    Object.assign(form, {
      ...row,
      branches: (row.branches || []).map((b) => ({ ...b })),
      finances: (row.finances || []).map((f) => ({ ...f }))
    })
    dialogVisible.value = true
  }
  function addBranch() {
    ;(form.branches as CompanyBranch[]).push({
      companyName: '',
      registerAddress: '',
      leader: '',
      establishDate: '',
      province: ''
    })
  }
  function removeBranch(index: number) {
    ;(form.branches as CompanyBranch[]).splice(index, 1)
  }

  // 财务子表：二级弹窗新增/编辑
  const financeDialogVisible = ref(false)
  const editingFinance = ref<CreditFinance | null>(null)
  const editingFinanceIndex = ref(-1)
  function formatAmount(v?: number) {
    return v || v === 0 ? v.toLocaleString('zh-CN') : '-'
  }
  /** 打开财务弹窗：row 为空表示新增，否则编辑对应行 */
  function openFinanceDialog(row: CreditFinance | null, index = -1) {
    editingFinance.value = row ? { ...row } : null
    editingFinanceIndex.value = index
    financeDialogVisible.value = true
  }
  /** 二级弹窗保存回调：按索引替换或追加到财务子表 */
  function saveFinance(data: CreditFinance) {
    const finances = form.finances as CreditFinance[]
    if (editingFinanceIndex.value >= 0) {
      finances.splice(editingFinanceIndex.value, 1, data)
    } else {
      finances.push(data)
    }
  }
  function removeFinance(index: number) {
    ;(form.finances as CreditFinance[]).splice(index, 1)
  }
  async function handleDelete(row: CreditBasic) {
    try {
      await ElMessageBox.confirm(`确定删除投标主体"${row.companyName}"吗？`, '提示', {
        type: 'warning'
      })
      await deleteBasic(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (e: any) {
      if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除失败')
    }
  }
  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      // 分支机构行校验：公司名称与所属省份为必填，避免留空脏数据
      const invalidBranch = (form.branches as CompanyBranch[]).some(
        (b) => !b.companyName?.trim() || !b.province?.trim()
      )
      if (invalidBranch) {
        ElMessage.warning('请完善分支机构的公司名称与所属省份')
        return
      }
      submitLoading.value = true
      if (isEditing.value && form.id) {
        await updateBasic({ ...form, id: form.id })
        ElMessage.success('保存成功')
      } else {
        await addBasic({ ...form })
        ElMessage.success('新增成功')
      }
      dialogVisible.value = false
      fetchList()
    } catch (e: any) {
      if (e !== false && e?.message) ElMessage.error(e.message)
    } finally {
      submitLoading.value = false
    }
  }
  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }

  fetchList()
</script>

<style lang="scss" scoped>
  @use '../creditTab.scss';
  .toolbar-actions {
    display: flex;
    gap: 12px;
  }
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
