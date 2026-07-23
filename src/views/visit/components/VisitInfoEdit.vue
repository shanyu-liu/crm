<!-- 拜访信息编辑表单：新增/编辑共用的字段主体，含客户联动带出、附件、TO DO 清单动态增删 -->
<!-- 由父级(新增弹窗/详情弹窗编辑态)通过 ref 调用 submit()，提交成功后 emit('success') -->
<template>
  <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
    <ElRow :gutter="16">
      <ElCol :span="12">
        <ElFormItem label="拜访日期" prop="visitDate">
          <ElDatePicker
            v-model="form.visitDate"
            type="date"
            placeholder="请选择拜访日期"
            value-format="YYYY-MM-DD"
            style="width: 100%"
          />
        </ElFormItem>
      </ElCol>
      <ElCol :span="12">
        <ElFormItem label="拜访方式" prop="visitMethod">
          <ElSelect v-model="form.visitMethod" placeholder="请选择拜访方式" style="width: 100%">
            <ElOption v-for="m in VISIT_METHOD_OPTIONS" :key="m" :label="m" :value="m" />
          </ElSelect>
        </ElFormItem>
      </ElCol>
      <ElCol :span="12">
        <ElFormItem label="申请人" prop="applicant">
          <ElSelect
            v-model="form.applicant"
            placeholder="请选择申请人"
            filterable
            style="width: 100%"
            @change="handleApplicantChange"
          >
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.name" />
          </ElSelect>
        </ElFormItem>
      </ElCol>
      <ElCol :span="12">
        <ElFormItem label="申请部门" prop="applicantDeptId">
          <ElTreeSelect
            v-model="form.applicantDeptId"
            :data="deptTree"
            :props="{ label: 'name' }"
            node-key="id"
            placeholder="请选择申请部门"
            check-strictly
            :render-after-expand="false"
            clearable
            style="width: 100%"
            @change="handleDeptChange"
          />
        </ElFormItem>
      </ElCol>
      <ElCol :span="12">
        <ElFormItem label="客户名称" prop="customerId">
          <ElTreeSelect
            v-model="form.customerId"
            :data="customerTree"
            :props="{ label: 'name' }"
            node-key="id"
            placeholder="请选择客户"
            check-strictly
            :render-after-expand="false"
            clearable
            style="width: 100%"
            @change="handleCustomerChange"
          />
        </ElFormItem>
      </ElCol>
      <ElCol :span="12">
        <ElFormItem label="客户等级">
          <ElTag
            v-if="form.customerGrade"
            :type="gradeTagMap[form.customerGrade]?.tagType || 'info'"
            disable-transitions
          >
            {{ gradeTagMap[form.customerGrade]?.label || form.customerGrade }}
          </ElTag>
          <span v-else class="grade-placeholder">选客户后自动带出</span>
        </ElFormItem>
      </ElCol>
      <ElCol :span="12">
        <ElFormItem label="上级客户">
          <ElInput
            :model-value="form.parentCustomer || '无'"
            placeholder="选客户后自动带出"
            readonly
          />
        </ElFormItem>
      </ElCol>
      <ElCol :span="12">
        <ElFormItem label="下级客户">
          <ElInput
            :model-value="form.subCustomers || '无'"
            placeholder="选客户后自动带出"
            readonly
          />
        </ElFormItem>
      </ElCol>
      <ElCol :span="12">
        <ElFormItem label="客户关键人" prop="keyContact">
          <ElInput v-model="form.keyContact" placeholder="请输入关键人姓名" maxlength="50" />
        </ElFormItem>
      </ElCol>
      <ElCol :span="12">
        <ElFormItem label="所在部门" prop="contactDept">
          <ElInput v-model="form.contactDept" placeholder="请输入关键人所在部门" maxlength="50" />
        </ElFormItem>
      </ElCol>
      <ElCol :span="12">
        <ElFormItem label="职务层级" prop="jobLevel">
          <ElSelect v-model="form.jobLevel" placeholder="请选择职务层级" style="width: 100%">
            <ElOption v-for="j in JOB_LEVEL_OPTIONS" :key="j" :label="j" :value="j" />
          </ElSelect>
        </ElFormItem>
      </ElCol>
    </ElRow>

    <ElFormItem label="沟通内容" prop="communication">
      <ElInput
        v-model="form.communication"
        type="textarea"
        :rows="3"
        maxlength="1000"
        show-word-limit
        placeholder="请输入本次拜访的沟通内容"
      />
    </ElFormItem>

    <ElFormItem label="附件">
      <ElUpload
        class="visit-upload"
        :file-list="uploadFileList"
        :auto-upload="false"
        :limit="5"
        multiple
        :on-change="handleFileChange"
        :on-remove="handleFileRemove"
        :on-exceed="handleExceed"
      >
        <ElButton :icon="Upload">选择附件</ElButton>
        <template #tip>
          <span class="upload-tip">最多 5 个文件，单个不超过 20MB</span>
        </template>
      </ElUpload>
    </ElFormItem>

    <ElFormItem label="TO DO清单">
      <div class="todo-wrapper">
        <div v-for="(todo, index) in form.todoList" :key="index" class="todo-row">
          <ElInput
            v-model="todo.content"
            placeholder="待办任务内容"
            maxlength="100"
            class="todo-content"
          />
          <ElSelect
            v-model="todo.assignee"
            placeholder="指定负责人"
            filterable
            class="todo-assignee"
          >
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.name" />
          </ElSelect>
          <ElDatePicker
            v-model="todo.dueDate"
            type="date"
            placeholder="截止日期"
            value-format="YYYY-MM-DD"
            class="todo-date"
          />
          <ElButton link type="danger" :icon="Delete" @click="removeTodo(index)" />
        </div>
        <ElButton link type="primary" :icon="Plus" @click="addTodo">添加待办任务</ElButton>
      </div>
    </ElFormItem>
  </ElForm>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import {
    ElMessage,
    type FormInstance,
    type FormRules,
    type UploadFile,
    type UploadUserFile
  } from 'element-plus'
  import { Plus, Delete, Upload } from '@element-plus/icons-vue'
  import {
    addVisit,
    updateVisit,
    JOB_LEVEL_OPTIONS,
    VISIT_METHOD_OPTIONS,
    type Visit,
    type VisitTodo
  } from '@/api/visit'
  import { getCustomerTree, gradeTagMap, type Customer } from '@/api/customer'
  import { getDepartmentTree, getUserList } from '@/api/organization'

  defineOptions({ name: 'VisitInfoEdit' })

  const props = defineProps<{ record?: Visit | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Visit): void }>()

  const MAX_FILE_SIZE = 20 * 1024 * 1024

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const customerTree = ref<Customer[]>([])
  const deptTree = ref<any[]>([])
  const userOptions = ref<{ id: number; name: string; department?: { name: string } }[]>([])
  const uploadFileList = ref<UploadUserFile[]>([])

  const initialForm = () => ({
    customerId: null as number | null,
    customerName: '',
    parentCustomer: '',
    subCustomers: '',
    customerGrade: '' as 'A' | 'B' | 'C' | '',
    visitDate: '',
    applicant: '',
    applicantDeptId: null as number | null,
    applicantDept: '',
    keyContact: '',
    contactDept: '',
    jobLevel: '',
    visitMethod: '',
    communication: '',
    attachments: [] as Visit['attachments'],
    todoList: [] as VisitTodo[]
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    visitDate: [{ required: true, message: '请选择拜访日期', trigger: 'change' }],
    visitMethod: [{ required: true, message: '请选择拜访方式', trigger: 'change' }],
    applicant: [{ required: true, message: '请选择申请人', trigger: 'change' }],
    applicantDeptId: [{ required: true, message: '请选择申请部门', trigger: 'change' }],
    customerId: [{ required: true, message: '请选择客户', trigger: 'change' }],
    keyContact: [{ required: true, message: '请输入客户关键人', trigger: 'blur' }],
    communication: [{ required: true, message: '请输入沟通内容', trigger: 'blur' }]
  }

  /** 打开或切换记录时初始化：加载下拉数据并回填 */
  async function init() {
    await loadOptions()
    if (props.record) fillForm(props.record)
    else resetForm()
  }

  /** 并行加载客户树、部门树、用户列表 */
  async function loadOptions() {
    try {
      const [customerRes, deptRes, userRes] = await Promise.all([
        getCustomerTree(),
        getDepartmentTree(),
        getUserList({ page: 1, pageSize: 200 })
      ])
      customerTree.value = customerRes.data || []
      deptTree.value = deptRes.data || []
      userOptions.value = userRes.data?.list || []
    } catch (error: any) {
      ElMessage.warning(error.message || '下拉数据加载失败')
    }
  }

  /** 回填编辑记录 */
  function fillForm(record: Visit) {
    Object.assign(form, {
      customerId: record.customerId,
      customerName: record.customerName,
      parentCustomer: record.parentCustomer,
      subCustomers: record.subCustomers,
      customerGrade: record.customerGrade,
      visitDate: record.visitDate,
      applicant: record.applicant,
      applicantDeptId: findDeptIdByName(deptTree.value, record.applicantDept),
      applicantDept: record.applicantDept,
      keyContact: record.keyContact,
      contactDept: record.contactDept,
      jobLevel: record.jobLevel,
      visitMethod: record.visitMethod,
      communication: record.communication,
      attachments: record.attachments ? [...record.attachments] : [],
      todoList: record.todoList ? record.todoList.map((t) => ({ ...t })) : []
    })
    uploadFileList.value = (record.attachments || []).map((a) => ({ name: a.name }))
  }

  /** 在客户树中递归查找节点 */
  function findCustomer(tree: Customer[], id: number | null): Customer | undefined {
    if (!id) return undefined
    for (const node of tree) {
      if (node.id === id) return node
      if (node.children) {
        const sub = findCustomer(node.children, id)
        if (sub) return sub
      }
    }
    return undefined
  }

  /** 选中客户后自动带出名称、上级、下级、客户等级（与客户档案 customerGrade 一致） */
  function handleCustomerChange(id: number | null) {
    const found = findCustomer(customerTree.value, id)
    form.customerName = found?.name || ''
    form.parentCustomer = found?.parentName || ''
    form.customerGrade = found?.customerGrade || ''
    form.subCustomers = (found?.children || []).map((c) => c.name).join('、')
  }

  /** 在部门树中递归查找节点名称 */
  function findDeptName(tree: any[], id: number | null): string {
    if (!id) return ''
    for (const node of tree) {
      if (node.id === id) return node.name
      if (node.children) {
        const sub = findDeptName(node.children, id)
        if (sub) return sub
      }
    }
    return ''
  }

  /** 在部门树中按名称反查节点 ID（用于编辑回填，取首个匹配） */
  function findDeptIdByName(tree: any[], name: string): number | null {
    if (!name) return null
    for (const node of tree) {
      if (node.name === name) return node.id
      if (node.children) {
        const sub = findDeptIdByName(node.children, name)
        if (sub) return sub
      }
    }
    return null
  }

  /** 选中部门后带出部门名称 */
  function handleDeptChange(id: number | null) {
    form.applicantDept = findDeptName(deptTree.value, id)
  }

  /** 选中申请人后带出其所在部门 */
  function handleApplicantChange(name: string) {
    const user = userOptions.value.find((u) => u.name === name)
    if (user?.department?.name && !form.applicantDept) {
      form.applicantDept = user.department.name
      form.applicantDeptId = findDeptIdByName(deptTree.value, user.department.name)
    }
  }

  /** 附件变更：仅记录文件名/格式/大小，不真实上传 */
  function handleFileChange(file: UploadFile, fileList: UploadUserFile[]) {
    if (file.size && file.size > MAX_FILE_SIZE) {
      ElMessage.error('单个附件不能超过 20MB')
      uploadFileList.value = fileList.filter((f) => f.uid !== file.uid)
      syncAttachments()
      return
    }
    uploadFileList.value = fileList
    syncAttachments()
  }

  function handleFileRemove(_file: UploadFile, fileList: UploadUserFile[]) {
    uploadFileList.value = fileList
    syncAttachments()
  }

  function handleExceed() {
    ElMessage.warning('最多只能上传 5 个附件')
  }

  /** 同步上传列表到表单 attachments 字段 */
  function syncAttachments() {
    form.attachments = uploadFileList.value.map((f) => {
      const name = f.name || ''
      const dotIndex = name.lastIndexOf('.')
      return {
        name,
        format: dotIndex > -1 ? name.slice(dotIndex + 1).toLowerCase() : '',
        size: f.size || 0
      }
    })
  }

  function addTodo() {
    form.todoList.push({ content: '', assignee: '', dueDate: '' })
  }

  function removeTodo(index: number) {
    form.todoList.splice(index, 1)
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
    uploadFileList.value = []
  }

  /** 提交表单：由父级通过 ref 调用。成功返回 true，失败/校验不通过返回 false */
  async function submit(): Promise<boolean> {
    try {
      await formRef.value?.validate()
      // 校验 TO DO 清单内容完整性
      if (form.todoList.some((t) => !t.content.trim())) {
        ElMessage.warning('待办任务内容不能为空')
        return false
      }
      submitting.value = true
      // applicantDeptId 仅用于树选择器绑定，不提交
      const { applicantDeptId: _deptId, ...payload } = form
      let saved: Visit
      if (props.record?.id) {
        const { data } = await updateVisit({ ...payload, id: props.record.id })
        // 后端可能只返回布尔/无对象，非对象时用 payload+id 兜底合并
        saved =
          data && typeof data === 'object'
            ? (data as Visit)
            : ({ ...payload, id: props.record.id } as unknown as Visit)
        ElMessage.success('更新成功')
      } else {
        const { data } = await addVisit(payload)
        saved =
          data && typeof data === 'object' ? (data as Visit) : (payload as unknown as Visit)
        ElMessage.success('新增成功')
      }
      emit('success', saved)
      return true
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  // 记录变化时重新初始化（父级切换编辑对象或打开时）
  watch(() => props.record, init, { immediate: true })

  defineExpose({ submit, submitting, resetForm })
</script>

<style lang="scss" scoped>
  .grade-placeholder {
    font-size: 14px;
    color: var(--el-text-color-placeholder);
  }

  .visit-upload {
    width: 100%;

    .upload-tip {
      margin-left: 12px;
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }

  .todo-wrapper {
    width: 100%;

    .todo-row {
      display: flex;
      gap: 10px;
      align-items: center;
      margin-bottom: 10px;

      .todo-content {
        flex: 2;
      }

      .todo-assignee {
        flex: 1;
      }

      .todo-date {
        flex: 1;
      }
    }
  }
</style>
