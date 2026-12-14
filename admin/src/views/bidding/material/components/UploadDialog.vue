<!-- 上传标书材料弹窗：选择分类、上传文件、填写说明，提交后进入待审核队列 -->
<template>
  <ElDrawer
    :model-value="modelValue"
    title="上传标书材料"
    size="1600px"
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
      <ElFormItem label="材料名称" prop="materialName">
        <ElInput v-model="form.materialName" placeholder="请输入材料名称" maxlength="100" />
      </ElFormItem>
      <ElFormItem label="所属分类" prop="categoryId">
        <ElTreeSelect
          filterable
          v-model="form.categoryId"
          :data="categoryTree"
          :props="{ label: 'name', children: 'children' }"
          node-key="id"
          check-strictly
          default-expand-all
          placeholder="请选择所属分类"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="文件" prop="attachments">
        <ElUpload
          :auto-upload="false"
          multiple
          :file-list="fileList"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg"
        >
          <ElButton :icon="Upload">选择文件</ElButton>
          <template #tip>
            <FileUploadTip accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg" multiple />
          </template>
        </ElUpload>
      </ElFormItem>
      <ElFormItem label="材料说明">
        <ElInput
          v-model="form.description"
          type="textarea"
          :rows="3"
          maxlength="500"
          placeholder="请输入材料说明"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed } from 'vue'
  import {
    ElMessage,
    type FormInstance,
    type FormRules,
    type UploadFile,
    type UploadFiles,
    type UploadUserFile
  } from 'element-plus'
  import { Upload } from '@element-plus/icons-vue'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'
  import {
    uploadMaterial,
    type MaterialAttachment,
    type MaterialCategory
  } from '@/api/biddingMaterial'

  defineOptions({ name: 'MaterialUploadDialog' })

  const props = defineProps<{
    modelValue: boolean
    /** 平铺分类列表，用于组装分类下拉树 */
    categories: MaterialCategory[]
  }>()

  const emit = defineEmits<{
    (e: 'update:modelValue', v: boolean): void
    /** 上传成功 */
    (e: 'success'): void
  }>()

  // 平铺分类组装成下拉树
  const categoryTree = computed(() => {
    const build = (node: MaterialCategory): any => ({
      id: node.id,
      name: node.name,
      children: props.categories.filter((c) => c.parentId === node.id).map(build)
    })
    return props.categories.filter((c) => c.parentId === null).map(build)
  })

  const formRef = ref<FormInstance>()
  const submitLoading = ref(false)
  // ElUpload 受控文件列表（多选）
  const fileList = ref<UploadUserFile[]>([])
  const initialForm = () => ({
    materialName: '',
    categoryId: null as number | null,
    /** 已选附件清单（供表单必填校验与提交） */
    attachments: [] as MaterialAttachment[],
    description: ''
  })
  const form = reactive(initialForm())
  const rules: FormRules = {
    materialName: [{ required: true, message: '请输入材料名称', trigger: 'blur' }],
    categoryId: [{ required: true, message: '请选择所属分类', trigger: 'change' }],
    attachments: [
      {
        required: true,
        validator: (_r, _v, cb) =>
          form.attachments.length ? cb() : cb(new Error('请至少上传一个文件')),
        trigger: 'change'
      }
    ]
  }

  /** 由 ElUpload 文件列表同步附件清单（多选，超限文件剔除并提示） */
  function syncAttachments(files: UploadFiles) {
    const oversized: string[] = []
    const kept = files.filter((f) => {
      const size = f.raw?.size ?? f.size ?? 0
      if (size > 50 * 1024 * 1024) {
        oversized.push(f.name)
        return false
      }
      return true
    })
    if (oversized.length) {
      ElMessage.error(`文件「${oversized.join('、')}」超过 50MB，已移除`)
      // 从受控列表中剔除超限文件
      fileList.value = kept
    }
    form.attachments = kept.map((f) => ({
      fileName: f.name,
      fileFormat: f.name.split('.').pop()?.toUpperCase() || '',
      fileSize: Math.round((f.raw?.size ?? f.size ?? 0) / 1024)
    }))
    formRef.value?.validateField('attachments').catch(() => {})
  }

  function handleFileChange(_file: UploadFile, files: UploadFiles) {
    syncAttachments(files)
  }

  function handleFileRemove(_file: UploadFile, files: UploadFiles) {
    syncAttachments(files)
  }

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await uploadMaterial({
        categoryId: form.categoryId,
        materialName: form.materialName,
        attachments: form.attachments,
        description: form.description
      })
      ElMessage.success('材料已提交，等待审核')
      emit('update:modelValue', false)
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    fileList.value = []
    Object.assign(form, initialForm())
  }
</script>

<style lang="scss" scoped></style>
