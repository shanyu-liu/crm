<!-- 上传标书材料弹窗：选择分类、上传文件、填写说明，提交后进入待审核队列 -->
<template>
  <ElDialog
    :model-value="modelValue"
    title="上传标书材料"
    width="560px"
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
      <ElFormItem label="材料名称" prop="name">
        <ElInput v-model="form.name" placeholder="请输入材料名称" maxlength="100" />
      </ElFormItem>
      <ElFormItem label="所属分类" prop="categoryId">
        <ElTreeSelect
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
      <ElFormItem label="文件" prop="fileName">
        <ElUpload
          :auto-upload="false"
          :limit="1"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg"
        >
          <ElButton :icon="Upload">选择文件</ElButton>
          <template #tip>
            <div class="upload-tip">支持 PDF/Word/Excel/图片，单文件 ≤50MB</div>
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
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed } from 'vue'
  import { ElMessage, type FormInstance, type FormRules, type UploadFile } from 'element-plus'
  import { Upload } from '@element-plus/icons-vue'
  import { uploadMaterial, type MaterialCategory } from '@/api/biddingMaterial'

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
  const initialForm = () => ({
    name: '',
    categoryId: null as number | null,
    fileName: '',
    fileFormat: '',
    fileSize: 0,
    description: ''
  })
  const form = reactive(initialForm())
  const rules: FormRules = {
    name: [{ required: true, message: '请输入材料名称', trigger: 'blur' }],
    categoryId: [{ required: true, message: '请选择所属分类', trigger: 'change' }],
    fileName: [{ required: true, message: '请选择文件', trigger: 'change' }]
  }

  /** 校验文件大小并记录文件信息 */
  function handleFileChange(file: UploadFile) {
    const raw = file.raw
    if (raw && raw.size > 50 * 1024 * 1024) {
      ElMessage.error('文件大小不得超过50MB')
      form.fileName = ''
      return
    }
    form.fileName = file.name
    form.fileSize = Math.round((file.size || 0) / 1024)
    form.fileFormat = file.name.split('.').pop()?.toUpperCase() || ''
  }

  function handleFileRemove() {
    form.fileName = ''
    form.fileSize = 0
    form.fileFormat = ''
  }

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await uploadMaterial({
        categoryId: form.categoryId,
        name: form.name,
        fileFormat: form.fileFormat,
        fileSize: form.fileSize,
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
    Object.assign(form, initialForm())
  }
</script>

<style lang="scss" scoped>
  .upload-tip {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
</style>
