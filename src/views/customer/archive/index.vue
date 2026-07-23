<!-- 客户档案页面：客户档案的筛选、列表、增删改、层级关系配置、组织树查看 -->
<template>
  <div class="customer-archive">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.name" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="信用代码">
          <ElInput v-model="filterForm.creditCode" placeholder="输入统一社会信用代码" clearable />
        </ElFormItem>
        <ElFormItem label="所属行业">
          <ElSelect v-model="filterForm.industry" placeholder="请选择" clearable>
            <ElOption v-for="item in INDUSTRY_OPTIONS" :key="item" :label="item" :value="item" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户规模">
          <ElSelect v-model="filterForm.scale" placeholder="请选择" clearable>
            <ElOption v-for="item in SCALE_OPTIONS" :key="item" :label="item" :value="item" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户状态">
          <ElSelect v-model="filterForm.customerStatus" placeholder="请选择" clearable>
            <ElOption
              v-for="s in STATUS_OPTIONS"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户等级">
          <ElSelect v-model="filterForm.customerGrade" placeholder="请选择" clearable>
            <ElOption v-for="g in GRADE_OPTIONS" :key="g.value" :label="g.label" :value="g.value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户来源">
          <ElSelect v-model="filterForm.source" placeholder="请选择" clearable>
            <ElOption
              v-for="s in SOURCE_OPTIONS"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建时间">
          <ElDatePicker
            v-model="filterForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
          />
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">搜索</ElButton>
          <ElButton @click="handleReset">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>
    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <div class="header-left">
          <ElButton type="primary" :icon="Plus" @click="handleAdd">新增客户</ElButton>
        </div>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>

      <div class="table-container">
        <ElTable
          v-loading="loading"
          :data="tableData"
          border
          stripe
          height="100%"
          style="width: 100%"
          empty-text="暂无客户数据"
        >
          <ElTableColumn prop="name" label="客户名称" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleViewPanorama(row as Customer)">
                <ElIcon v-if="row.level < 5" class="hierarchy-icon"><Share /></ElIcon>
                {{ row.name }}
              </ElButton>
            </template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('creditCode')"
            prop="creditCode"
            label="信用代码"
            width="180"
            show-overflow-tooltip
          />
          <ElTableColumn v-if="isVisible('industry')" prop="industry" label="所属行业" width="110" />
          <ElTableColumn
            v-if="isVisible('scale')"
            prop="scale"
            label="客户规模"
            width="90"
            align="center"
          >
            <template #default="{ row }">
              <ElTag :type="scaleTagMap[row.scale]" size="small" disable-transitions>
                {{ row.scale }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('customerGrade')"
            prop="customerGrade"
            label="客户等级"
            width="80"
            align="center"
          >
            <template #default="{ row }">
              <ElTag
                :type="gradeTagMap[row.customerGrade]?.tagType || 'info'"
                size="small"
                disable-transitions
              >
                {{ gradeTagMap[row.customerGrade]?.label || '-' }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('customerStatus')"
            prop="customerStatus"
            label="客户状态"
            width="90"
            align="center"
          >
            <template #default="{ row }">
              <ElTag
                :type="statusTagMap[row.customerStatus]?.tagType"
                size="small"
                disable-transitions
              >
                {{ statusTagMap[row.customerStatus]?.label }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('source')"
            prop="source"
            label="客户来源"
            width="120"
            align="center"
          >
            <template #default="{ row }">{{ sourceMap[row.source] || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('contactPerson')"
            prop="contactPerson"
            label="联系人"
            width="100"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ row.contactPerson || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('contactPhone')"
            prop="contactPhone"
            label="联系电话"
            width="130"
          >
            <template #default="{ row }">{{ row.contactPhone || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('contactEmail')"
            prop="contactEmail"
            label="联系邮箱"
            min-width="160"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ row.contactEmail || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            v-if="isVisible('parentName')"
            prop="parentName"
            label="上级客户"
            min-width="160"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ row.parentName || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn v-if="isVisible('ownerName')" prop="ownerName" label="负责人" width="110" />
          <ElTableColumn
            v-if="isVisible('createTime')"
            prop="createTime"
            label="创建时间"
            width="160"
          />
          <ElTableColumn
            label="操作"
            width="300"
            align="center"
            fixed="right"
            :resizable="false"
          >
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleViewDetail(row as Customer)"
                >详情</ElButton
              >
              <ElButton link type="primary" @click="handleConfigHierarchy(row as Customer)"
                >层级配置</ElButton
              >
              <ElButton link type="primary" @click="openOrgTree">组织树</ElButton>
              <ElButton link type="danger" @click="handleDelete(row as Customer)">删除</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
      </div>

      <div class="pagination-container">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="fetchList"
          @current-change="fetchList"
        />
      </div>
    </ElCard>

    <!-- 新增客户对话框（编辑已合并进详情抽屉） -->
    <ElDialog v-model="dialogVisible" title="新增客户" width="640px">
      <CustomerInfoEdit v-if="dialogVisible" ref="editRef" :edit-data="null" @success="onAdded" />
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="editRef?.submitting" @click="handleAddConfirm"
          >确定</ElButton
        >
      </template>
    </ElDialog>

    <!-- 层级关系配置对话框 -->
    <ElDialog v-model="hierarchyVisible" title="层级关系配置" width="520px">
      <ElForm label-width="100px">
        <ElFormItem label="当前客户">
          <span>{{ hierarchyCustomer?.name }}</span>
        </ElFormItem>
        <ElFormItem label="上级客户">
          <ElTreeSelect
            v-model="hierarchyParentId"
            :data="hierarchyTreeOptions"
            :props="{ label: 'name' }"
            node-key="id"
            placeholder="请选择上级客户（最多5级）"
            clearable
            check-strictly
            :render-after-expand="false"
            style="width: 100%"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="hierarchyVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="hierarchySubmitLoading" @click="handleSubmitHierarchy"
          >确定</ElButton
        >
      </template>
    </ElDialog>

    <!-- 组织树查看抽屉 -->
    <OrgTreeDrawer v-model:open="orgTreeVisible" />

    <!-- 客户详情抽屉（含基本信息就地编辑） -->
    <CustomerDetailDrawer
      v-model:open="detailVisible"
      :customer-id="detailCustomerId"
      @refresh="fetchList"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus, Share } from '@element-plus/icons-vue'
  import {
    getCustomerList,
    deleteCustomer,
    setCustomerParent,
    getCustomerTree,
    gradeTagMap,
    GRADE_OPTIONS,
    type Customer
  } from '@/api/customer'
  import OrgTreeDrawer from './components/OrgTreeDrawer.vue'
  import CustomerDetailDrawer from './components/CustomerDetailDrawer.vue'
  import CustomerInfoEdit from './components/CustomerInfoEdit.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useColumnSettings } from '@/composables/useColumnSettings'
  import {
    INDUSTRY_OPTIONS,
    SCALE_OPTIONS,
    STATUS_OPTIONS,
    SOURCE_OPTIONS,
    scaleTagMap,
    statusTagMap,
    sourceMap
  } from './constants'

  defineOptions({ name: 'CustomerArchive' })

  const router = useRouter()

  // 列显示配置：重要字段默认显示，其余默认隐藏
  const { checkList, isVisible, reset: resetColumns } = useColumnSettings('customer-archive', [
    { prop: 'creditCode', label: '信用代码', defaultVisible: true },
    { prop: 'industry', label: '所属行业', defaultVisible: true },
    { prop: 'scale', label: '客户规模', defaultVisible: true },
    { prop: 'customerGrade', label: '客户等级', defaultVisible: true },
    { prop: 'customerStatus', label: '客户状态', defaultVisible: true },
    { prop: 'source', label: '客户来源', defaultVisible: false },
    { prop: 'contactPerson', label: '联系人', defaultVisible: false },
    { prop: 'contactPhone', label: '联系电话', defaultVisible: false },
    { prop: 'contactEmail', label: '联系邮箱', defaultVisible: false },
    { prop: 'parentName', label: '上级客户', defaultVisible: true },
    { prop: 'ownerName', label: '负责人', defaultVisible: true },
    { prop: 'createTime', label: '创建时间', defaultVisible: true }
  ])

  // 列表状态
  const loading = ref(false)
  const tableData = ref<Customer[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    name: '',
    creditCode: '',
    industry: '',
    scale: '',
    customerStatus: undefined as number | undefined,
    customerGrade: undefined as 'A' | 'B' | 'C' | undefined,
    source: undefined as number | undefined,
    dateRange: [] as string[]
  })

  // 新增对话框（编辑已合并进详情抽屉）
  const dialogVisible = ref(false)
  const editRef = ref<InstanceType<typeof CustomerInfoEdit>>()
  const hierarchySubmitLoading = ref(false)

  // 层级配置对话框
  const hierarchyVisible = ref(false)
  const hierarchyCustomer = ref<Customer | null>(null)
  const hierarchyParentId = ref<number | null>(null)
  const hierarchyTreeOptions = ref<Customer[]>([])

  // 组织树抽屉
  const orgTreeVisible = ref(false)

  // 客户详情抽屉
  const detailVisible = ref(false)
  const detailCustomerId = ref<number | null>(null)

  /** 加载客户列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getCustomerList({
        name: filterForm.name || undefined,
        creditCode: filterForm.creditCode || undefined,
        industry: filterForm.industry || undefined,
        scale: filterForm.scale || undefined,
        customerStatus: filterForm.customerStatus,
        customerGrade: filterForm.customerGrade,
        source: filterForm.source,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取客户列表失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      name: '',
      creditCode: '',
      industry: '',
      scale: '',
      customerStatus: undefined,
      customerGrade: undefined,
      source: undefined,
      dateRange: []
    })
    handleSearch()
  }

  /** 排除指定客户及其子树，用于上级客户可选项 */
  function excludeSubtree(tree: Customer[], excludeId?: number): Customer[] {
    if (!excludeId) return tree
    return tree
      .filter((node) => node.id !== excludeId)
      .map((node) => ({
        ...node,
        children: node.children ? excludeSubtree(node.children, excludeId) : []
      }))
  }

  async function loadParentTree(excludeId?: number) {
    try {
      const { data } = await getCustomerTree()
      return excludeSubtree(data || [], excludeId)
    } catch (error: any) {
      ElMessage.warning(error.message || '上级客户列表加载失败')
      return []
    }
  }

  function handleAdd() {
    dialogVisible.value = true
  }

  /** 点击确定：触发新增子表单提交，成功后关闭 */
  async function handleAddConfirm() {
    const ok = await editRef.value?.submit()
    if (ok) dialogVisible.value = false
  }

  /** 新增成功回调：刷新列表 */
  function onAdded() {
    fetchList()
  }

  async function handleDelete(row: Customer) {
    try {
      await ElMessageBox.confirm(`确定删除客户"${row.name}"吗？删除后将无法恢复`, '提示', {
        type: 'warning'
      })
      await deleteCustomer(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  async function handleConfigHierarchy(row: Customer) {
    hierarchyCustomer.value = row
    hierarchyParentId.value = row.parentId
    hierarchyTreeOptions.value = await loadParentTree(row.id)
    hierarchyVisible.value = true
  }

  async function handleSubmitHierarchy() {
    if (!hierarchyCustomer.value) return
    try {
      hierarchySubmitLoading.value = true
      await setCustomerParent(hierarchyCustomer.value.id, hierarchyParentId.value)
      ElMessage.success('层级关系已更新')
      hierarchyVisible.value = false
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '配置失败')
    } finally {
      hierarchySubmitLoading.value = false
    }
  }

  function openOrgTree() {
    orgTreeVisible.value = true
  }

  /** 跳转客户全景 */
  function handleViewPanorama(row: Customer) {
    router.push({ path: '/customer/panorama', query: { id: row.id } })
  }

  /** 打开客户详情抽屉 */
  function handleViewDetail(row: Customer) {
    detailCustomerId.value = row.id
    detailVisible.value = true
  }

  onMounted(fetchList)
</script>

<style lang="scss" scoped>
  .customer-archive {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;

    .filter-card {
      flex-shrink: 0;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;

      :deep(.el-card__body) {
        padding: 12px 20px;
      }

      .filter-form {
        @include responsiveFilterForm();
      }
    }

    .table-card {
      flex: 1;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;

      :deep(.el-card__body) {
        padding: 20px;
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      .table-header {
        flex-shrink: 0;
        margin-bottom: 16px;
        display: flex;
        justify-content: space-between;
        align-items: center;

        .header-left {
          display: flex;
          gap: 12px;
        }
      }

      .table-container {
        flex: 1;
        overflow: hidden;
      }

      .hierarchy-icon {
        margin-right: 4px;
        vertical-align: middle;
      }

      .pagination-container {
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
        flex-shrink: 0;
      }
    }
  }
</style>
