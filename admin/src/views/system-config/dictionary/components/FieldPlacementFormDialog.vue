<!-- 字段位置绑定新增/编辑弹窗：级联选择菜单→子页面→子模块，必填跟随该位置配置 -->
<template>
  <ElDialog
    :model-value="open"
    :title="isEditing ? '编辑位置绑定' : '新增位置绑定'"
    width="520px"
    append-to-body
    @update:model-value="handleClose"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
      <ElFormItem label="所属字段">
        <span>{{ dictName }}</span>
      </ElFormItem>
      <ElFormItem label="配置位置" prop="path">
        <ElCascader
          v-model="form.path"
          :options="cascaderOptions"
          :props="cascaderProps"
          placeholder="请选择 菜单 / 子页面 / 子模块"
          filterable
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="是否必填" prop="required">
        <ElRadioGroup v-model="form.required">
          <ElRadio :value="1">必填</ElRadio>
          <ElRadio :value="0">非必填</ElRadio>
        </ElRadioGroup>
      </ElFormItem>
      <ElFormItem label="状态" prop="status">
        <ElRadioGroup v-model="form.status">
          <ElRadio :value="1">启用</ElRadio>
          <ElRadio :value="0">停用</ElRadio>
        </ElRadioGroup>
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="handleClose(false)">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules, type CascaderOption } from 'element-plus'
  import {
    addFieldPlacement,
    updateFieldPlacement,
    type DictFieldPlacement,
    type PlacementNode
  } from '@/api/dictionary'
  import { supportsPlacementField } from '@/config/placementFieldSupport'
  import { errorText } from '@/utils/errorText'

  const props = defineProps<{
    open: boolean
    /** 当前字段编码 */
    dictCode: string
    /** 当前字段名称（展示用） */
    dictName: string
    /** 位置目录树（菜单→子页面→子模块） */
    catalog: PlacementNode[]
    /** 编辑目标，null 表示新增 */
    editData: DictFieldPlacement | null
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    success: []
  }>()

  const cascaderProps = { value: 'value', label: 'label', children: 'children' } as const

  // PlacementNode 结构与 CascaderOption 一致，断言以满足级联组件类型
  const cascaderOptions = computed(
    () =>
      props.catalog.map((menu) => ({
        ...menu,
        children: menu.children?.map((page) => ({
          ...page,
          children: page.children?.map((position) => ({
            ...position,
            disabled: !supportsPlacementField(
              {
                menu: menu.value,
                subPage: page.value,
                subModule: position.value
              },
              props.dictCode
            )
          }))
        }))
      })) as CascaderOption[]
  )

  const formRef = ref<FormInstance>()
  const submitLoading = ref(false)
  const isEditing = ref(false)

  const initialForm = () => ({
    id: undefined as number | undefined,
    // 级联选中路径 [menu, subPage, subModule]
    path: [] as string[],
    required: 0,
    status: 1
  })
  const form = reactive(initialForm())

  const formRules: FormRules = {
    path: [
      {
        required: true,
        validator: (_r, value, cb) =>
          Array.isArray(value) && value.length === 3
            ? cb()
            : cb(new Error('请选择完整的 菜单/子页面/子模块')),
        trigger: 'change'
      }
    ]
  }

  /** 根据级联路径解析各级显示名 */
  function resolveNames(path: string[]) {
    const [menu, subPage, subModule] = path
    const menuNode = props.catalog.find((n) => n.value === menu)
    const subPageNode = menuNode?.children?.find((n) => n.value === subPage)
    const subModuleNode = subPageNode?.children?.find((n) => n.value === subModule)
    return {
      menu,
      menuName: menuNode?.label || '',
      subPage,
      subPageName: subPageNode?.label || '',
      subModule,
      subModuleName: subModuleNode?.label || ''
    }
  }

  // 打开时回填
  watch(
    () => props.open,
    (val) => {
      if (!val) return
      isEditing.value = !!props.editData
      if (props.editData) {
        Object.assign(form, {
          id: props.editData.id,
          path: [props.editData.menu, props.editData.subPage, props.editData.subModule],
          required: props.editData.required,
          status: props.editData.status
        })
      }
    }
  )

  function handleClose(val: boolean) {
    if (!val) emit('update:open', false)
  }

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      const names = resolveNames(form.path)
      if (!supportsPlacementField(names, props.dictCode)) {
        ElMessage.warning('该位置不支持该字段，无法绑定')
        return
      }
      const payload = {
        dictCode: props.dictCode,
        ...names,
        required: form.required,
        status: form.status
      }
      if (isEditing.value && form.id) {
        await updateFieldPlacement({ ...payload, id: form.id })
        ElMessage.success('位置绑定已保存')
      } else {
        await addFieldPlacement(payload)
        ElMessage.success('位置绑定已保存')
      }
      emit('update:open', false)
      emit('success')
    } catch (error: unknown) {
      // 表单校验失败抛的是字段对象（无 message），不额外提示
      const message = errorText(error, '')
      if (message) ElMessage.error(message)
    } finally {
      submitLoading.value = false
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
