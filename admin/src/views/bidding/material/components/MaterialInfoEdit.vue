<!-- 标书材料基本信息编辑表单：配置驱动（页面字段编排生效）。
     材料名称/说明走引擎渲染，所属分类走分类树插槽；文件相关字段不可改。仅编辑。
     通过 ref 暴露 submit()，成功回传更新后的材料，对外契约与商机 InfoEdit 一致。 -->
<template>
  <div class="material-info-edit">
    <!-- v-if 保证每次进入编辑重新挂载，触发引擎按 material 回填 -->
    <DynamicFormRuntime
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
          filterable
          :model-value="value as number"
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
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import {
    updateMaterial,
    type BiddingMaterial,
    type MaterialCategory
  } from '@/api/biddingMaterial'

  defineOptions({ name: 'MaterialInfoEdit' })

  const props = defineProps<{
    /** 待编辑材料（进入编辑时回填进表单） */
    material: BiddingMaterial | null
    /** 平铺分类列表，用于组装分类下拉树 */
    categories: MaterialCategory[]
  }>()

  const emit = defineEmits<{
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
      materialName: m.materialName || '',
      categoryId: m.categoryId ?? null,
      description: m.description || ''
    })
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true 并回传更新后的材料 */
  async function submit(): Promise<boolean> {
    const rt = runtimeRef.value
    if (!rt || !props.material) return false
    const ok = await rt.validate()
    if (!ok) return false
    try {
      submitting.value = true
      const model = rt.getModel() as {
        materialName: string
        categoryId: number | null
        description?: string
      }
      const { data } = await updateMaterial(props.material.id, {
        materialName: (model.materialName || '').trim(),
        categoryId: model.categoryId ?? null,
        description: model.description || ''
      })
      ElMessage.success('材料信息已更新')
      emit('success', data)
      return true
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  // material 变化时触发引擎重新加载配置（onLoaded 负责回填）
  watch(
    () => props.material,
    () => runtimeRef.value?.reload(),
    { immediate: true }
  )

  defineExpose({ submit, submitting })
</script>

<style lang="scss" scoped>
  .material-info-edit {
    display: flex;
    flex-direction: column;
  }
</style>
