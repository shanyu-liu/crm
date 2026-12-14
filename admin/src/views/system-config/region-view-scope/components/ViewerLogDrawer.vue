<template>
  <ElDrawer v-model="visible" :title="`操作日志 · ${title}`" size="760px" @open="handleOpen">
    <ElTable v-loading="loading" :data="logs" height="100%" stripe>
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
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        @current-change="loadLogs"
        @size-change="handlePageSizeChange"
    /></template>
  </ElDrawer>
</template>

<script setup lang="ts">
  // 查看范围：操作日志汇总抽屉（含默认查看人变更），每次打开回到第一页
  import { computed, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import { errorText } from '@/utils/errorText'
  import { getSystemAuditLogs, type SystemAuditLog } from '@/api/auditLog'

  const props = defineProps<{
    modelValue: boolean
    /** 操作日志实体类型 */
    entity: string
    /** 页面名称，用于抽屉标题 */
    title: string
  }>()
  const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

  const visible = computed({
    get: () => props.modelValue,
    set: (value: boolean) => emit('update:modelValue', value)
  })

  const loading = ref(false),
    logs = ref<SystemAuditLog[]>([]),
    page = ref(1),
    pageSize = ref(20),
    total = ref(0)

  function handleOpen() {
    page.value = 1
    void loadLogs()
  }

  function handlePageSizeChange() {
    page.value = 1
    void loadLogs()
  }

  async function loadLogs() {
    loading.value = true
    try {
      const { data } = await getSystemAuditLogs({
        entityType: props.entity,
        page: page.value,
        pageSize: pageSize.value
      })
      logs.value = data?.list || []
      total.value = data?.pagination?.total || 0
    } catch (e: unknown) {
      ElMessage.error(errorText(e, '获取操作日志失败'))
    } finally {
      loading.value = false
    }
  }
</script>
