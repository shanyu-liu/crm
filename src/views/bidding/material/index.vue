<!-- 标书材料库（知识库式）：材料管理（左树右表）/ 上传审核 / 借阅审批 / 分类配置 / 回收站（仅管理员） -->
<template>
  <div class="bidding-material">
    <ElCard shadow="never" class="material-card">
      <ElTabs v-model="activeTab" class="material-tabs" @tab-change="handleTabChange">
        <!-- 材料管理：左侧分类树 + 右侧材料列表 -->
        <ElTabPane label="材料管理" name="material">
          <div class="material-layout">
            <div class="layout-aside">
              <CategoryTree
                ref="categoryTreeRef"
                @select="handleCategorySelect"
                @changed="handleTreeCategoryChanged"
              />
            </div>
            <div class="layout-main">
              <MaterialListPanel ref="materialPanelRef" :category-id="selectedCategoryId" />
            </div>
          </div>
        </ElTabPane>

        <!-- 上传审核 -->
        <ElTabPane label="上传审核" name="audit">
          <AuditTab ref="auditTabRef" @changed="refreshMaterialPanel" />
        </ElTabPane>

        <!-- 借阅审批 -->
        <ElTabPane label="借阅审批" name="borrow">
          <BorrowAuditTab ref="borrowTabRef" />
        </ElTabPane>

        <!-- 分类配置 -->
        <ElTabPane label="分类配置" name="category">
          <CategoryConfigTab ref="categoryConfigRef" @changed="refreshCategoryTree" />
        </ElTabPane>

        <!-- 回收站：仅管理员可见 -->
        <ElTabPane v-if="currentUser.isAdmin" label="回收站" name="recycle">
          <RecycleBinTab ref="recycleTabRef" @changed="refreshMaterialPanel" />
        </ElTabPane>
      </ElTabs>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, nextTick, onMounted } from 'vue'
  import { getMaterialCurrentUser } from '@/api/biddingMaterial'
  import CategoryTree from './components/CategoryTree.vue'
  import MaterialListPanel from './components/MaterialListPanel.vue'
  import AuditTab from './components/AuditTab.vue'
  import BorrowAuditTab from './components/BorrowAuditTab.vue'
  import CategoryConfigTab from './components/CategoryConfigTab.vue'
  import RecycleBinTab from './components/RecycleBinTab.vue'

  defineOptions({ name: 'BiddingMaterial' })

  const activeTab = ref('material')
  const selectedCategoryId = ref(0)
  // 当前用户（含是否管理员，控制回收站页签可见性）
  const currentUser = reactive({ name: '', isAdmin: false })

  const categoryTreeRef = ref<InstanceType<typeof CategoryTree>>()
  const materialPanelRef = ref<InstanceType<typeof MaterialListPanel>>()
  const auditTabRef = ref<InstanceType<typeof AuditTab>>()
  const borrowTabRef = ref<InstanceType<typeof BorrowAuditTab>>()
  const categoryConfigRef = ref<InstanceType<typeof CategoryConfigTab>>()
  const recycleTabRef = ref<InstanceType<typeof RecycleBinTab>>()

  /** 分类树选中：切换右侧列表筛选 */
  function handleCategorySelect(categoryId: number) {
    selectedCategoryId.value = categoryId
  }

  /** 页签切换时按需刷新对应页签数据 */
  function handleTabChange(name: string | number) {
    nextTick(() => {
      if (name === 'audit') auditTabRef.value?.fetchList()
      else if (name === 'borrow') borrowTabRef.value?.fetchList()
      else if (name === 'category') categoryConfigRef.value?.fetchList()
      else if (name === 'recycle') recycleTabRef.value?.fetchList()
      else if (name === 'material') materialPanelRef.value?.fetchList()
    })
  }

  /** 审核/恢复后刷新材料管理页签（下次切回时已是最新） */
  function refreshMaterialPanel() {
    materialPanelRef.value?.fetchList()
  }

  /** 分类配置变更后刷新左侧分类树，同时同步材料管理页上传弹窗的分类下拉 */
  function refreshCategoryTree() {
    categoryTreeRef.value?.loadCategories()
    materialPanelRef.value?.loadCategories()
  }

  /** 左侧分类树自身增删改后：同步上传弹窗分类下拉并刷新列表（重命名会影响列表分类名展示） */
  function handleTreeCategoryChanged() {
    materialPanelRef.value?.loadCategories()
    materialPanelRef.value?.fetchList()
  }

  /** 加载当前用户，判断是否管理员 */
  async function loadCurrentUser() {
    try {
      const { data } = await getMaterialCurrentUser()
      if (data) Object.assign(currentUser, data)
    } catch {
      currentUser.isAdmin = false
    }
  }

  onMounted(() => {
    loadCurrentUser()
    // 材料管理页签首屏加载
    nextTick(() => materialPanelRef.value?.init())
  })
</script>

<style lang="scss" scoped>
  .bidding-material {
    height: 100%;
    display: flex;
    flex-direction: column;

    .material-card {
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
    }

    .material-tabs {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;

      :deep(.el-tabs__content) {
        flex: 1;
        overflow: hidden;
      }

      :deep(.el-tab-pane) {
        height: 100%;
      }
    }

    // 材料管理页签：左树右表布局
    .material-layout {
      height: 100%;
      display: flex;
      gap: 16px;

      .layout-aside {
        flex-shrink: 0;
        width: 240px;
        border-right: 1px solid var(--el-border-color-lighter);
        padding-right: 16px;
      }

      .layout-main {
        flex: 1;
        overflow: hidden;
      }
    }
  }
</style>

