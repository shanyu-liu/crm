<!-- 快捷入口挂件：常用功能宫格，点击跳转对应业务页面 -->
<template>
  <div class="quick-actions annot-workbench-index-field-quick-actions-widget">
    <button
      v-for="action in actions"
      :key="action.key"
      type="button"
      class="action-cell"
      @click="goPath(action.path)"
    >
      <span class="action-icon">
        <ElIcon><component :is="resolveIcon(action.icon)" /></ElIcon>
      </span>
      <span class="action-label">{{ action.label }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
  // 快捷入口：配置化功能入口，图标按名映射，路由跳转
  import { useRouter } from 'vue-router'
  import { Aim, OfficeBuilding, Document, User, Files, Location } from '@element-plus/icons-vue'
  import type { QuickActionItem } from '@/types/workbench-widget'

  const router = useRouter()

  // 图标映射表，避免动态字符串解析
  const iconMap = { Aim, OfficeBuilding, Document, User, Files, Location }

  // 按图标名取组件，未匹配返回 null 不渲染
  function resolveIcon(name: string) {
    return (iconMap as Record<string, unknown>)[name] ?? null
  }

  // 快捷入口配置（路径均对应真实存在的菜单路由，新增入口在此追加）
  const actions: QuickActionItem[] = [
    { key: 'opportunity', label: '商机管理', icon: 'Aim', path: '/opportunity/list' },
    { key: 'bidding', label: '招投标', icon: 'OfficeBuilding', path: '/bidding/list' },
    { key: 'contract', label: '合同管理', icon: 'Document', path: '/contract/list' },
    { key: 'customer', label: '客户档案', icon: 'User', path: '/customer/archive' },
    { key: 'material', label: '标书材料', icon: 'Files', path: '/bidding/material' },
    { key: 'visit', label: '拜访记录', icon: 'Location', path: '/customer/visit' }
  ]

  function goPath(path: string) {
    if (path) router.push(path)
  }
</script>

<style lang="scss" scoped>
  .quick-actions {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    height: 100%;
    overflow: auto;

    .action-cell {
      display: flex;
      flex-direction: column;
      gap: 8px;
      align-items: center;
      justify-content: center;
      padding: 12px 6px;
      cursor: pointer;
      background: var(--el-fill-color-light);
      border: 0;
      border-radius: 8px;

      &:hover {
        background: var(--el-color-primary-light-9);

        .action-icon {
          color: var(--el-color-primary);
        }
      }

      .action-icon {
        display: inline-flex;
        color: var(--el-text-color-regular);

        .el-icon {
          font-size: 22px;
        }
      }

      .action-label {
        font-size: 12px;
        color: var(--el-text-color-primary);
      }
    }
  }
</style>
