<!-- 字段定义新增/编辑窗口：字段编码创建后不可改，编码全局唯一由后端校验 -->
<template>
  <ElDrawer
    :model-value="open"
    :title="isEditing ? '编辑字段定义' : '新增字段定义'"
    size="1600px"
    @update:model-value="handleClose"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="112px">
      <!-- 标签与字段列表列一致：字段编码 / 字段名称 / 控件类型（3.5.8.8-14） -->
      <ElFormItem label="字段编码" prop="dictCode">
        <ElInput
          v-model="form.dictCode"
          placeholder="如 customer_category，创建后不可修改"
          maxlength="50"
          :disabled="isEditing"
        />
      </ElFormItem>
      <ElFormItem label="字段名称" prop="dictName">
        <ElInput v-model="form.dictName" placeholder="请输入字段名称" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="控件类型" prop="fieldType">
        <ElSelect
          fit-input-width
          v-model="form.fieldType"
          placeholder="请选择控件类型"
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
          {{
            isEditing
              ? '控件类型创建后不可修改'
              : '下拉单选、下拉多选、单选组、多选组、级联选择需维护字典项作为选项'
          }}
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
          :disabled="locationLocked"
          style="width: 100%"
        />
        <div v-if="locationLocked" class="form-tip">
          该字段已在所属位置编排，不可修改所属位置，请先移除编排
        </div>
      </ElFormItem>
      <!-- 是否必填：该字段在所属位置录入时是否为必填项 -->
      <ElFormItem label="是否必填" prop="required">
        <ElRadioGroup v-model="form.required">
          <ElRadio :value="1">必填</ElRadio>
          <ElRadio :value="0">非必填</ElRadio>
        </ElRadioGroup>
        <!-- 编辑时提示：改必填会同步到所属位置已编排的该字段 -->
        <div v-if="isEditing" class="form-tip">保存后，所属位置上已编排的该字段同步为新值</div>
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
      管理位置：编辑态才有（新增时字段还没有任何位置）。
      位置级操作统一在字段位置配置弹窗里做，与字段表「使用范围」同一入口、同一计数口径；
      表单改的是本条定义，弹窗管的是该字段在全系统的位置绑定，故用分隔线区隔。
    -->
    <template v-if="isEditing && positionGroup">
      <ElDivider />
      <div class="position-entry">
        <ElButton link type="primary" @click="emit('open-placement')">
          管理位置（{{ positionGroup.placementCount }} 处）
        </ElButton>
        <!-- 同一编码承载不同名称时提示撞义 -->
        <p v-if="positionGroup.codeAliases.length" class="notice-line">
          <ElIcon><WarningFilled /></ElIcon>
          <span>{{ aliasNotice }}</span>
          <span class="notice-values">{{ positionGroup.codeAliases.join('、') }}</span>
        </p>
      </div>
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
    type PlacementNode
  } from '@/api/dictionary'
  import { WarningFilled } from '@element-plus/icons-vue'
  import { errorText } from '@/utils/errorText'
  import FieldTypePreview from './FieldTypePreview.vue'

  const props = defineProps<{
    open: boolean
    /** 编辑目标，null 表示新增 */
    editData: DictDefinition | null
    /**
     * 该字段的聚合行，用于显示「管理位置（N 处）」与撞义提示。
     * 与 editData 分开传：editData 是被编辑的那一条定义，
     * positionGroup 是业务字段在全系统的聚合（含 editData 自身那条）。
     */
    positionGroup?: DictFieldGroup | null
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    success: []
    /** 打开字段位置配置弹窗，由父级承载（与字段表「使用范围」同一弹窗） */
    'open-placement': []
  }>()

  // 撞义提示前半句：编码与另承载的含义数，含义列表单独着色
  const aliasNotice = computed(() => {
    const group = props.positionGroup
    return group ? `编码 ${group.dictCode} 另承载 ${group.codeAliases.length} 种含义：` : ''
  })

  const formRef = ref<FormInstance>()
  const submitLoading = ref(false)
  const isEditing = ref(false)
  // 选项型字段的真实启用选项，供样式预览
  const sampleItems = ref<string[]>([])
  // 所属位置目录（菜单→子页面→子模块），与字段位置配置复用同一套
  const catalog = ref<PlacementNode[]>([])

  // 编辑态下本定义已有编排在用时锁定所属位置：编排按「编码 + 位置」关联定义，
  // 改位置会让原位置编排落到其他同编码定义或变成未配置位置（服务端同样拦截）。
  // 以详情返回的 locationUsage 为准（与服务端同口径，含降级解析的外部编排），缺省时按聚合行判断
  const locationLocked = computed(() => {
    if (!isEditing.value) return false
    const usage = props.editData?.locationUsage
    if (usage != null) return usage > 0
    return !!props.positionGroup?.positions.some(
      (p) => p.definitionId === form.id && p.placementId != null
    )
  })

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
      { required: true, message: '请输入字段编码', trigger: 'blur' },
      { min: 2, max: 50, message: '字段编码长度为2-50个字符', trigger: 'blur' }
    ],
    dictName: [
      { required: true, message: '请输入字段名称', trigger: 'blur' },
      { min: 2, max: 50, message: '字段名称长度为2-50个字符', trigger: 'blur' }
    ],
    fieldType: [{ required: true, message: '请选择控件类型', trigger: 'change' }],
    path: [
      {
        required: true,
        validator: (_r, value, cb) =>
          // 三级均须非空，与服务端「所属位置不能为空」同口径
          Array.isArray(value) && value.length === 3 && value.every(Boolean)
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
        ElMessage.success('字段定义已保存')
      } else {
        await addDictDefinition(payload)
        ElMessage.success('字段定义已保存')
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
    // 一并清掉预览选项，否则下次新增会闪出上一个字段的选项
    sampleItems.value = []
  }
</script>

<style lang="scss" scoped>
  // 字段类型、所属位置下方的辅助说明文字
  .field-type-tip,
  .form-tip {
    margin-top: 4px;
    font-size: 12px;
    line-height: 1.4;
    color: var(--el-text-color-secondary);
  }

  // 管理位置入口与撞义提示
  .position-entry {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .notice-line {
    display: flex;
    align-items: center;
    gap: 4px;
    margin: 0;
    font-size: 12px;
    color: var(--el-color-warning);
  }

  .notice-values {
    color: var(--el-text-color-regular);
  }
</style>
