<!-- 编辑标书材料弹窗：配置驱动（页面字段编排生效）。
     材料名称/说明走引擎渲染，所属分类走分类树插槽；文件相关字段不可改。仅编辑。 -->
<template>
  <ElDialog
    :model-value="modelValue"
    title="编辑材料信息"
    width="560px"
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
  >
    <!-- v-if 保证每次打开重新挂载，触发引擎按 material 回填 -->
    <DynamicFormRuntime
      v-if="modelValue"
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_material"
      sub-module="material_edit"
      label-width="100px"
      @loaded="onLoaded"
    >
      <!-- 所属分类：平铺分类组装成下拉树 -->
      <template #field:categoryId="{ value, set }">
        <ElTreeSelect
          :model-value="value as number | null"
          :data="categoryTree"
          :props="{ label: 'name', children: 'children' }"
          node-key="id"
          check-strictly
          default-expand-all
          placeholder="请选择所属分类"
          style="width: 100%"
          @update:model-value="set"
        />
      </template>
    </DynamicFormRuntime>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">保存</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import {
    updateMaterial,
    type BiddingMaterial,
    type MaterialCategory
  } from '@/api/biddingMaterial'

  defineOptions({ name: 'EditMaterialDialog' })

  const props = defineProps<{
    modelValue: boolean
    /** 待编辑材料（打开时回填进表单） */
    material: BiddingMaterial | null
    /** 平铺分类列表，用于组装分类下拉树 */
    categories: MaterialCategory[]
  }>()

  const emit = defineEmits<{
    (e: 'update:modelValue', v: boolean): void
    /** 编辑成功，回传更新后的材料 */
    (e: 'success', material: BiddingMaterial): void
  }>()

  // 平铺分类组装成下拉树
  const categoryTree = computed(() => {
    const build = (node: MaterialCategory): any => ({
      id: node.id,
      name: node.name,
      children: props.categories.filter((c) => c.parentId === node.id).map(build)
    })
    return props.categories.filter((c) => c.parentId === null).map(build)
  })

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)

  /** 引擎配置加载完成：用待编辑材料回填 model */
  function onLoaded(_fields: PlacementFieldItem[]) {
    const rt = runtimeRef.value
    const m = props.material
    if (!rt || !m) return
    rt.setModel({
      name: m.name || '',
      categoryId: m.categoryId ?? null,
      description: m.description || ''
    })
  }

  /** 保存：校验 → 取模型 → 更新材料，成功回传更新后的数据并关闭 */
  async function handleSubmit() {
    const rt = runtimeRef.value
    if (!rt || !props.material) return
    const ok = await rt.validate()
    if (!ok) return
    try {
      submitting.value = true
      const model = rt.getModel() as { name: string; categoryId: number | null; description?: string }
      const { data } = await updateMaterial(props.material.id, {
        name: (model.name || '').trim(),
        categoryId: model.categoryId ?? null,
        description: model.description || ''
      })
      ElMessage.success('材料信息已更新')
      emit('update:modelValue', false)
      emit('success', data)
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }
</script>
