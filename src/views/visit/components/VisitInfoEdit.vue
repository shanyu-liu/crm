<!-- 拜访信息编辑表单：配置驱动（页面字段编排生效）。常规字段走引擎，
     申请人/申请部门/客户走联动插槽，客户等级/上级/下级走只读派生插槽；
     拜访方式/职务层级走 extraOptions；附件与 TO DO 清单为固定分区。
     由父级(新增弹窗/详情弹窗编辑态)通过 ref 调用 submit()，成功后 emit('success')。 -->
<template>
  <div class="visit-info-edit">
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="customer"
      sub-page="visit_record"
      sub-module="visit_basic"
      label-width="100px"
      :extra-options="extraOptions"
      @loaded="onLoaded"
    >
      <!-- 申请人：选中带出所在部门 -->
      <template #field:applicant="{ value, set }">
        <ElSelect fit-input-width
          :model-value="value as string"
          placeholder="请选择申请人"
          filterable
          style="width: 100%"
          @update:model-value="(v: any) => onApplicantChange(v, set)"
        >
          <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.name" />
        </ElSelect>
      </template>
      <!-- 申请部门：部门树，选中带出名称（提交剔除，用名称） -->
      <template #field:applicantDeptId="{ value, set }">
        <ElTreeSelect filterable
          :model-value="value as number | null"
          :data="deptTree"
          :props="{ label: 'name' }"
          node-key="id"
          placeholder="请选择申请部门"
          check-strictly
          :render-after-expand="false"
          clearable
          style="width: 100%"
          @update:model-value="(v: any) => onDeptChange(v, set)"
        />
      </template>
      <!-- 客户名称：客户树，选中带出上级/下级/等级 -->
      <template #field:customerId="{ value, set }">
        <ElTreeSelect filterable
          :model-value="value as number | null"
          :data="customerTree"
          :props="{ label: 'name' }"
          node-key="id"
          placeholder="请选择客户"
          check-strictly
          :render-after-expand="false"
          clearable
          style="width: 100%"
          @update:model-value="(v: any) => onCustomerChange(v, set)"
        />
      </template>
      <!-- 客户等级：选客户后派生只读展示 -->
      <template #field:customerGrade="{ value }">
        <ElTag
          v-if="value"
          :type="gradeTagMap[value as string]?.tagType || 'info'"
          disable-transitions
        >
          {{ gradeTagMap[value as string]?.label || value }}
        </ElTag>
        <span v-else class="grade-placeholder">选客户后自动带出</span>
      </template>
      <!-- 上级客户：只读派生 -->
      <template #field:parentCustomer="{ value }">
        <ElInput :model-value="(value as string) || '无'" placeholder="选客户后自动带出" readonly />
      </template>
      <!-- 下级客户：只读派生 -->
      <template #field:subCustomers="{ value }">
        <ElInput :model-value="(value as string) || '无'" placeholder="选客户后自动带出" readonly />
      </template>
    </DynamicFormRuntime>

    <!-- 附件 + TO DO 清单：固定分区，不走引擎 -->
    <ElForm label-width="100px" class="visit-extra">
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
          <div v-for="(todo, index) in todoList" :key="index" class="todo-row">
            <ElInput
              v-model="todo.content"
              placeholder="待办任务内容"
              maxlength="100"
              class="todo-content"
            />
            <ElSelect fit-input-width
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
  </div>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { ElMessage, type UploadFile, type UploadUserFile } from 'element-plus'
  import { Plus, Delete, Upload } from '@element-plus/icons-vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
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

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)
  const customerTree = ref<Customer[]>([])
  const deptTree = ref<any[]>([])
  const userOptions = ref<{ id: number; name: string; department?: { name: string } }[]>([])
  const uploadFileList = ref<UploadUserFile[]>([])

  // 本地镜像：提交时并入（引擎 model 只存 dictCode 对应值）
  const customerName = ref('')
  const applicantDept = ref('')
  // 标记申请部门是否为「选申请人时自动带出」：true 时允许被后续换申请人联动覆盖，
  // 用户一旦手动改过部门即置 false，避免切换申请人时把手动值冲掉
  const deptAutoFilled = ref(true)
  const attachments = ref<Visit['attachments']>([])
  const todoList = ref<VisitTodo[]>([])

  // 编码枚举选项注入引擎：拜访方式/职务层级均为「值=标签」字符串枚举
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    visitMethod: VISIT_METHOD_OPTIONS,
    jobLevel: JOB_LEVEL_OPTIONS
  }))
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
  /** 选中客户后带出名称、上级、下级、客户等级（跨字段写回引擎 model） */
  function onCustomerChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    const rt = runtimeRef.value
    const found = findCustomer(customerTree.value, id)
    customerName.value = found?.name || ''
    rt?.setField('parentCustomer', found?.parentName || '')
    rt?.setField('customerGrade', found?.customerGrade || '')
    rt?.setField('subCustomers', (found?.children || []).map((c) => c.name).join('、'))
  }

  /** 选中部门后带出部门名称（用户手动选过即锁定，不再被申请人联动覆盖） */
  function onDeptChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    applicantDept.value = findDeptName(deptTree.value, id)
    deptAutoFilled.value = false
  }

  /** 选中申请人后带出其所在部门（仅在部门为自动带出态时联动，用户手动改过则不覆盖） */
  function onApplicantChange(name: string, set: (v: unknown) => void) {
    set(name)
    const user = userOptions.value.find((u) => u.name === name)
    if (user?.department?.name && deptAutoFilled.value) {
      applicantDept.value = user.department.name
      runtimeRef.value?.setField('applicantDeptId', findDeptIdByName(deptTree.value, user.department.name))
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

  /** 同步上传列表到本地 attachments */
  function syncAttachments() {
    attachments.value = uploadFileList.value.map((f) => {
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
    todoList.value.push({ content: '', assignee: '', dueDate: '' })
  }

  function removeTodo(index: number) {
    todoList.value.splice(index, 1)
  }
  /** 引擎配置加载完成：先加载下拉数据，再回填 record（编辑）或清空（新建） */
  async function onLoaded(_fields: PlacementFieldItem[]) {
    await loadOptions()
    const rt = runtimeRef.value
    if (!rt) return
    const r = props.record
    if (r) {
      rt.setModel({
        visitDate: r.visitDate || '',
        visitMethod: r.visitMethod || '',
        applicant: r.applicant || '',
        applicantDeptId: findDeptIdByName(deptTree.value, r.applicantDept),
        customerId: r.customerId,
        customerGrade: r.customerGrade || '',
        parentCustomer: r.parentCustomer || '',
        subCustomers: r.subCustomers || '',
        keyContact: r.keyContact || '',
        contactDept: r.contactDept || '',
        jobLevel: r.jobLevel || '',
        communication: r.communication || ''
      })
      customerName.value = r.customerName || ''
      applicantDept.value = r.applicantDept || ''
      // 编辑态：已有部门视为定值，切换申请人不覆盖；无部门则允许联动补齐
      deptAutoFilled.value = !r.applicantDept
      attachments.value = r.attachments ? [...r.attachments] : []
      todoList.value = r.todoList ? r.todoList.map((t) => ({ ...t })) : []
      uploadFileList.value = (r.attachments || []).map((a) => ({ name: a.name }))
    } else {
      // 新建态：清空全部字段，避免同实例复用残留脏值
      rt.setModel({
        visitDate: '',
        visitMethod: '',
        applicant: '',
        applicantDeptId: null,
        customerId: null,
        customerGrade: '',
        parentCustomer: '',
        subCustomers: '',
        keyContact: '',
        contactDept: '',
        jobLevel: '',
        communication: ''
      })
      customerName.value = ''
      applicantDept.value = ''
      deptAutoFilled.value = true // 新建态：部门可随申请人联动带出
      attachments.value = []
      todoList.value = []
      uploadFileList.value = []
    }
  }

  /** 提交表单：由父级通过 ref 调用。成功返回 true，失败/校验不通过返回 false */
  async function submit(): Promise<boolean> {
    const rt = runtimeRef.value
    if (!rt) return false
    const ok = await rt.validate()
    if (!ok) return false
    // 校验 TO DO 清单内容完整性
    if (todoList.value.some((t) => !t.content.trim())) {
      ElMessage.warning('待办任务内容不能为空')
      return false
    }
    try {
      submitting.value = true
      const model = rt.getModel()
      // applicantDeptId 仅用于树选择器绑定，不提交；改用联动带出的部门名称
      const { applicantDeptId: _deptId, ...rest } = model
      const payload = {
        ...rest,
        customerName: customerName.value,
        applicantDept: applicantDept.value,
        attachments: attachments.value,
        todoList: todoList.value
      } as Omit<Visit, 'id'>
      let saved: Visit
      if (props.record?.id) {
        const { data } = await updateVisit({ ...payload, id: props.record.id })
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

  /** 重置表单：重新加载配置（reload 完成后触发 onLoaded 清空） */
  function resetForm() {
    runtimeRef.value?.reload()
  }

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
