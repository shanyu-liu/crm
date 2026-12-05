<!-- 企业资信-资质证照编辑表单：配置驱动（页面字段编排生效）。
     常规字段走引擎渲染，归属主体（联动主体名称）、证照扫描件走插槽；
     证照状态按有效期自动判定只读回显。通过 ref 暴露 submit()。 -->
<template>
  <div class="credit-license-edit">
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_credit"
      sub-module="credit_license"
      label-width="120px"
      @loaded="onLoaded"
    >
      <!-- 归属主体：选项来自主体列表，选中时联动带出主体名称 -->
      <template #field:subjectId="{ value, set }">
        <ElSelect
          fit-input-width
          filterable
          :model-value="(value as number) ?? undefined"
          placeholder="请选择归属主体"
          style="width: 100%"
          @update:model-value="(v: any) => onSubjectChange(v, set)"
        >
          <ElOption v-for="s in subjectOptions" :key="s.id" :label="s.name" :value="s.id" />
        </ElSelect>
      </template>
      <!-- 证照类型：一二级级联，checkStrictly 允许只选一级大类；emitPath=false 只存所选项编码 -->
      <template #field:licenseType="{ value, set }">
        <ElCascader
          filterable
          :model-value="(value as string) || undefined"
          :options="licenseTypeTree"
          :props="{ checkStrictly: true, expandTrigger: 'hover', emitPath: false }"
          placeholder="请选择证照类型"
          clearable
          style="width: 100%"
          @update:model-value="(v: any) => set(v ?? '')"
        />
      </template>
      <!-- 证照状态：系统按有效期自动判定，不可编辑，仅回显 -->
      <template #field:licenseStatus="{ value }">
        <ElInput :model-value="(value as string) || ''" placeholder="按有效期自动判定" disabled />
      </template>
      <!-- 证照扫描件：PDF/图片，必填 -->
      <template #field:licenseFile="{ value, set }">
        <FileUploadField
          :model-value="value as string"
          accept="PDF/图片"
          @update:model-value="set"
        />
      </template>
    </DynamicFormRuntime>
  </div>
</template>

<script setup lang="ts">
  import { ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { addLicense, updateLicense, type CreditLicense } from '@/api/enterpriseCredit'
  import { useUserStore } from '@/store/modules/user'
  import FileUploadField from './FileUploadField.vue'
  import { loadLicenseTypeTree, type LicenseTypeOption } from '../licenseTypeTree'

  defineOptions({ name: 'CreditLicenseEdit' })

  const userStore = useUserStore()

  const props = defineProps<{
    editData?: CreditLicense | null
    /** 投标主体选项，供归属主体下拉 */
    subjectOptions: { id: number; name: string }[]
    /** 新建态默认归属主体（列表左侧当前选中的公司），可修改 */
    defaultSubjectId?: number
  }>()
  const emit = defineEmits<{ (e: 'success', saved: CreditLicense): void }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)
  // 归属主体名称（随主体选择联动，提交时并入 payload）
  const subjectName = ref('')

  // 证照类型级联选项：值为字典项编码，含已停用项（禁选但存量证照能回显）
  const licenseTypeTree = ref<LicenseTypeOption[]>([])
  loadLicenseTypeTree().then((tree) => {
    licenseTypeTree.value = tree
  })

  /** 选择归属主体时：写回引擎模型并联动带出主体名称 */
  function onSubjectChange(id: number | undefined, set: (v: unknown) => void) {
    set(id)
    subjectName.value = props.subjectOptions.find((s) => s.id === id)?.name || ''
  }

  /** 引擎配置加载完成：回填 editData → model（编辑）或清空（新建） */
  function onLoaded(_fields: PlacementFieldItem[]) {
    const rt = runtimeRef.value
    if (!rt) return
    const d = props.editData
    if (d) {
      rt.setModel({
        licenseType: d.licenseType || '',
        licenseName: d.licenseName || '',
        licenseNo: d.licenseNo || '',
        issuer: d.issuer || '',
        subjectId: d.subjectId ?? undefined,
        issueDate: d.issueDate || '',
        validStart: d.validStart || '',
        validEnd: d.validEnd || '',
        licenseStatus: d.licenseStatus || '',
        licenseFile: d.licenseFile || ''
      })
      subjectName.value = d.subjectName || ''
    } else {
      // 新建态：清空全部配置字段，避免同实例复用残留脏值
      rt.setModel({
        licenseType: '',
        licenseName: '',
        licenseNo: '',
        issuer: '',
        subjectId: props.defaultSubjectId,
        issueDate: '',
        validStart: '',
        validEnd: '',
        licenseStatus: '',
        licenseFile: ''
      })
      subjectName.value =
        props.subjectOptions.find((s) => s.id === props.defaultSubjectId)?.name || ''
    }
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true */
  async function submit(): Promise<boolean> {
    const rt = runtimeRef.value
    if (!rt) return false
    const ok = await rt.validate()
    if (!ok) return false
    try {
      submitting.value = true
      // 证照状态为读取时派生的只读值，不随表单提交，避免把派生值写回存储
      const { licenseStatus: _status, ...model } = rt.getModel() as Partial<CreditLicense>
      const payload = { ...model, subjectName: subjectName.value }
      let saved: CreditLicense
      if (props.editData && props.editData.id) {
        const { data } = await updateLicense({ ...payload, id: props.editData.id })
        saved =
          data && typeof data === 'object'
            ? (data as CreditLicense)
            : ({ ...payload, id: props.editData.id } as unknown as CreditLicense)
        ElMessage.success('保存成功')
      } else {
        // 创建人取当前登录人：到期提醒待办派给他
        const { data } = await addLicense({
          ...payload,
          creatorId: userStore.getUserInfo.id ?? null,
          creatorName: userStore.getUserInfo.name || ''
        })
        saved =
          data && typeof data === 'object'
            ? (data as CreditLicense)
            : (payload as unknown as CreditLicense)
        ElMessage.success('新增成功')
      }
      emit('success', saved)
      return true
    } catch (e: any) {
      if (e !== false && e?.message) ElMessage.error(e.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  /** 重置表单：重新加载配置（reload 完成后触发 onLoaded） */
  function resetForm() {
    subjectName.value = ''
    runtimeRef.value?.reload()
  }

  defineExpose({ submit, submitting, resetForm })
</script>
