<!-- 企业资信-资质证照编辑表单：配置驱动（页面字段编排生效）。
     常规字段走引擎渲染，归属主体（联动主体名称）、证照扫描件走插槽；
     证照类型/证照状态走 extraOptions。通过 ref 暴露 submit()。 -->
<template>
  <div class="credit-license-edit">
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_credit"
      sub-module="credit_license"
      label-width="120px"
      :extra-options="extraOptions"
      @loaded="onLoaded"
    >
      <!-- 归属主体：选项来自主体列表，选中时联动带出主体名称 -->
      <template #field:subjectId="{ value, set }">
        <ElSelect fit-input-width filterable
          :model-value="value as number | undefined"
          placeholder="请选择归属主体"
          style="width: 100%"
          @update:model-value="(v: any) => onSubjectChange(v, set)"
        >
          <ElOption v-for="s in subjectOptions" :key="s.id" :label="s.name" :value="s.id" />
        </ElSelect>
      </template>
      <!-- 证照类型：一二级级联，checkStrictly 允许只选一级大类；存「一级/二级」字符串 -->
      <template #field:licenseType="{ value, set, context }">
        <ElCascader filterable
          :model-value="strToPath(value as string)"
          :options="(context?.treeMap?.licenseType as any[]) || []"
          :props="{ checkStrictly: true, expandTrigger: 'hover' }"
          placeholder="请选择证照类型"
          clearable
          style="width: 100%"
          @update:model-value="(v: any) => set(pathToStr(v))"
        />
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
  import { ref, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { addLicense, updateLicense, type CreditLicense } from '@/api/enterpriseCredit'
  import FileUploadField from './FileUploadField.vue'

  defineOptions({ name: 'CreditLicenseEdit' })

  const props = defineProps<{
    editData?: CreditLicense | null
    /** 投标主体选项，供归属主体下拉 */
    subjectOptions: { id: number; name: string }[]
  }>()
  const emit = defineEmits<{ (e: 'success', saved: CreditLicense): void }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)
  // 归属主体名称（随主体选择联动，提交时并入 payload）
  const subjectName = ref('')

  // 证照状态：默认按有效期自动判定，仅支持人工标注「已注销」
  const LICENSE_STATUSES = ['已注销']

  // 证照类型改为字典驱动的一二级级联（走 #field:licenseType 插槽 + 引擎注入的 treeMap），此处仅注入状态枚举
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    licenseStatus: LICENSE_STATUSES
  }))

  /** 级联值互转：存储用「一级/二级」字符串，控件用路径数组，空值安全 */
  function strToPath(v: string): string[] {
    return v ? v.split('/') : []
  }
  function pathToStr(v: string[] | null): string {
    return Array.isArray(v) ? v.join('/') : ''
  }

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
        subjectId: undefined,
        issueDate: '',
        validStart: '',
        validEnd: '',
        licenseStatus: '',
        licenseFile: ''
      })
      subjectName.value = ''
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
      const model = rt.getModel() as Partial<CreditLicense>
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
        const { data } = await addLicense({ ...payload })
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
