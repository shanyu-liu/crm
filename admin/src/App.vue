<template>
  <!-- message.grouping：请求层与页面 catch 对同一错误各弹一次时合并为一条（带计数），不叠两条 -->
  <ElConfigProvider
    size="default"
    :locale="locales[language]"
    :z-index="3000"
    :message="{ grouping: true }"
  >
    <RouterView></RouterView>
    <!-- 操作日志抽屉：全局单实例，各页面通过 AuditLogButton / useAuditHistory 唤起 -->
    <OperationHistoryDrawer />
  </ElConfigProvider>
</template>

<script setup lang="ts">
  import { useUserStore } from './store/modules/user'
  import OperationHistoryDrawer from './components/OperationHistoryDrawer/index.vue'
  import zh from 'element-plus/es/locale/lang/zh-cn'
  import en from 'element-plus/es/locale/lang/en'
  import { systemUpgrade } from './utils/sys'

  import { setThemeTransitionClass } from './utils/theme/animation'
  import { checkStorageCompatibility } from './utils/storage'

  const userStore = useUserStore()
  const { language } = storeToRefs(userStore)

  const locales = {
    zh: zh,
    en: en
  }

  onBeforeMount(() => {
    setThemeTransitionClass(true)
  })

  onMounted(() => {
    // 检查存储兼容性
    checkStorageCompatibility()
    // 提升暗黑主题下页面刷新视觉体验
    setThemeTransitionClass(false)
    // 系统升级
    systemUpgrade()
  })
</script>
