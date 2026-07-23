<!-- 客户组织树查看抽屉：树形展示客户完整组织结构，节点显示名称/状态/负责人 -->
<template>
  <ElDrawer v-model="visible" title="客户组织树" size="680px">
    <div v-loading="loading" class="org-tree-wrap">
      <ElTree
        v-if="treeData.length"
        :data="treeData"
        :props="{ label: 'name', children: 'children' }"
        node-key="id"
        default-expand-all
        highlight-current
      >
        <template #default="{ data }">
          <div class="tree-node">
            <span class="node-name">{{ data.name }}</span>
            <ElTag
              :type="statusTagMap[data.customerStatus]?.tagType"
              size="small"
              disable-transitions
            >
              {{ statusTagMap[data.customerStatus]?.label }}
            </ElTag>
            <span class="node-owner">负责人：{{ data.ownerName }}</span>
          </div>
        </template>
      </ElTree>
      <ElEmpty v-else description="暂无客户组织数据" />
    </div>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getCustomerTree, type Customer } from '@/api/customer'

  defineOptions({ name: 'CustomerOrgTreeDrawer' })

  const props = defineProps<{ open: boolean }>()
  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  const visible = ref(false)
  const loading = ref(false)
  const treeData = ref<Customer[]>([])

  const statusTagMap: Record<
    number,
    { label: string; tagType: 'info' | 'primary' | 'success' | 'danger' }
  > = {
    1: { label: '潜在', tagType: 'info' },
    2: { label: '意向', tagType: 'primary' },
    3: { label: '成交', tagType: 'success' },
    4: { label: '流失', tagType: 'danger' }
  }

  // 抽屉显隐与父组件双向同步
  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) loadTree()
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 加载客户组织树 */
  async function loadTree() {
    loading.value = true
    try {
      const { data } = await getCustomerTree()
      treeData.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取组织树失败')
    } finally {
      loading.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .org-tree-wrap {
    height: 100%;
    overflow: auto;

    .tree-node {
      display: flex;
      align-items: center;
      gap: 10px;

      .node-name {
        font-weight: 500;
        color: var(--el-text-color-primary);
      }

      .node-owner {
        color: var(--el-text-color-secondary);
        font-size: 12px;
      }
    }
  }
</style>
