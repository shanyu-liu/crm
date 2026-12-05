<!-- 拜访信息编辑表单：配置驱动（页面字段编排生效）。常规字段走引擎，
     申请人/申请部门取当前登录人只读（不可代填），客户走联动插槽，客户等级/上级/下级走只读派生插槽；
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
      <template #field:visitDate="{ value, set, row }">
        <ElDatePicker
          :model-value="value as string"
          type="date"
          value-format="YYYY-MM-DD"
          :placeholder="row.placeholder || '请选择拜访日期'"
          :disabled-date="isVisitDateDisabled"
          style="width: 100%"
          @update:model-value="set"
        />
      </template>
      <!-- 申请人：新建取当前登录人、编辑沿用原值，只读不可代填 -->
      <template #field:applicant="{ value }">
        <ElInput :model-value="value as string" placeholder="当前登录人" readonly />
      </template>
      <!-- 申请部门：随申请人带出，只读（提交剔除，服务端按登录人取） -->
      <template #field:applicantDeptId>
        <ElInput :model-value="applicantDept" placeholder="申请人未归属部门" readonly />
      </template>
      <!-- 客户名称：客户树，选中带出上级/下级/等级 -->
      <template #field:customerId="{ value, set }">
        <ElTreeSelect
          filterable
          :model-value="value == null ? null : Number(value)"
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

    <!-- 新增可见范围、附件和待办使用固定表单项 -->
    <ElForm label-width="100px" class="visit-extra">
      <ElFormItem v-if="!record" label="可见范围">
        <ElRadioGroup v-model="visibility">
          <ElRadio v-for="(label, value) in VISIT_VISIBILITY_LABELS" :key="value" :value="value">
            {{ label }}{{ value === 'private' ? '（超级管理员可查看）' : '' }}
          </ElRadio>
        </ElRadioGroup>
      </ElFormItem>
      <ElFormItem label="附件">
        <ElUpload
          class="visit-upload"
          :file-list="uploadFileList"
          :auto-upload="false"
          :limit="5"
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip,.rar"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          :on-exceed="handleExceed"
          :on-preview="(f: UploadFile) => openFilePreview(f.name)"
        >
          <ElButton :icon="Upload">选择附件</ElButton>
          <template #tip>
            <FileUploadTip
              accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip,.rar"
              multiple
              :max-size-mb="20"
              :max-count="5"
            />
          </template>
        </ElUpload>
        <!-- 点文件名预览：可预览类型弹窗，压缩包等不可预览的直接下载 -->
        <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />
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
            <ElSelect
              fit-input-width
              v-model="todo.assignee"
              placeholder="指定负责人"
              filterable
              class="todo-assignee"
            >
              <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.name" />
            </ElSelect>
            <ElDatePicker
              v-model="todo.dueDate"
              type="datetime"
              placeholder="截止时间"
              value-format="YYYY-MM-DD HH:mm"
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
    getVisitApplicant,
    JOB_LEVEL_OPTIONS,
    VISIT_METHOD_OPTIONS,
    type Visit,
    type VisitTodo
  } from '@/api/visit'
  import { getCustomerTree, gradeTagMap, type Customer } from '@/api/customer'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'
  import { useFilePreview } from '@/composables/useFilePreview'
  import { VISIT_VISIBILITY_LABELS, type VisitVisibility } from '@/utils/visitVisibility'

  defineOptions({ name: 'VisitInfoEdit' })

  const props = defineProps<{
    record?: Visit | null
    /** 新建态预置客户 ID（客户档案内新增拜访时传入），编辑态忽略 */
    presetCustomerId?: number | null
  }>()
  const emit = defineEmits<{ (e: 'success', saved: Visit): void }>()

  const MAX_FILE_SIZE = 20 * 1024 * 1024
  const VISIT_DATE_LOOKBACK_DAYS = 14

  /** 按本地日历日计算下限，每次重算以覆盖跨午夜提交。 */
  function isVisitDateDisabled(date: Date): boolean {
    const earliest = new Date()
    earliest.setHours(0, 0, 0, 0)
    earliest.setDate(earliest.getDate() - VISIT_DATE_LOOKBACK_DAYS)
    return !Number.isFinite(date.getTime()) || date.getTime() < earliest.getTime()
  }

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)
  const visibility = ref<VisitVisibility>('superiors')
  const customerTree = ref<Customer[]>([])
  const userOptions = ref<{ id: number; name: string; department?: { name: string } }[]>([])
  const uploadFileList = ref<UploadUserFile[]>([])
  // 附件预览：点上传列表里的文件名弹窗预览
  const { previewVisible, previewFile, openFilePreview } = useFilePreview()

  // 本地镜像：提交时并入（引擎 model 只存 dictCode 对应值）
  const customerName = ref('')
  const applicantDept = ref('')
  // 当前登录人（新建态申请人）：由服务端按登录身份给出，与落库口径一致
  const me = ref({ applicant: '', applicantDept: '' })
  const attachments = ref<Visit['attachments']>([])
  const todoList = ref<VisitTodo[]>([])

  // 编码枚举选项注入引擎：拜访方式/职务层级均为「值=标签」字符串枚举
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    visitMethod: VISIT_METHOD_OPTIONS,
    jobLevel: JOB_LEVEL_OPTIONS
  }))
  /** 并行加载客户树、用户列表、当前申请人 */
  async function loadOptions() {
    try {
      const [customerRes, users, meRes] = await Promise.all([
        getCustomerTree(),
        // 待办负责人只列启用人员
        fetchAllPages((p) => getUserList({ status: 1, ...p })),
        getVisitApplicant()
      ])
      customerTree.value = customerRes.data || []
      userOptions.value = users
      me.value = meRes.data || { applicant: '', applicantDept: '' }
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

  /**
   * 按客户 ID 带出名称、上级、下级、客户等级（跨字段写回引擎 model）
   * 手动选择与预置客户走同一条派生，避免两处各写一份联动逻辑
   */
  function applyCustomerDerived(id: number | null) {
    const rt = runtimeRef.value
    const found = findCustomer(customerTree.value, id)
    customerName.value = found?.name || ''
    rt?.setField('parentCustomer', found?.parentName || '')
    rt?.setField('customerGrade', found?.customerGrade || '')
    rt?.setField('subCustomers', (found?.children || []).map((c) => c.name).join('、'))
  }

  /** 选中客户后带出名称、上级、下级、客户等级（跨字段写回引擎 model） */
  function onCustomerChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    applyCustomerDerived(id)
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
        // 申请人与部门编辑态沿用原值不可改、提交剔除；存量空值以「-」占位，
        // 否则只读字段过不了编排必填校验，整条记录将无法编辑
        applicant: r.applicant || '-',
        applicantDeptId: r.applicantDept || '-',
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
      attachments.value = r.attachments ? [...r.attachments] : []
      todoList.value = r.todoList ? r.todoList.map((t) => ({ ...t })) : []
      uploadFileList.value = (r.attachments || []).map((a) => ({ name: a.name }))
    } else {
      // 新建态：清空全部字段，避免同实例复用残留脏值
      rt.setModel({
        visitDate: '',
        visitMethod: '',
        // 申请人取当前登录人，不可代填；部门随之带出（applicantDeptId 仅供必填校验占位）
        applicant: me.value.applicant,
        applicantDeptId: me.value.applicantDept || null,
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
      applicantDept.value = me.value.applicantDept
      attachments.value = []
      todoList.value = []
      uploadFileList.value = []
      // 客户档案内新增拜访：预置当前客户并带出其派生字段，仍可改选其它客户。
      // 必须先确认客户在树里再预置：loadOptions 的异常是自己吞掉的（只弹 warning 不外抛），
      // 客户树加载失败时树为空，无条件预置会写进 customerId 却派生不出 customerName，
      // 而 customerName 不在引擎 model 里、不受 validate 约束，提交时单独拼进 payload，
      // 于是能落出「有 customerId 无 customerName」的脏记录。树为空则不预置，交由用户手动选。
      if (props.presetCustomerId && findCustomer(customerTree.value, props.presetCustomerId)) {
        rt.setField('customerId', props.presetCustomerId)
        applyCustomerDerived(props.presetCustomerId)
      }
    }
  }

  /** 提交表单：由父级通过 ref 调用。成功返回 true，失败/校验不通过返回 false */
  async function submit(): Promise<boolean> {
    const rt = runtimeRef.value
    if (!rt) return false
    // 新建态申请人/部门只读不可补填，先给出可操作的提示，避免落到「请填写申请部门」
    if (!props.record) {
      if (!me.value.applicant) {
        ElMessage.warning('未获取到当前登录人，请刷新页面后重试')
        return false
      }
      if (!me.value.applicantDept) {
        ElMessage.warning('当前账号未归属部门，请联系管理员在组织架构中设置')
        return false
      }
    }
    const ok = await rt.validate()
    if (!ok) return false
    const model = rt.getModel()
    // 历史记录保留原日期时允许编辑其他信息，改选日期则执行新范围。
    if (model.visitDate && (!props.record || model.visitDate !== props.record.visitDate)) {
      const date = new Date(`${model.visitDate}T00:00:00`)
      if (isVisitDateDisabled(date)) {
        ElMessage.warning(`拜访日期不能早于今天往前 ${VISIT_DATE_LOOKBACK_DAYS} 天`)
        return false
      }
    }
    // 校验 TO DO 清单内容完整性
    if (todoList.value.some((t) => !t.content.trim())) {
      ElMessage.warning('待办任务内容不能为空')
      return false
    }
    // 截止日期必填，与服务端同口径（只校验待反馈的待办，已完成/已废弃的保留原值）
    if (todoList.value.some((t) => (t.status || 'pending') === 'pending' && !t.dueDate)) {
      ElMessage.warning('请选择待办任务的截止时间')
      return false
    }
    try {
      submitting.value = true
      // 申请人/申请部门由服务端按登录人定格，不提交
      const { applicantDeptId: _deptId, applicant: _applicant, ...rest } = model
      const payload = {
        ...rest,
        customerName: customerName.value,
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
        const createPayload = { ...payload, visibility: visibility.value }
        const { data } = await addVisit(createPayload)
        saved =
          data && typeof data === 'object' ? (data as Visit) : (createPayload as unknown as Visit)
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
    visibility.value = 'superiors'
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
        flex: 0 0 260px;
        width: 260px;
        min-width: 260px;
      }
    }
  }
</style>
