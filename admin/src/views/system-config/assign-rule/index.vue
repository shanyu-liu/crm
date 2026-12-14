<!-- 线索分配规则配置页：仅一份线索分配规则，爬虫线索审核有效后同样按此规则分配 -->
<template>
  <div class="assign-rule">
    <RegionAssignRuleCard
      title="线索分配规则"
      summary="按地域匹配，同地域多人轮流分配。未匹配的线索转入公海池。"
      tip="适用于合同到期、投标未中标产生的线索（开启按市场人员分配时优先分给市场人员），以及审核有效的爬虫线索；手工录入、批量导入的线索直接归当前登录人，不按本规则分配。客户单位不参与分配，线索转商机时沿用线索负责人。"
      :user-options="userOptions"
      :user-options-ready="userOptionsReady"
      :load-api="getClueAssignConfig"
      :save-api="saveClueAssignConfig"
      :can-action="can"
    >
      <template #audit-action>
        <AuditLogButton
          v-if="can('audit-log')"
          toolbar
          entity-type="clueAssignRule"
          :entity-id="1"
        />
      </template>
    </RegionAssignRuleCard>
  </div>
</template>

<script setup lang="ts">
  import { ref, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { getClueAssignConfig, saveClueAssignConfig } from '@/api/clue'
  import RegionAssignRuleCard from './components/RegionAssignRuleCard.vue'
  import type { RegionAssignmentUser } from './regionAssignmentExcel'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'AssignRule' })

  // 按钮权限：卡片内导出、导入、新增、编辑、启停、删除按本页权限码控制
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:assign-rule:${action}`)

  const userOptions = ref<RegionAssignmentUser[]>([])
  const userOptionsReady = ref(false)

  async function loadUsers() {
    try {
      const list = await fetchAllPages((p) => getUserList(p))
      userOptions.value = list.map(({ id, name, username, code, status }) => ({
        id,
        name: name || username || '',
        username: username || '',
        code: String(code ?? '').trim(),
        status: Number(status)
      }))
      userOptionsReady.value = true
    } catch {
      ElMessage.error('人员列表加载失败，请刷新页面后再编辑或导入导出')
    }
  }

  onMounted(loadUsers)
</script>

<style lang="scss" scoped>
  /* 卡片内表格依赖父级定高来滚动，原由页签内容区提供 */
  .assign-rule {
    height: 100%;
    min-height: 0;
  }
</style>
