<!-- 枚举映射配置弹窗：配置上级字典→下级字典的联动关系，明细子表逐条配置上级项→下级项(多选) -->
<template>
  <ElDialog
    :model-value="open"
    :title="isEditing ? '编辑枚举映射' : '新增枚举映射'"
    width="720px"
    @update:model-value="handleClose"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="90px">
      <ElFormItem label="映射名称" prop="mappingName">
        <ElInput v-model="form.mappingName" placeholder="如 客户大类→客户小类" maxlength="50" />
      </ElFormItem>
      <div class="dict-select-row">
        <ElFormItem label="上级字典" prop="parentDictCode">
          <ElSelect
            fit-input-width
            v-model="form.parentDictCode"
            placeholder="请选择上级字典"
            filterable
            :disabled="isEditing"
            style="width: 220px"
            @change="handleParentDictChange"
          >
            <ElOption
              v-for="d in selectableOptions"
              :key="d.dictCode"
              :label="optionLabel(d)"
              :value="d.dictCode"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="下级字典" prop="childDictCode">
          <ElSelect
            fit-input-width
            v-model="form.childDictCode"
            placeholder="请选择下级字典"
            filterable
            :disabled="isEditing"
            style="width: 220px"
            @change="handleChildDictChange"
          >
            <ElOption
              v-for="d in selectableOptions"
              :key="d.dictCode"
              :label="optionLabel(d)"
              :value="d.dictCode"
            />
          </ElSelect>
        </ElFormItem>
      </div>

      <!-- 映射明细子表 -->
      <ElFormItem label="映射明细" prop="mappingItems">
        <div class="mapping-detail">
          <div class="detail-toolbar">
            <ElButton
              type="primary"
              size="small"
              :icon="Plus"
              :disabled="!canAddRow"
              @click="openItemDialog(null)"
            >
              添加映射行
            </ElButton>
            <span v-if="!canAddRow" class="tip-text">请先选择上级字典和下级字典</span>
          </div>
          <ElTable :data="form.mappingItems" border size="small" empty-text="暂无映射明细，请添加">
            <ElTableColumn label="上级字典项" min-width="200" align="center" show-overflow-tooltip>
              <template #default="{ row }">{{ parentItemName(row.parentItemId) }}</template>
            </ElTableColumn>
            <ElTableColumn
              label="下级字典项（可多选）"
              min-width="280"
              align="center"
              show-overflow-tooltip
            >
              <template #default="{ row }">{{ childItemNames(row.childItemIds) }}</template>
            </ElTableColumn>
            <ElTableColumn label="操作" width="110" align="left">
              <template #default="{ row, $index }">
                <div class="op-actions">
                  <ElButton link type="primary" @click="openItemDialog(row as MappingItem, $index)"
                    >编辑</ElButton
                  >
                  <ElButton link type="danger" @click="removeRow($index)">删除</ElButton>
                </div>
              </template>
            </ElTableColumn>
          </ElTable>
        </div>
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

    <!-- 映射明细二级弹窗 -->
    <MappingItemSubDialog
      v-model="itemDialogVisible"
      :item="editingItem"
      :parent-items="parentItems"
      :child-items="childItems"
      @save="saveItem"
    />
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    addDictMapping,
    updateDictMapping,
    getDictItemList,
    type DictMapping,
    type DictOption
  } from '@/api/dictionary'
  import MappingItemSubDialog, { type MappingItem } from './MappingItemSubDialog.vue'

  const props = defineProps<{
    open: boolean
    /** 字典分类下拉选项 */
    dictOptions: DictOption[]
    /** 编辑目标，null 表示新增 */
    editData: DictMapping | null
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    success: []
  }>()

  const formRef = ref<FormInstance>()
  const submitLoading = ref(false)
  const isEditing = ref(false)
  const parentItems = ref<{ id: number; itemName: string }[]>([])
  const childItems = ref<{ id: number; itemName: string }[]>([])

  const initialForm = () => ({
    id: undefined as number | undefined,
    mappingName: '',
    parentDictCode: '',
    childDictCode: '',
    status: 1,
    mappingItems: [] as MappingItem[]
  })
  const form = reactive(initialForm())

  const canAddRow = computed(() => !!form.parentDictCode && !!form.childDictCode)

  // 下拉可选字典：新增只列启用且有启用项的；编辑时字典不可改，全量保留以回显旧映射
  const selectableOptions = computed(() =>
    isEditing.value
      ? props.dictOptions
      : props.dictOptions.filter((d) => d.status !== 0 && (d.itemCount ?? 0) > 0)
  )

  /** 下拉显示名：带模块区分同名字典（客户与关键人都有「所属类别」） */
  function optionLabel(d: DictOption) {
    return d.module ? `${d.dictName}（${d.module}）` : d.dictName
  }

  const validateMappingItems = (_rule: any, value: any[], callback: (e?: Error) => void) => {
    if (!value.length) return callback(new Error('请至少配置一条映射明细'))
    const invalid = value.some((r) => !r.parentItemId || !r.childItemIds?.length)
    if (invalid) return callback(new Error('每条明细需选择上级字典项和至少一个下级字典项'))
    callback()
  }

  const formRules: FormRules = {
    mappingName: [
      { required: true, message: '请输入映射名称', trigger: 'blur' },
      { min: 2, max: 50, message: '映射名称长度为2-50个字符', trigger: 'blur' }
    ],
    parentDictCode: [{ required: true, message: '请选择上级字典', trigger: 'change' }],
    childDictCode: [{ required: true, message: '请选择下级字典', trigger: 'change' }],
    status: [{ required: true, message: '请选择状态', trigger: 'change' }],
    mappingItems: [{ validator: validateMappingItems, trigger: 'change' }]
  }

  /** 加载指定字典下的启用字典项 */
  async function loadItems(dictCode: string) {
    if (!dictCode) return []
    try {
      const { data } = await getDictItemList(dictCode)
      return (data?.list || [])
        .filter((it) => it.status === 1)
        .map((it) => ({ id: it.id, itemName: it.itemName }))
    } catch {
      return []
    }
  }

  async function handleParentDictChange() {
    parentItems.value = await loadItems(form.parentDictCode)
    // 上级字典变更后清空已选明细，避免脏数据
    form.mappingItems = []
  }

  async function handleChildDictChange() {
    childItems.value = await loadItems(form.childDictCode)
    form.mappingItems.forEach((r) => (r.childItemIds = []))
  }

  // 映射明细子表：二级弹窗新增/编辑
  const itemDialogVisible = ref(false)
  const editingItem = ref<MappingItem | null>(null)
  const editingItemIndex = ref(-1)
  /** 打开映射明细弹窗：row 为空表示新增，否则编辑对应行 */
  function openItemDialog(row: MappingItem | null, index = -1) {
    editingItem.value = row
      ? { parentItemId: row.parentItemId, childItemIds: [...row.childItemIds] }
      : null
    editingItemIndex.value = index
    itemDialogVisible.value = true
  }
  /** 二级弹窗保存回调：按索引替换或追加到映射子表 */
  function saveItem(data: MappingItem) {
    if (editingItemIndex.value >= 0) {
      form.mappingItems.splice(editingItemIndex.value, 1, data)
    } else {
      form.mappingItems.push(data)
    }
  }
  function removeRow(index: number) {
    form.mappingItems.splice(index, 1)
  }

  /** 上级字典项 id → 名称 */
  function parentItemName(id: number | null) {
    return parentItems.value.find((p) => p.id === id)?.itemName || '-'
  }
  /** 下级字典项 id 数组 → 名称串 */
  function childItemNames(ids: number[]) {
    if (!ids?.length) return '-'
    return ids
      .map((id) => childItems.value.find((c) => c.id === id)?.itemName)
      .filter(Boolean)
      .join('、')
  }

  // 打开时回填
  watch(
    () => props.open,
    async (val) => {
      if (!val) return
      isEditing.value = !!props.editData
      if (props.editData) {
        const d = props.editData
        Object.assign(form, {
          id: d.id,
          mappingName: d.mappingName,
          parentDictCode: d.parentDictCode,
          childDictCode: d.childDictCode,
          status: d.status,
          mappingItems: d.mappingItems.map((m) => ({
            parentItemId: m.parentItemId,
            childItemIds: [...m.childItemIds]
          }))
        })
        parentItems.value = await loadItems(d.parentDictCode)
        childItems.value = await loadItems(d.childDictCode)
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
      const payload = {
        ...form,
        mappingItems: form.mappingItems.map((r) => ({
          parentItemId: r.parentItemId as number,
          childItemIds: r.childItemIds
        }))
      }
      if (isEditing.value && form.id) {
        await updateDictMapping({ ...payload, id: form.id })
        ElMessage.success('枚举映射已保存')
      } else {
        await addDictMapping(payload)
        ElMessage.success('枚举映射已保存')
      }
      emit('update:open', false)
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
    parentItems.value = []
    childItems.value = []
  }
</script>

<style lang="scss" scoped>
  .dict-select-row {
    display: flex;
    gap: 16px;
  }

  .mapping-detail {
    width: 100%;

    .detail-toolbar {
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .tip-text {
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }
  }
</style>
