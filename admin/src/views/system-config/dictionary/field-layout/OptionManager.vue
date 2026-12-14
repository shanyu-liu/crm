<!-- 编排页「管理选项」入口：按字段定义直接打开字典项管理抽屉，连同其位置/映射弹窗一并承载（3.5.8.8-13） -->
<template>
  <DictItemDrawer
    ref="itemDrawerRef"
    v-model:open="drawerVisible"
    :dict="currentDict"
    @item-changed="emit('item-changed')"
    @open-placement="placementVisible = true"
    @open-mapping="openScopedMapping"
  />
  <!-- 枚举映射配置弹窗：限定当前字典 -->
  <MappingListDialog
    v-model:open="mappingVisible"
    :dict-options="dictOptions"
    :dict-code="currentDict ? dictKeyOf(currentDict) : undefined"
    :dict-name="currentDict?.dictName"
  />
  <!-- 字段位置配置弹窗：按定义 id 汇总该业务字段的全部位置绑定，避免同名编码串位 -->
  <FieldPlacementDialog
    v-model:open="placementVisible"
    :definition-id="currentDict?.id ?? null"
    :dict-code="currentDict?.dictCode || ''"
    :dict-name="currentDict?.dictName || ''"
    @changed="emit('placement-changed')"
  />
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getDictDefinitionDetail, type DictDefinition, type DictOption } from '@/api/dictionary'
  import { getDictEnumOptions } from '@/api/dictionaryEnum'
  import { dictKeyOf } from '@/components/DynamicForm/dataSources'
  import DictItemDrawer from '../components/DictItemDrawer.vue'
  import MappingListDialog from '../components/MappingListDialog.vue'
  import FieldPlacementDialog from '../components/FieldPlacementDialog.vue'

  const emit = defineEmits<{
    /** 字典项增删改后向上通知（编排页画布不读字典项，目前无需监听，保留供后续预览使用） */
    'item-changed': []
    /** 位置绑定启停/删除/新增后向上通知：画布展示的正是绑定，需由编排页重拉 */
    'placement-changed': []
  }>()

  const drawerVisible = ref(false)
  const placementVisible = ref(false)
  const mappingVisible = ref(false)
  const currentDict = ref<DictDefinition | null>(null)
  // 映射弹窗的可选字典：首次打开映射时才拉取，取全量（含停用）以回显旧映射的字典名
  const dictOptions = ref<DictOption[]>([])
  const itemDrawerRef = ref<{ refreshOverview: () => void } | null>(null)
  // open 的请求序号，用于丢弃过期响应
  let openRequest = 0

  // 位置/映射弹窗叠在抽屉之上，关闭后刷新抽屉概览摘要（绑定数可能已变）
  watch([placementVisible, mappingVisible], ([placement, mapping], [prevP, prevM]) => {
    const justClosed = (prevP && !placement) || (prevM && !mapping)
    if (justClosed && drawerVisible.value) itemDrawerRef.value?.refreshOverview()
  })

  /** 打开限定当前字典的映射配置 */
  async function openScopedMapping() {
    if (!dictOptions.value.length) {
      try {
        const { data } = await getDictEnumOptions({ all: 1 })
        dictOptions.value = data || []
      } catch {
        dictOptions.value = []
        // 不静默：否则用户只看到空下拉，不知道是加载失败
        ElMessage.warning('可选字典加载失败，映射下拉暂无选项')
      }
    }
    mappingVisible.value = true
  }

  /**
   * 按字段定义 id 打开选项管理抽屉
   * @param defId 位置项关联的字典分类 id；不能按 dictCode 反查（跨模块同名编码会命中别的定义）
   */
  async function open(defId: number | null | undefined) {
    if (!defId) {
      ElMessage.warning('该字段缺少字段定义关联，无法管理选项')
      return
    }
    // 快速连点多个字段时只认最后一次请求，丢弃先发后至的过期响应
    const requestId = ++openRequest
    try {
      const { data } = await getDictDefinitionDetail(defId)
      if (requestId !== openRequest) return
      if (!data) throw new Error('未找到该字段的定义记录')
      currentDict.value = data
      drawerVisible.value = true
    } catch (error: unknown) {
      if (requestId !== openRequest) return
      ElMessage.error(error instanceof Error ? error.message : '未找到该字段的定义记录')
    }
  }

  defineExpose({ open })
</script>
