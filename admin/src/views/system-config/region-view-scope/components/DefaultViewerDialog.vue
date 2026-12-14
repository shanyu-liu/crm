<template>
  <ElDialog v-model="visible" title="设置默认查看人" width="480px" @open="handleOpen">
    <ElForm label-width="110px">
      <ElFormItem label="默认查看人" required
        ><ElSelect
          v-model="viewerId"
          filterable
          placeholder="请选择组织架构中已启用的人员"
          style="width: 100%"
          ><ElOption
            v-for="user in users"
            :key="user.id"
            :label="personOptionLabel(user)"
            :value="user.id" /></ElSelect
      ></ElFormItem>
    </ElForm>
    <template #footer
      ><ElButton @click="visible = false">取消</ElButton
      ><ElButton type="primary" :loading="busy" @click="save">保存</ElButton></template
    >
  </ElDialog>
</template>

<script setup lang="ts">
  // 查看范围：设置默认查看人弹窗（业务区域未匹配到查看人的数据由默认查看人查看）
  import { computed, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import { errorText } from '@/utils/errorText'
  import { personOptionLabel } from '@/utils/importPerson'
  import type { ManagerOption } from '@/api/customer'
  import {
    saveRegionViewScopeDefaultViewer,
    type RegionViewScopeDefaultViewer,
    type RegionViewScopeKind
  } from '@/api/regionViewScope'

  const props = defineProps<{
    modelValue: boolean
    kind: RegionViewScopeKind
    users: ManagerOption[]
    current: RegionViewScopeDefaultViewer
  }>()
  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'saved', value: RegionViewScopeDefaultViewer): void
  }>()

  const visible = computed({
    get: () => props.modelValue,
    set: (value: boolean) => emit('update:modelValue', value)
  })
  const viewerId = ref<number>()
  const busy = ref(false)

  function handleOpen() {
    // 已停用的默认查看人不在可选列表内，不回填，强制重新选择
    const { viewerId: id, viewerActive } = props.current
    viewerId.value = id && viewerActive ? id : undefined
  }

  async function save() {
    if (!viewerId.value) {
      ElMessage.warning('请选择默认查看人')
      return
    }
    busy.value = true
    try {
      const { data } = await saveRegionViewScopeDefaultViewer(props.kind, {
        viewerId: viewerId.value
      })
      if (data) emit('saved', data)
      ElMessage.success('默认查看人已保存')
      visible.value = false
    } catch (e: unknown) {
      ElMessage.error(errorText(e, '保存失败'))
    } finally {
      busy.value = false
    }
  }
</script>
