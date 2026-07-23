<!-- 爬虫平台配置新增/编辑弹窗：编辑时密码留空表示不修改 -->
<template>
  <ElDialog
    :model-value="open"
    :title="isEditing ? '编辑平台配置' : '新增平台配置'"
    width="560px"
    @update:model-value="handleClose"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
      <ElFormItem label="平台名称" prop="name">
        <ElInput v-model="form.name" placeholder="如 中国招标投标公共服务平台" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="平台URL" prop="url">
        <ElInput v-model="form.url" placeholder="请输入平台访问地址，如 https://www.example.com" />
      </ElFormItem>
      <ElFormItem label="登录账号" prop="account">
        <ElInput v-model="form.account" placeholder="请输入平台登录账号" autocomplete="off" />
      </ElFormItem>
      <ElFormItem label="登录密码" prop="password">
        <ElInput
          v-model="form.password"
          type="password"
          show-password
          autocomplete="new-password"
          :placeholder="isEditing ? '留空表示不修改密码' : '请输入平台登录密码'"
        />
      </ElFormItem>
      <ElFormItem label="抓取关键词" prop="keywords">
        <ElInput
          v-model="form.keywords"
          type="textarea"
          :rows="2"
          placeholder="多个关键词用逗号分隔，如：智慧城市,数字化,大数据"
        />
      </ElFormItem>
      <ElFormItem label="地域筛选" prop="regions">
        <ElSelect
          v-model="form.regions"
          multiple
          collapse-tags
          collapse-tags-tooltip
          clearable
          placeholder="选填，选择抓取的地域范围"
          style="width: 100%"
        >
          <ElOption v-for="r in REGION_OPTIONS" :key="r" :label="r" :value="r" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="抓取频率" prop="frequency">
        <ElSelect v-model="form.frequency" style="width: 100%">
          <ElOption label="每天" value="daily" />
          <ElOption label="每周" value="weekly" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="抓取时间" prop="crawlTime">
        <ElTimePicker
          v-model="form.crawlTime"
          format="HH:mm"
          value-format="HH:mm"
          placeholder="选择抓取时间"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="平台状态" prop="status">
        <ElRadioGroup v-model="form.status">
          <ElRadio :value="1">启用</ElRadio>
          <ElRadio :value="0">停用</ElRadio>
        </ElRadioGroup>
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="handleClose(false)">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import {
    addCrawlerPlatform,
    updateCrawlerPlatform,
    type CrawlerPlatform
  } from '@/api/crawlerConfig'

  const props = defineProps<{
    open: boolean
    /** 编辑目标，null 表示新增 */
    editData: CrawlerPlatform | null
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    success: []
  }>()

  // 地域可选项（静态省份列表）
  const REGION_OPTIONS = [
    '北京市',
    '上海市',
    '天津市',
    '重庆市',
    '广东省',
    '江苏省',
    '浙江省',
    '山东省',
    '河南省',
    '四川省',
    '湖北省',
    '湖南省',
    '福建省',
    '安徽省',
    '河北省',
    '陕西省',
    '辽宁省',
    '江西省',
    '云南省',
    '广西壮族自治区'
  ]

  const formRef = ref<FormInstance>()
  const submitLoading = ref(false)
  const isEditing = ref(false)

  const initialForm = () => ({
    id: undefined as number | undefined,
    name: '',
    url: '',
    account: '',
    password: '',
    keywords: '',
    regions: [] as string[],
    frequency: 'daily' as 'daily' | 'weekly',
    crawlTime: '02:00',
    status: 1
  })
  const form = reactive(initialForm())

  const formRules: FormRules = {
    name: [
      { required: true, message: '请输入平台名称', trigger: 'blur' },
      { min: 2, max: 50, message: '平台名称长度为2-50个字符', trigger: 'blur' }
    ],
    url: [
      { required: true, message: '请输入平台URL', trigger: 'blur' },
      { type: 'url', message: '请输入合法的URL地址', trigger: 'blur' }
    ],
    account: [{ required: true, message: '请输入登录账号', trigger: 'blur' }],
    password: [
      {
        validator: (_rule, value, callback) => {
          // 新增必填；编辑留空表示不修改
          if (!isEditing.value && !value) return callback(new Error('请输入登录密码'))
          callback()
        },
        trigger: 'blur'
      }
    ],
    keywords: [{ required: true, message: '请输入抓取关键词', trigger: 'blur' }],
    frequency: [{ required: true, message: '请选择抓取频率', trigger: 'change' }],
    crawlTime: [{ required: true, message: '请选择抓取时间', trigger: 'change' }]
  }

  // 打开时回填数据（密码不回填，留空表示不修改）
  watch(
    () => props.open,
    (val) => {
      if (!val) return
      isEditing.value = !!props.editData
      if (props.editData) {
        Object.assign(form, {
          id: props.editData.id,
          name: props.editData.name,
          url: props.editData.url,
          account: props.editData.account,
          password: '',
          keywords: props.editData.keywords,
          regions: Array.isArray(props.editData.regions) ? [...props.editData.regions] : [],
          frequency: props.editData.frequency,
          crawlTime: props.editData.crawlTime,
          status: props.editData.status
        })
      }
    }
  )

  function handleClose(val: boolean) {
    if (!val) emit('update:open', false)
  }

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      if (isEditing.value && form.id) {
        // 密码留空则不提交该字段，避免覆盖原密码
        const payload: Record<string, unknown> = { ...form, id: form.id }
        if (!form.password) delete payload.password
        await updateCrawlerPlatform(payload as Partial<CrawlerPlatform> & { id: number })
      } else {
        await addCrawlerPlatform({ ...form })
      }
      ElMessage.success('平台配置已保存')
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
  }
</script>
