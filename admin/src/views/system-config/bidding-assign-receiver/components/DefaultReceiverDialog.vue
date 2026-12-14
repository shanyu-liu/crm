<template>
  <ElDialog v-model="visible" title="设置默认接收人" width="480px" @open="handleOpen">
    <ElForm label-width="110px">
      <ElFormItem label="默认接收人" required
        ><ElSelect
          v-model="receiverId"
          filterable
          placeholder="请选择已启用且具备招投标立项分配菜单权限的人员"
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
  // 招投标立项分配接收人：设置默认接收人弹窗（业务区域未匹配到接收人时的兜底）
  import { computed, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import { errorText } from '@/utils/errorText'
  import { personOptionLabel } from '@/utils/importPerson'
  import type { ManagerOption } from '@/api/customer'
  import {
    saveBiddingAssignDefaultReceiver,
    type BiddingAssignDefaultReceiver
  } from '@/api/biddingAssignReceiver'

  const props = defineProps<{
    modelValue: boolean
    users: ManagerOption[]
    current: BiddingAssignDefaultReceiver
  }>()
  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'saved', value: BiddingAssignDefaultReceiver): void
  }>()

  const visible = computed({
    get: () => props.modelValue,
    set: (value: boolean) => emit('update:modelValue', value)
  })
  const receiverId = ref<number>()
  const busy = ref(false)

  function handleOpen() {
    // 已停用或缺立项分配菜单权限的默认接收人不在可选列表内，不回填，强制重新选择
    const { receiverId: id, receiverActive, receiverHasMenu } = props.current
    receiverId.value = id && receiverActive && receiverHasMenu !== false ? id : undefined
  }

  async function save() {
    if (!receiverId.value) {
      ElMessage.warning('请选择默认接收人')
      return
    }
    busy.value = true
    try {
      const { data } = await saveBiddingAssignDefaultReceiver({ receiverId: receiverId.value })
      if (data) emit('saved', data)
      ElMessage.success('默认接收人已保存')
      visible.value = false
    } catch (e: unknown) {
      ElMessage.error(errorText(e, '保存失败'))
    } finally {
      busy.value = false
    }
  }
</script>
