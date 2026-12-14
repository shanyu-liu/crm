<!-- 回收站页签（按角色权限控制）：展示已删除材料，支持恢复到正式库或彻底删除 -->
<template>
  <div class="recycle-bin-tab">
    <!-- 工具栏：名称搜索 -->
    <div class="tab-toolbar">
      <ElInput
        v-model="filterName"
        placeholder="输入材料名称搜索"
        clearable
        class="toolbar-search"
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      >
        <template #append>
          <ElButton :icon="Search" @click="handleSearch" />
        </template>
      </ElInput>
    </div>

    <!-- 回收站表格：列表列走配置驱动,categoryName兜底走引擎,操作走#actions -->
    <div class="table-container">
      <DynamicTable
        menu="bidding"
        sub-page="bidding_material"
        sub-module="recycle_bin_column"
        :data="tableData as unknown as Record<string, unknown>[]"
        :data-loading="loading"
        height="100%"
        :action-width="160"
        empty-text="回收站为空"
      >
        <template #actions="{ row }">
          <ElButton link type="primary" @click="handleRestore(row as BiddingMaterial)"
            >恢复</ElButton
          >
          <ElButton link type="danger" @click="handlePurge(row as BiddingMaterial)"
            >彻底删除</ElButton
          >
        </template>
      </DynamicTable>
    </div>

    <!-- 分页 -->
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

    <!-- 恢复材料：须选择所属分类 -->
    <ElDrawer v-model="restoreVisible" title="恢复材料" size="1600px">
      <ElForm ref="restoreFormRef" :model="restoreForm" :rules="restoreRules" label-width="100px">
        <ElFormItem label="材料名称">
          <span>{{ restoreTarget?.materialName }}</span>
        </ElFormItem>
        <ElFormItem label="所属分类" prop="categoryId">
          <ElTreeSelect
            filterable
            v-model="restoreForm.categoryId"
            :data="categoryTree"
            :props="{ label: 'name', children: 'children' }"
            node-key="id"
            check-strictly
            default-expand-all
            placeholder="请选择所属分类"
            style="width: 100%"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="restoreVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="restoreLoading" @click="submitRestore">确定</ElButton>
      </template>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, nextTick } from 'vue'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import {
    getRecycleList,
    getCategoryList,
    restoreMaterial,
    purgeMaterial,
    type BiddingMaterial,
    type MaterialCategory
  } from '@/api/biddingMaterial'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'MaterialRecycleBinTab' })

  const emit = defineEmits<{
    /** 恢复材料后通知父组件刷新正式库 */
    (e: 'changed'): void
  }>()

  const loading = ref(false)
  const tableData = ref<BiddingMaterial[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterName = ref('')

  /** 拉取回收站列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getRecycleList({
        name: filterName.value || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取回收站列表失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  // 恢复抽屉：恢复时须重新选择所属分类（原分类可能已被删除）
  const categories = ref<MaterialCategory[]>([])
  const restoreVisible = ref(false)
  const restoreLoading = ref(false)
  const restoreTarget = ref<BiddingMaterial | null>(null)
  const restoreFormRef = ref<FormInstance>()
  const restoreForm = reactive({ categoryId: null as number | null })
  const restoreRules: FormRules = {
    categoryId: [{ required: true, message: '请选择所属分类', trigger: 'change' }]
  }

  // 平铺分类组装成下拉树
  const categoryTree = computed(() => {
    const build = (node: MaterialCategory): any => ({
      id: node.id,
      name: node.name,
      children: categories.value.filter((c) => c.parentId === node.id).map(build)
    })
    return categories.value.filter((c) => c.parentId === null).map(build)
  })

  /** 打开恢复抽屉：拉取最新分类，原分类仍存在时默认选中 */
  async function handleRestore(row: BiddingMaterial) {
    try {
      const { data } = await getCategoryList()
      categories.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取分类失败')
      return
    }
    restoreTarget.value = row
    restoreForm.categoryId = categories.value.some((c) => c.id === row.categoryId)
      ? row.categoryId
      : null
    restoreVisible.value = true
    // 抽屉内容常驻，改值会触发下拉的 change 校验（post flush），须等其跑完再清
    await nextTick()
    restoreFormRef.value?.clearValidate()
  }

  /** 提交恢复：恢复到所选分类 */
  async function submitRestore() {
    if (!restoreTarget.value) return
    const valid = await restoreFormRef.value?.validate().catch(() => false)
    if (!valid) return
    restoreLoading.value = true
    try {
      await restoreMaterial(restoreTarget.value.id, {
        categoryId: restoreForm.categoryId as number
      })
      ElMessage.success('已恢复')
      restoreVisible.value = false
      fetchList()
      emit('changed')
    } catch (error: any) {
      ElMessage.error(error.message || '恢复失败')
    } finally {
      restoreLoading.value = false
    }
  }

  /** 彻底删除（不可恢复） */
  async function handlePurge(row: BiddingMaterial) {
    try {
      await ElMessageBox.confirm(
        `确定彻底删除材料「${row.materialName}」吗？此操作不可恢复。`,
        '彻底删除',
        {
          type: 'warning',
          confirmButtonText: '彻底删除',
          confirmButtonClass: 'el-button--danger'
        }
      )
      await purgeMaterial(row.id)
      ElMessage.success('已彻底删除')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  // 由父组件在页签激活时调用
  defineExpose({ fetchList })
</script>

<style lang="scss" scoped>
  .recycle-bin-tab {
    display: flex;
    flex-direction: column;
    height: 100%;

    .tab-toolbar {
      display: flex;
      flex-shrink: 0;
      gap: 12px;
      align-items: center;
      margin-bottom: 16px;

      .toolbar-search {
        width: 260px;
      }
    }

    .table-container {
      flex: 1;
      overflow: hidden;
    }

    .pagination-container {
      display: flex;
      flex-shrink: 0;
      justify-content: flex-end;
      margin-top: 16px;
    }
  }
</style>
