<!-- 字典分类新增/编辑弹窗：字典编码创建后不可改，编码全局唯一由后端校验 -->
<template>
  <ElDrawer
    :model-value="open"
    :title="isEditing ? '编辑位置定义' : '新增字典分类'"
    size="1600px"
    @update:model-value="handleClose"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="112px">
      <ElFormItem label="字典编码" prop="dictCode">
        <ElInput
          v-model="form.dictCode"
          placeholder="如 customer_category，创建后不可修改"
          maxlength="50"
          :disabled="isEditing"
        />
      </ElFormItem>
      <ElFormItem label="字典名称" prop="dictName">
        <ElInput v-model="form.dictName" placeholder="请输入字典名称" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="字段类型" prop="fieldType">
        <ElSelect
          fit-input-width
          v-model="form.fieldType"
          placeholder="请选择字段类型"
          filterable
          :disabled="isEditing"
          style="width: 100%"
          @change="handleFieldTypeChange"
        >
          <ElOption
            v-for="t in FIELD_TYPE_OPTIONS"
            :key="t.value"
            :label="t.label"
            :value="t.value"
          />
        </ElSelect>
        <div class="field-type-tip">
          {{ isEditing ? '字段类型创建后不可修改' : '仅「下拉」类型需维护字典项作为选项' }}
        </div>
      </ElFormItem>

      <!-- 附件上传：配置允许的文件格式（不选表示不限） -->
      <ElFormItem v-if="form.fieldType === 'file'" label="允许文件格式" prop="fileFormats">
        <ElSelect
          fit-input-width
          v-model="form.fileFormats"
          multiple
          filterable
          placeholder="不选则不限文件格式"
          style="width: 100%"
        >
          <ElOption
            v-for="f in FILE_FORMAT_OPTIONS"
            :key="f.value"
            :label="`${f.label}（${f.exts}）`"
            :value="f.value"
          />
        </ElSelect>
      </ElFormItem>

      <!-- 是否可搜索：仅下拉类型有效，控制业务表单下拉框是否支持关键词检索 -->
      <ElFormItem v-if="form.fieldType === 'select'" label="是否可搜索" prop="searchable">
        <ElRadioGroup v-model="form.searchable">
          <ElRadio :value="1">可搜索</ElRadio>
          <ElRadio :value="0">仅下拉</ElRadio>
        </ElRadioGroup>
        <div class="field-type-tip">开启后业务表单中可输入关键词过滤选项，关闭则只能下拉选择</div>
      </ElFormItem>

      <!-- 字段类型预览：实时展示该类型在业务表单中的录入样式，选项型喂真实字典项 -->
      <ElFormItem label="样式预览">
        <FieldTypePreview
          :field-type="form.fieldType"
          :file-formats="form.fileFormats"
          :searchable="form.searchable"
          :sample-items="sampleItems"
        />
      </ElFormItem>

      <ElFormItem label="所属位置" prop="path">
        <ElCascader
          v-model="form.path"
          :options="cascaderOptions"
          :props="cascaderProps"
          placeholder="请选择 菜单 / 子页面 / 子模块"
          filterable
          style="width: 100%"
        />
      </ElFormItem>
      <!-- 是否必填：该字段在所属位置录入时是否为必填项 -->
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
      <ElFormItem label="备注" prop="remark">
        <ElInput
          v-model="form.remark"
          type="textarea"
          :rows="3"
          placeholder="请输入备注"
          maxlength="500"
          show-word-limit
        />
      </ElFormItem>
    </ElForm>

    <!--
      出现位置：编辑态才有（新增时字段还没有任何位置）。
      放在表单之后而非另开抽屉——项目约定抽屉不套抽屉，且这里的位置级操作与上方表单
      作用范围不同（表单改的是本条定义，这里管的是该字段在全系统的其他位置），
      故与表单分区并列，用分隔线与标题明确区隔。
    -->
    <template v-if="isEditing && positionGroup">
      <ElDivider />
      <DictFieldPositions
        :group="positionGroup"
        :editing-id="form.id"
        @edit-position="emit('edit-position', $event)"
        @toggle-status="emit('toggle-status', $event)"
        @delete="emit('delete-position', $event)"
        @go-layout="emit('go-layout', $event)"
      />
    </template>

    <template #footer>
      <ElButton @click="handleClose(false)">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules, type CascaderOption } from 'element-plus'
  import {
    addDictDefinition,
    updateDictDefinition,
    getPlacementCatalog,
    getDictItemList,
    FIELD_TYPE_OPTIONS,
    FILE_FORMAT_OPTIONS,
    OPTION_BASED_TYPES,
    type DictDefinition,
    type DictFieldGroup,
    type DictFieldPosition,
    type PlacementNode
  } from '@/api/dictionary'
  import FieldTypePreview from './FieldTypePreview.vue'
  import DictFieldPositions from './DictFieldPositions.vue'

  const props = defineProps<{
    open: boolean
    /** 编辑目标，null 表示新增 */
    editData: DictDefinition | null
    /**
     * 该字段的聚合行，用于在抽屉内呈现「出现位置」。
     * 与 editData 分开传：editData 是被编辑的那一条定义，
     * positionGroup 是业务字段在全系统的所有位置（含 editData 自身那条）。
     */
    positionGroup?: DictFieldGroup | null
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    success: []
    /** 以下三项为位置级操作，由父级执行（涉及列表重取与路由跳转） */
    'toggle-status': [position: DictFieldPosition]
    'delete-position': [position: DictFieldPosition]
    'go-layout': [position: DictFieldPosition]
    'edit-position': [definitionId: number]
  }>()

  const formRef = ref<FormInstance>()
  const submitLoading = ref(false)
  const isEditing = ref(false)
  // 选项型字段的真实启用选项，供样式预览
  const sampleItems = ref<string[]>([])
  // 所属位置目录（菜单→子页面→子模块），与字段位置配置复用同一套
  const catalog = ref<PlacementNode[]>([])

  const cascaderProps = { value: 'value', label: 'label', children: 'children' } as const
  // PlacementNode 结构与 CascaderOption 一致，断言以满足级联组件类型
  const cascaderOptions = computed(() => catalog.value as unknown as CascaderOption[])

  const initialForm = () => ({
    id: undefined as number | undefined,
    dictCode: '',
    dictName: '',
    // 级联选中路径 [menu, subPage, subModule]
    path: [] as string[],
    // 字段类型默认下拉，创建后不可改
    fieldType: 'select' as DictDefinition['fieldType'],
    // 附件上传允许的文件格式，仅 file 类型有效
    fileFormats: [] as string[],
    // 下拉是否可搜索，仅 select 类型有效，默认仅下拉
    searchable: 0,
    // 该字段在所属位置是否必填，默认非必填
    required: 0,
    status: 1,
    remark: ''
  })
  const form = reactive(initialForm())

  const formRules: FormRules = {
    dictCode: [
      { required: true, message: '请输入字典编码', trigger: 'blur' },
      { min: 2, max: 50, message: '字典编码长度为2-50个字符', trigger: 'blur' }
    ],
    dictName: [
      { required: true, message: '请输入字典名称', trigger: 'blur' },
      { min: 2, max: 50, message: '字典名称长度为2-50个字符', trigger: 'blur' }
    ],
    fieldType: [{ required: true, message: '请选择字段类型', trigger: 'change' }],
    path: [
      {
        required: true,
        validator: (_r, value, cb) =>
          Array.isArray(value) && value.length === 3
            ? cb()
            : cb(new Error('请选择完整的 菜单/子页面/子模块')),
        trigger: 'change'
      }
    ],
    status: [{ required: true, message: '请选择状态', trigger: 'change' }]
  }

  /**
   * 样式预览的真实选项（最多 5 个启用字典项）。
   * 仅编辑态取数：新增时字典项还不存在，FieldTypePreview 自会用「选项一/二/三」兜底。
   */
  async function loadSampleItems() {
    const def = props.editData
    if (!def || !OPTION_BASED_TYPES.includes(def.fieldType)) {
      sampleItems.value = []
      return
    }
    try {
      // 字典项按字典键挂载：配了枚举字典取 enumCode，否则取自身 dictCode
      const { data } = await getDictItemList(def.enumCode || def.dictCode)
      sampleItems.value = (data?.list || [])
        .filter((it) => it.status === 1)
        .slice(0, 5)
        .map((it) => it.itemName)
    } catch {
      sampleItems.value = []
    }
  }

  /** 加载所属位置目录（仅首次） */
  async function loadCatalog() {
    if (catalog.value.length) return
    try {
      const { data } = await getPlacementCatalog()
      catalog.value = data || []
    } catch {
      catalog.value = []
    }
  }

  /** 根据级联路径解析各级显示名（与字段位置配置一致） */
  function resolveNames(path: string[]) {
    const [menu, subPage, subModule] = path
    const menuNode = catalog.value.find((n) => n.value === menu)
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

  // 打开时回填数据
  watch(
    () => [props.open, props.editData] as const,
    ([open]) => {
      if (!open) return
      loadCatalog()
      loadSampleItems()
      isEditing.value = !!props.editData
      if (props.editData) {
        Object.assign(form, {
          id: props.editData.id,
          dictCode: props.editData.dictCode,
          dictName: props.editData.dictName,
          path: [props.editData.menu, props.editData.subPage, props.editData.subModule],
          fieldType: props.editData.fieldType,
          fileFormats: [...(props.editData.fileFormats || [])],
          searchable: props.editData.searchable ?? 0,
          required: props.editData.required ?? 0,
          status: props.editData.status,
          remark: props.editData.remark
        })
      }
    }
  )

  function handleClose(val: boolean) {
    if (!val) emit('update:open', false)
  }

  /** 字段类型切换：切到非附件类型时清空文件格式，切到非下拉类型时重置可搜索 */
  function handleFieldTypeChange(val: DictDefinition['fieldType']) {
    if (val !== 'file') form.fileFormats = []
    if (val !== 'select') form.searchable = 0
  }

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      // 级联路径解析为所属位置六字段后再提交，path 本身不入库
      const { path, ...rest } = form
      const payload = { ...rest, ...resolveNames(path) }
      if (isEditing.value && form.id) {
        await updateDictDefinition({ ...payload, id: form.id })
        ElMessage.success('字典分类已保存')
      } else {
        await addDictDefinition(payload)
        ElMessage.success('字典分类已保存')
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
    // 一并清掉预览选项，否则下次新增会闪出上一个字段的选项
    sampleItems.value = []
  }
</script>

<style lang="scss" scoped>
  // 字段类型下方的辅助说明文字
  .field-type-tip {
    margin-top: 4px;
    font-size: 12px;
    line-height: 1.4;
    color: var(--el-text-color-secondary);
  }
</style>
