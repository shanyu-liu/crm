<!-- 标书材料库：知识库检索与管理流程分区 -->
<template>
  <div class="bidding-material">
    <ElTabs v-model="activeTab" class="workspace-tabs" @tab-change="handleTabChange">
      <!-- 知识库：按分类查找材料，搜索和预览集中在同一工作区 -->
      <ElTabPane label="知识库" name="library">
        <div class="library-view">
          <div class="material-layout">
            <div class="layout-main">
              <MaterialListPanel ref="materialPanelRef" :category-id="selectedCategoryId">
                <template #filter>
                  <CategoryTree ref="categoryTreeRef" @select="handleCategorySelect" />
                </template>
              </MaterialListPanel>
            </div>
          </div>
        </div>
      </ElTabPane>

      <!-- 管理中心：将低频治理流程收在次级导航，知识浏览不再与管理页签混排 -->
      <ElTabPane label="管理中心" name="manage">
        <div class="management-view">
          <ElTabs
            v-model="activeManageTab"
            class="management-tabs"
            @tab-change="handleManagementTabChange"
          >
            <ElTabPane label="上传审核" name="audit">
              <AuditTab
                ref="auditTabRef"
                :can-audit="currentUser.canAudit"
                :current-user-id="currentUser.id"
                @changed="refreshMaterialPanel"
              />
            </ElTabPane>

            <ElTabPane v-if="canCategory" label="分类配置" name="category">
              <CategoryConfigTab ref="categoryConfigRef" @changed="refreshCategoryTree" />
            </ElTabPane>

            <ElTabPane v-if="currentUser.canRecycle" label="回收站" name="recycle">
              <RecycleBinTab ref="recycleTabRef" @changed="refreshMaterialPanel" />
            </ElTabPane>
          </ElTabs>
        </div>
      </ElTabPane>
    </ElTabs>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, nextTick, onMounted } from 'vue'
  import { getMaterialCurrentUser } from '@/api/biddingMaterial'
  import { useAuth } from '@/composables/useAuth'
  import CategoryTree from './components/CategoryTree.vue'
  import MaterialListPanel from './components/MaterialListPanel.vue'
  import AuditTab from './components/AuditTab.vue'
  import CategoryConfigTab from './components/CategoryConfigTab.vue'
  import RecycleBinTab from './components/RecycleBinTab.vue'

  defineOptions({ name: 'BiddingMaterial' })

  // 按钮权限：分类配置页签按 bidding:material:category 控制
  const { hasAuth } = useAuth()
  const canCategory = computed(() => hasAuth('bidding:material:category'))

  const activeTab = ref('library')
  const activeManageTab = ref('audit')
  const selectedCategoryId = ref(0)
  // 当前用户（含是否管理员，控制回收站页签可见性）
  const currentUser = reactive({
    // 人员档案编号：上传审核页签据此识别上传人本人
    id: null as number | null,
    name: '',
    isAdmin: false,
    canAudit: false,
    canRecycle: false,
    canBorrowApprove: false
  })

  const categoryTreeRef = ref<InstanceType<typeof CategoryTree>>()
  const materialPanelRef = ref<InstanceType<typeof MaterialListPanel>>()
  const auditTabRef = ref<InstanceType<typeof AuditTab>>()
  const categoryConfigRef = ref<InstanceType<typeof CategoryConfigTab>>()
  const recycleTabRef = ref<InstanceType<typeof RecycleBinTab>>()

  /** 分类筛选变更：切换列表结果 */
  function handleCategorySelect(categoryId: number) {
    selectedCategoryId.value = categoryId
  }

  /** 页签切换时按需刷新对应页签数据 */
  function handleTabChange(name: string | number) {
    nextTick(() => {
      if (name === 'manage') handleManagementTabChange(activeManageTab.value)
      else if (name === 'library') materialPanelRef.value?.fetchList()
    })
  }

  /** 管理中心按需刷新当前分区，避免无关列表重复请求。 */
  function handleManagementTabChange(name: string | number) {
    nextTick(() => {
      if (name === 'audit') auditTabRef.value?.fetchList()
      else if (name === 'category') categoryConfigRef.value?.fetchList()
      else if (name === 'recycle') recycleTabRef.value?.fetchList()
    })
  }

  /** 审核/恢复后刷新材料管理页签（下次切回时已是最新） */
  function refreshMaterialPanel() {
    materialPanelRef.value?.fetchList()
  }

  /** 分类配置变更后刷新知识库筛选器，同时同步上传弹窗的分类下拉 */
  function refreshCategoryTree() {
    categoryTreeRef.value?.loadCategories()
    materialPanelRef.value?.loadCategories()
  }

  /** 加载当前用户，判断是否管理员 */
  async function loadCurrentUser() {
    try {
      const { data } = await getMaterialCurrentUser()
      if (data) Object.assign(currentUser, data)
    } catch {
      Object.assign(currentUser, {
        id: null,
        isAdmin: false,
        canAudit: false,
        canRecycle: false,
        canBorrowApprove: false
      })
    }
  }

  onMounted(() => {
    loadCurrentUser()
    // 知识库首屏加载
    nextTick(() => materialPanelRef.value?.init())
  })
</script>

<style lang="scss" scoped>
  .bidding-material {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;

    .workspace-tabs {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;

      :deep(.el-tabs__content) {
        flex: 1;
        min-height: 0;
        overflow: hidden;
      }

      :deep(.el-tab-pane) {
        height: 100%;
      }
    }

    .library-view,
    .management-view {
      height: 100%;
      padding: 12px 16px 16px;
      background: var(--el-bg-color);
      border: 1px solid var(--el-border-color-lighter);
      border-radius: 10px;
    }

    .material-layout {
      height: 100%;
      min-height: 0;

      .layout-main {
        width: 100%;
        height: 100%;
        overflow: hidden;
      }
    }

    .management-view {
      :deep(.el-tabs) {
        display: flex;
        flex-direction: column;
        height: 100%;
      }

      :deep(.el-tabs__content) {
        flex: 1;
        min-height: 0;
        overflow: hidden;
      }

      :deep(.el-tab-pane) {
        height: 100%;
      }
    }
  }

  @media (max-width: 900px) {
    .bidding-material {
      .library-view,
      .management-view {
        padding: 10px;
      }
    }
  }
</style>
