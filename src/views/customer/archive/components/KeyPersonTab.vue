<!-- 客户关键人信息页签：某客户下关键人的列表展示与新增/变更/删除 -->
<template>
  <div class="key-person-tab">
    <!-- 工具栏：筛选 + 新增 -->
    <div class="tab-toolbar">
      <div class="toolbar-filters">
        <ElInput
          v-model="filterName"
          placeholder="按姓名筛选"
          clearable
          :prefix-icon="Search"
          style="width: 180px"
          @input="handleFilter"
        />
        <ElSelect
          v-model="filterStatus"
          placeholder="状态"
          clearable
          style="width: 120px"
          @change="fetchList"
        >
          <ElOption
            v-for="s in KEY_PERSON_STATUS_OPTIONS"
            :key="s.value"
            :label="s.label"
            :value="s.value"
          />
        </ElSelect>
      </div>
      <ElButton type="primary" :icon="Plus" :disabled="!customerId" @click="handleAdd"
        >新增关键人</ElButton
      >
    </div>

    <!-- 关键人列表 -->
    <ElTable
      v-loading="loading"
      :data="list"
      border
      stripe
      size="small"
      empty-text="暂无关键人信息"
      style="width: 100%"
    >
      <ElTableColumn prop="name" label="姓名" width="90" show-overflow-tooltip />
      <ElTableColumn prop="category" label="所属类别" width="90" align="center">
        <template #default="{ row }">{{ row.category || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn prop="department" label="所在部门" min-width="120" show-overflow-tooltip />
      <ElTableColumn prop="title" label="职务层级" width="90" align="center" />
      <ElTableColumn prop="phone" label="联系电话" min-width="120" />
      <ElTableColumn prop="attitude" label="对我方态度" width="100" align="center">
        <template #default="{ row }">
          <ElTag
            v-if="row.attitude"
            :type="attitudeTagMap[row.attitude] || 'info'"
            size="small"
            disable-transitions
          >
            {{ row.attitude }}
          </ElTag>
          <span v-else>-</span>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="personality" label="性格类型" min-width="100" show-overflow-tooltip>
        <template #default="{ row }">{{ row.personality || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn prop="hobby" label="个人爱好" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.hobby || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn prop="birthday" label="生日" width="110" align="center">
        <template #default="{ row }">{{ row.birthday || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn prop="creatorName" label="录入人" width="90" />
      <ElTableColumn prop="creatorDept" label="录入部门" min-width="100" show-overflow-tooltip />
      <ElTableColumn prop="status" label="状态" width="80" align="center">
        <template #default="{ row }">
          <ElTag :type="row.status === 1 ? 'success' : 'info'" size="small" disable-transitions>
            {{ row.status === 1 ? '启用' : '停用' }}
          </ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn label="交付项目" width="100" align="center">
        <template #default="{ row }">
          <ElButton
            link
            type="primary"
            :disabled="!row.deliveryProjectCount"
            @click="handleViewProjects(row as KeyPersonListItem)"
          >
            {{ row.deliveryProjectCount }} 个
          </ElButton>
        </template>
      </ElTableColumn>
      <ElTableColumn label="操作" width="120" align="center" fixed="right">
        <template #default="{ row }">
          <ElButton link type="primary" @click="handleEdit(row as KeyPerson)">变更</ElButton>
          <ElButton link type="danger" @click="handleDelete(row as KeyPerson)">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>

    <!-- 新增/变更关键人弹窗 -->
    <ElDialog
      v-model="dialogVisible"
      :title="isEditing ? '变更关键人' : '新增关键人'"
      width="720px"
      append-to-body
      @closed="resetForm"
    >
      <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px">
        <ElRow :gutter="16">
          <ElCol :span="12">
            <ElFormItem label="姓名" prop="name">
              <ElInput v-model="form.name" placeholder="请输入姓名" maxlength="50" />
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="所属类别">
              <ElSelect v-model="form.category" placeholder="请选择" clearable style="width: 100%">
                <ElOption v-for="c in CATEGORY_OPTIONS" :key="c" :label="c" :value="c" />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="所在部门" prop="department">
              <ElInput v-model="form.department" placeholder="请输入所在部门" maxlength="50" />
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="职务层级" prop="title">
              <ElSelect v-model="form.title" placeholder="请选择" style="width: 100%">
                <ElOption v-for="t in TITLE_OPTIONS" :key="t" :label="t" :value="t" />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="联系电话" prop="phone">
              <ElInput v-model="form.phone" placeholder="请输入手机号或座机" maxlength="20" />
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="对我方态度">
              <ElSelect v-model="form.attitude" placeholder="请选择" clearable style="width: 100%">
                <ElOption v-for="a in ATTITUDE_OPTIONS" :key="a" :label="a" :value="a" />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="性格类型">
              <ElInput v-model="form.personality" placeholder="请输入性格类型" maxlength="50" />
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="生日">
              <ElDatePicker
                v-model="form.birthday"
                type="date"
                placeholder="请选择生日"
                value-format="YYYY-MM-DD"
                style="width: 100%"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="状态" prop="status">
              <ElSelect v-model="form.status" placeholder="请选择" style="width: 100%">
                <ElOption
                  v-for="s in KEY_PERSON_STATUS_OPTIONS"
                  :key="s.value"
                  :label="s.label"
                  :value="s.value"
                />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol :span="24">
            <ElFormItem label="个人爱好">
              <ElInput
                v-model="form.hobby"
                type="textarea"
                :rows="2"
                placeholder="请输入个人爱好"
                maxlength="100"
              />
            </ElFormItem>
          </ElCol>
        </ElRow>
      </ElForm>
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
      </template>
    </ElDialog>

    <!-- 关联交付项目弹窗 -->
    <DeliveryProjectDialog
      v-model:open="projectDialogVisible"
      :key-person-id="currentPersonId"
      :key-person-name="currentPersonName"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { Plus, Search } from '@element-plus/icons-vue'
  import {
    getKeyPersonList,
    addKeyPerson,
    updateKeyPerson,
    deleteKeyPerson,
    CATEGORY_OPTIONS,
    TITLE_OPTIONS,
    ATTITUDE_OPTIONS,
    KEY_PERSON_STATUS_OPTIONS,
    attitudeTagMap,
    type KeyPerson,
    type KeyPersonListItem
  } from '@/api/customerKeyPerson'
  import DeliveryProjectDialog from './DeliveryProjectDialog.vue'

  defineOptions({ name: 'KeyPersonTab' })

  const props = defineProps<{ customerId: number | null }>()

  const loading = ref(false)
  const submitLoading = ref(false)
  const list = ref<KeyPersonListItem[]>([])
  const filterName = ref('')
  const filterStatus = ref<number | ''>('')

  // 关联交付项目弹窗
  const projectDialogVisible = ref(false)
  const currentPersonId = ref<number | null>(null)
  const currentPersonName = ref('')

  /** 查看指定关键人关联的交付项目 */
  function handleViewProjects(row: KeyPersonListItem) {
    currentPersonId.value = row.id
    currentPersonName.value = row.name
    projectDialogVisible.value = true
  }

  /** 加载当前客户的关键人列表 */
  async function fetchList() {
    if (!props.customerId) {
      list.value = []
      return
    }
    loading.value = true
    try {
      const { data } = await getKeyPersonList({
        customerId: props.customerId,
        name: filterName.value || undefined,
        status: filterStatus.value === '' ? undefined : filterStatus.value
      })
      list.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取关键人列表失败')
    } finally {
      loading.value = false
    }
  }

  const handleFilter = useDebounceFn(fetchList, 300)

  // 弹窗与表单
  const dialogVisible = ref(false)
  const isEditing = ref(false)
  const formRef = ref<FormInstance>()

  const initialForm = (): Partial<KeyPerson> => ({
    id: undefined,
    name: '',
    category: '',
    department: '',
    title: '',
    phone: '',
    attitude: '',
    personality: '',
    hobby: '',
    birthday: '',
    status: 1
  })
  const form = reactive<Partial<KeyPerson>>(initialForm())

  const rules: FormRules = {
    name: [
      { required: true, message: '请输入姓名', trigger: 'blur' },
      { min: 2, max: 50, message: '姓名长度为2-50个字符', trigger: 'blur' }
    ],
    department: [{ required: true, message: '请输入所在部门', trigger: 'blur' }],
    title: [{ required: true, message: '请选择职务层级', trigger: 'change' }],
    phone: [
      { required: true, message: '请输入联系电话', trigger: 'blur' },
      { pattern: /^(1\d{10}|0\d{2,3}-?\d{7,8})$/, message: '联系电话格式不正确', trigger: 'blur' }
    ],
    status: [{ required: true, message: '请选择状态', trigger: 'change' }]
  }

  function handleAdd() {
    isEditing.value = false
    dialogVisible.value = true
  }

  function handleEdit(row: KeyPerson) {
    isEditing.value = true
    Object.assign(form, { ...row })
    dialogVisible.value = true
  }

  async function handleDelete(row: KeyPerson) {
    try {
      await ElMessageBox.confirm(`确定删除关键人"${row.name}"吗？删除后将无法恢复`, '提示', {
        type: 'warning'
      })
      await deleteKeyPerson(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  /** 提交新增/变更 */
  async function handleSubmit() {
    if (!props.customerId) return
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      if (isEditing.value && form.id) {
        await updateKeyPerson({ ...form, id: form.id })
        ElMessage.success('更新成功')
      } else {
        await addKeyPerson({ ...form, customerId: props.customerId })
        ElMessage.success('新增成功')
      }
      dialogVisible.value = false
      fetchList()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }

  // 客户切换时重新加载列表；筛选条件重置
  watch(
    () => props.customerId,
    () => {
      filterName.value = ''
      filterStatus.value = ''
      fetchList()
    },
    { immediate: true }
  )
</script>

<style lang="scss" scoped>
  .key-person-tab {
    .tab-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;

      .toolbar-filters {
        display: flex;
        gap: 12px;
      }
    }
  }
</style>
