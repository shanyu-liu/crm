<template>
  <div class="page">
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filter" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="客户所在地">
          <ElCascader
            v-model="filter.region"
            :options="CHINA_REGIONS"
            :props="{ checkStrictly: true }"
            clearable
            filterable
            :show-all-levels="true"
            placeholder="请选择省份/城市"
          />
        </ElFormItem>
        <ElFormItem label="市场人员">
          <ElSelect
            v-model="filter.managerId"
            clearable
            filterable
            placeholder="搜索并选择市场人员"
          >
            <ElOption v-for="user in users" :key="user.id" :label="user.name" :value="user.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建人"
          ><RemotePersonSelect v-model="filter.creatorId" placeholder="请选择创建人"
        /></ElFormItem>
        <ElFormItem label="创建时间"
          ><ElDatePicker
            v-model="filter.dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            clearable
        /></ElFormItem>
      </FilterBar>
    </ElCard>
    <ElCard shadow="never" class="table-card">
      <!-- 表头行：操作按钮靠右，条数改由底部分页展示（与爬虫配置等列表一致） -->
      <div class="table-header">
        <div class="actions">
          <ElButton v-if="can('export')" :icon="Document" :loading="busy" @click="exportRows">
            导出 Excel
          </ElButton>
          <ElButton v-if="can('import')" :icon="Upload" @click="importVisible = true">
            批量导入
          </ElButton>
          <ElButton v-if="can('audit-log')" :icon="Tickets" @click="logsVisible = true">
            操作日志
          </ElButton>
          <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="openForm()">
            新增映射
          </ElButton>
        </div>
      </div>
      <div v-loading="loading" class="table-container">
        <ElTable v-if="rows.length" :data="rows" stripe height="100%">
          <ElTableColumn label="配置范围" width="130" align="center">
            <template #default="{ row }">
              {{ row.city ? '市级' : '省级' }}
              <!-- 按市筛选且该市没有单独配置时，列出的是实际生效的省级映射（3.5.8.3-5） -->
              <ElTag v-if="row.inheritedFromProvince" size="small" type="info">沿用省级</ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn label="区域" min-width="220" align="center">
            <template #default="{ row }">{{
              row.city ? `${row.province} / ${row.city}` : row.province
            }}</template>
          </ElTableColumn>
          <ElTableColumn prop="managerName" label="市场人员" min-width="180" align="center" />
          <ElTableColumn prop="creatorName" label="创建人" min-width="140" align="center" />
          <ElTableColumn prop="createTime" label="创建时间" min-width="180" align="center" />
          <ElTableColumn
            v-if="hasAnyRowAction"
            label="操作"
            width="240"
            align="center"
            header-align="center"
            fixed="right"
          >
            <template #default="{ row }">
              <div class="row-actions">
                <ElButton
                  v-if="can('edit')"
                  link
                  type="primary"
                  @click="openForm(row as RegionMarketManager)"
                  >编辑</ElButton
                >
                <ElButton
                  v-if="can('delete')"
                  link
                  type="danger"
                  @click="removeRow(row as RegionMarketManager)"
                  >删除</ElButton
                >
                <AuditLogButton
                  v-if="can('audit-log')"
                  entity-type="regionMarketManager"
                  :entity-id="row.id"
                />
              </div>
            </template>
          </ElTableColumn>
        </ElTable>
        <ElEmpty v-else description="暂无映射关系" />
      </div>
      <!-- 列表分页（3.5.8.3-4），样式与爬虫配置等列表一致 -->
      <div class="pagination-container">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :page-sizes="[10, 20, 50]"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handlePageSizeChange"
          @current-change="load"
        />
      </div>
    </ElCard>
    <ImportDialog
      v-model="importVisible"
      object-name="区域与市场人员映射关系"
      :fields="REGION_MARKET_IMPORT_FIELDS"
      :notice="[
        '配置范围填写省级或市级；省级配置的城市留空。',
        '省份/直辖市和城市请填写标准名称，市场人员填写组织架构中已启用人员的工号、姓名（工号）或姓名；同名人员须带工号。',
        '同一区域可配置多名市场人员，但同一人员不可重复配置。'
      ]"
      :preload="preloadRegionMarketImport"
      :enrich="enrichRegionMarketImportRow"
      :submit-row="submitRegionMarketImportRow"
      @success="handleImportSuccess"
    />
    <MappingLogDrawer v-model="logsVisible" />
    <ElDialog v-model="visible" :title="form.id ? '编辑映射' : '新增映射'" width="560px">
      <ElForm label-width="110px">
        <ElFormItem label="配置范围" required>
          <ElRadioGroup v-model="scope">
            <ElRadio value="province">省级</ElRadio>
            <ElRadio value="city">市级</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem label="省份/直辖市" required
          ><ElCascader
            v-model="region"
            :options="CHINA_REGIONS"
            :props="{ checkStrictly: true, emitPath: true }"
            :show-all-levels="false"
            placeholder="请选择省份/直辖市"
            @change="city = ''"
            style="width: 100%"
        /></ElFormItem>
        <ElFormItem v-if="scope === 'city'" label="城市" required>
          <ElSelect v-model="city" filterable placeholder="请选择城市" style="width: 100%">
            <ElOption
              v-for="option in cityOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="市场人员" required
          ><ElSelect
            v-model="form.managerId"
            filterable
            placeholder="请选择组织架构人员；可对同一区域新增多名人员"
            style="width: 100%"
            ><ElOption
              v-for="user in users"
              :key="user.id"
              :label="user.name"
              :value="user.id" /></ElSelect
        ></ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton @click="visible = false">取消</ElButton
        ><ElButton type="primary" :loading="busy" @click="save">保存</ElButton></template
      >
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { computed, onMounted, reactive, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Document, Plus, Upload } from '@element-plus/icons-vue'
  import { Tickets } from '@element-plus/icons-vue'
  import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { getManagerOptions, type ManagerOption } from '@/api/customer'
  import {
    deleteRegionMarketManager,
    getRegionMarketManagers,
    saveRegionMarketManager,
    type RegionMarketManager
  } from '@/api/regionMarketManager'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import MappingLogDrawer from './components/MappingLogDrawer.vue'
  import { useAuth } from '@/composables/useAuth'
  import {
    REGION_MARKET_IMPORT_FIELDS,
    enrichRegionMarketImportRow,
    preloadRegionMarketImport,
    submitRegionMarketImportRow
  } from './importConfig'
  import FilterBar from '@/components/FilterBar/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'

  defineOptions({ name: 'RegionMarketManager' })

  // 按钮权限：编辑、删除、操作日志全部无权限时隐藏操作列
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:region-market-manager:${action}`)
  const hasAnyRowAction = computed(() => ['edit', 'delete', 'audit-log'].some((a) => can(a)))
  const rows = ref<RegionMarketManager[]>([]),
    users = ref<ManagerOption[]>([]),
    loading = ref(false),
    busy = ref(false)
  // 列表分页状态（3.5.8.3-4）
  const pagination = reactive({ page: 1, pageSize: 10, total: 0 })
  const filter = reactive({
    region: [] as string[],
    managerId: undefined as number | undefined,
    // 创建人存人员档案编号（D82）
    creatorId: null as number | null,
    dateRange: undefined as [string, string] | undefined
  })
  const appliedFilter = ref({
    region: [] as string[],
    managerId: undefined as number | undefined,
    // 创建人存人员档案编号（D82）
    creatorId: null as number | null,
    dateRange: undefined as [string, string] | undefined
  })
  const visible = ref(false),
    importVisible = ref(false),
    region = ref<string[]>([]),
    scope = ref<'province' | 'city'>('city'),
    city = ref('')
  const cityOptions = computed(() => {
    const province = CHINA_REGIONS.find((item) => item.value === region.value[0])
    return province?.children?.length ? province.children : province ? [province] : []
  })
  const logsVisible = ref(false)
  const form = ref<{ id?: number; managerId?: number }>({})
  async function load() {
    loading.value = true
    try {
      const { data } = await getRegionMarketManagers({
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      rows.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (e: any) {
      ElMessage.error(e.message || '获取映射关系失败')
    } finally {
      loading.value = false
    }
  }
  function resetFilter() {
    Object.assign(filter, {
      region: [],
      managerId: undefined,
      creatorId: null,
      dateRange: undefined
    })
  }
  /** 由已生效的筛选条件组装查询参数，列表与导出共用 */
  function buildQuery() {
    const applied = appliedFilter.value
    return {
      province: applied.region[0],
      city: applied.region[1],
      managerId: applied.managerId,
      creatorId: applied.creatorId ?? undefined,
      startTime: applied.dateRange?.[0],
      endTime: applied.dateRange?.[1]
    }
  }
  function handleSearch() {
    appliedFilter.value = {
      ...filter,
      region: [...filter.region],
      dateRange: filter.dateRange ? ([...filter.dateRange] as [string, string]) : undefined
    }
    // 条件变化后从第一页开始查
    pagination.page = 1
    void load()
  }
  function handlePageSizeChange() {
    pagination.page = 1
    void load()
  }
  function handleReset() {
    resetFilter()
    handleSearch()
  }
  function handleImportSuccess() {
    void load()
  }
  function openForm(row?: RegionMarketManager) {
    form.value = row ? { id: row.id, managerId: row.managerId } : {}
    scope.value = row?.city ? 'city' : 'province'
    region.value = row ? [row.province] : []
    city.value = row?.city || ''
    visible.value = true
  }
  async function save() {
    if (!region.value[0] || (scope.value === 'city' && !city.value) || !form.value.managerId) {
      ElMessage.warning('请选择配置范围、区域和市场人员')
      return
    }
    busy.value = true
    try {
      await saveRegionMarketManager({
        id: form.value.id,
        province: region.value[0],
        city: scope.value === 'province' ? '' : city.value,
        managerId: form.value.managerId
      })
      ElMessage.success('映射关系已保存')
      visible.value = false
      await load()
    } catch (e: any) {
      ElMessage.error(e.message || '保存失败')
    } finally {
      busy.value = false
    }
  }
  async function removeRow(row: RegionMarketManager) {
    try {
      await ElMessageBox.confirm(
        `确定删除“${row.city ? `${row.province} / ${row.city}` : `${row.province}（省级）`} - ${row.managerName}”的映射吗？`,
        '提示',
        {
          type: 'warning'
        }
      )
      await deleteRegionMarketManager(row.id)
      ElMessage.success('删除成功')
      // 删除当前页最后一条时回退一页
      if (rows.value.length === 1 && pagination.page > 1) pagination.page--
      await load()
    } catch (e: any) {
      if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除失败')
    }
  }
  async function exportRows() {
    busy.value = true
    try {
      const allRows = await fetchAllPages((page) =>
        getRegionMarketManagers({ ...buildQuery(), ...page })
      )
      const { exportRowsToExcel } = await import('@/utils/exportExcel')
      exportRowsToExcel(
        '区域与市场人员映射关系',
        [
          { prop: 'scope', label: '配置范围' },
          { prop: 'province', label: '省份' },
          { prop: 'city', label: '城市' },
          { prop: 'managerName', label: '市场人员' },
          { prop: 'creatorName', label: '创建人' },
          { prop: 'createTime', label: '创建时间' }
        ],
        allRows.map((row) => ({ ...row, scope: row.city ? '市级' : '省级' }))
      )
      ElMessage.success('导出成功')
    } catch (e: any) {
      ElMessage.error(e.message || '导出失败')
    } finally {
      busy.value = false
    }
  }
  onMounted(async () => {
    await Promise.all([
      load(),
      fetchAllPages((page) => getManagerOptions(undefined, page))
        .then((list) => {
          users.value = list.filter((user) => user.status !== 0)
        })
        .catch((error: any) => ElMessage.error(error.message || '获取市场人员列表失败'))
    ])
  })
</script>

<style scoped lang="scss">
  .page {
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;
  }

  .filter-card {
    flex-shrink: 0;
    border: none !important;
    border-radius: 12px;
    box-shadow: none !important;
  }

  .table-card {
    flex: 1;
    min-height: 0;
    border: none !important;
    border-radius: 12px;
    box-shadow: none !important;

    :deep(.el-card__body) {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
    }
  }

  .table-header {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: flex-end; /* 条数已移到底部分页，操作按钮保持靠右 */
    margin-bottom: 16px;
  }

  .actions {
    display: flex;
    gap: 12px;
  }

  .table-container {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }

  .pagination-container {
    display: flex;
    flex-shrink: 0;
    justify-content: flex-end;
    margin-top: 16px;
  }

  .row-actions {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: flex-start;
    white-space: nowrap;
  }

  :deep(.el-table__row td) {
    padding-top: 6px;
    padding-bottom: 6px;
  }
</style>
