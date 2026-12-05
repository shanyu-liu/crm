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
            placeholder="搜索并选择客户经理"
          >
            <ElOption v-for="user in users" :key="user.id" :label="user.name" :value="user.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建人"
          ><ElInput v-model="filter.creatorName" clearable placeholder="按创建人筛选"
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
      <!-- 表头行：统计摘要靠左、操作按钮靠右，与其他配置页一致不额外占一行 -->
      <div class="table-header">
        <span class="result-summary"
          >共 {{ rows.length }} 条配置，覆盖 {{ provinceCount }} 个省级地区</span
        >
        <div class="actions">
          <ElButton :icon="Document" :loading="busy" @click="exportRows">导出 Excel</ElButton>
          <ElButton :icon="Upload" @click="importVisible = true">批量导入</ElButton>
          <ElButton :icon="Tickets" @click="openAllLogs">操作日志</ElButton>
          <ElButton type="primary" :icon="Plus" @click="openForm()">新增映射</ElButton>
        </div>
      </div>
      <div v-loading="loading" class="table-container">
        <ElTable v-if="rows.length" :data="rows" stripe height="100%">
          <ElTableColumn label="配置范围" width="130" align="center">
            <template #default="{ row }">{{ row.city ? '市级' : '省级' }}</template>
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
            label="操作"
            width="240"
            align="center"
            header-align="center"
            fixed="right"
          >
            <template #default="{ row }">
              <div class="row-actions">
                <ElButton link type="primary" @click="openForm(row as RegionMarketManager)"
                  >编辑</ElButton
                >
                <ElButton link type="danger" @click="removeRow(row as RegionMarketManager)"
                  >删除</ElButton
                >
                <AuditLogButton entity-type="regionMarketManager" :entity-id="row.id" />
              </div>
            </template>
          </ElTableColumn>
        </ElTable>
        <ElEmpty v-else description="暂无映射关系" />
      </div>
    </ElCard>
    <ImportDialog
      v-model="importVisible"
      object-name="区域与市场人员映射关系"
      :fields="REGION_MARKET_IMPORT_FIELDS"
      :notice="[
        '配置范围填写省级或市级；省级配置的城市留空。',
        '省份/直辖市和城市请填写标准名称，市场人员填写组织架构中的在职人员姓名。',
        '同一区域可配置多名市场人员，但同一人员不可重复配置。'
      ]"
      :preload="preloadRegionMarketImport"
      :enrich="enrichRegionMarketImportRow"
      :submit-row="submitRegionMarketImportRow"
      @success="handleImportSuccess"
    />
    <ElDrawer v-model="logsVisible" title="操作日志 · 区域与市场人员映射关系" size="760px">
      <ElTable v-loading="logsLoading" :data="logs" height="100%" stripe>
        <ElTableColumn type="expand"
          ><template #default="{ row }"
            ><ElTable :data="row.changes" size="small"
              ><ElTableColumn prop="label" label="变更字段" width="180" /><ElTableColumn
                prop="before"
                label="变更前" /><ElTableColumn prop="after" label="变更后" /></ElTable></template
        ></ElTableColumn>
        <ElTableColumn prop="createTime" label="时间" width="170" /><ElTableColumn
          prop="entityName"
          label="区域"
          min-width="160"
        /><ElTableColumn prop="actionLabel" label="操作" width="90" /><ElTableColumn
          prop="operator"
          label="操作人"
          width="110"
        /><ElTableColumn prop="summary" label="变更摘要" min-width="220" show-overflow-tooltip />
      </ElTable>
      <template #footer
        ><ElPagination
          v-model:current-page="logPage"
          v-model:page-size="logPageSize"
          :total="logTotal"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="loadLogs"
          @size-change="handleLogPageSizeChange"
      /></template>
    </ElDrawer>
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
  import { getSystemAuditLogs, type SystemAuditLog } from '@/api/auditLog'
  import {
    REGION_MARKET_IMPORT_FIELDS,
    enrichRegionMarketImportRow,
    preloadRegionMarketImport,
    submitRegionMarketImportRow
  } from './importConfig'
  import FilterBar from '@/components/FilterBar/index.vue'

  defineOptions({ name: 'RegionMarketManager' })
  const rows = ref<RegionMarketManager[]>([]),
    users = ref<ManagerOption[]>([]),
    loading = ref(false),
    busy = ref(false)
  const provinceCount = computed(() => new Set(rows.value.map((row) => row.province)).size)
  const filter = reactive({
    region: [] as string[],
    managerId: undefined as number | undefined,
    creatorName: '',
    dateRange: undefined as [string, string] | undefined
  })
  const appliedFilter = ref({
    region: [] as string[],
    managerId: undefined as number | undefined,
    creatorName: '',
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
  const logsVisible = ref(false),
    logsLoading = ref(false),
    logs = ref<SystemAuditLog[]>([]),
    logPage = ref(1),
    logPageSize = ref(20),
    logTotal = ref(0)
  const form = ref<{ id?: number; managerId?: number }>({})
  async function load() {
    loading.value = true
    try {
      const regionFilter = appliedFilter.value.region
      rows.value = await fetchAllPages((page) =>
        getRegionMarketManagers({
          province: regionFilter[0],
          city: regionFilter[1],
          managerId: appliedFilter.value.managerId,
          creatorName: appliedFilter.value.creatorName || undefined,
          startTime: appliedFilter.value.dateRange?.[0],
          endTime: appliedFilter.value.dateRange?.[1],
          ...page
        })
      )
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
      creatorName: '',
      dateRange: undefined
    })
  }
  function handleSearch() {
    appliedFilter.value = {
      ...filter,
      region: [...filter.region],
      dateRange: filter.dateRange ? ([...filter.dateRange] as [string, string]) : undefined
    }
    void load()
  }
  function handleReset() {
    resetFilter()
    handleSearch()
  }
  function handleLogPageSizeChange() {
    logPage.value = 1
    void loadLogs()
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
      await load()
    } catch (e: any) {
      if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除失败')
    }
  }
  async function openAllLogs() {
    logsVisible.value = true
    logPage.value = 1
    await loadLogs()
  }
  async function loadLogs() {
    logsLoading.value = true
    try {
      const { data } = await getSystemAuditLogs({
        entityType: 'regionMarketManager',
        page: logPage.value,
        pageSize: logPageSize.value
      })
      logs.value = data?.list || []
      logTotal.value = data?.pagination?.total || 0
    } catch (e: any) {
      ElMessage.error(e.message || '获取操作日志失败')
    } finally {
      logsLoading.value = false
    }
  }
  async function exportRows() {
    busy.value = true
    try {
      const regionFilter = appliedFilter.value.region
      const allRows = await fetchAllPages((page) =>
        getRegionMarketManagers({
          province: regionFilter[0],
          city: regionFilter[1],
          managerId: appliedFilter.value.managerId,
          creatorName: appliedFilter.value.creatorName || undefined,
          startTime: appliedFilter.value.dateRange?.[0],
          endTime: appliedFilter.value.dateRange?.[1],
          ...page
        })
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
        .catch((error: any) => ElMessage.error(error.message || '获取客户经理列表失败'))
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
    justify-content: space-between;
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

  .result-summary {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .province-list {
    border-top: none;
  }

  .province-heading {
    display: flex;
    gap: 10px;
    align-items: center;
    font-weight: 600;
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
