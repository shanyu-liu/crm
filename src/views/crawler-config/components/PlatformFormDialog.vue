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
        <ElInput v-model="form.account" placeholder="选填，平台登录账号" autocomplete="off" />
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
      <ElFormItem label="抓取频率" prop="frequency">
        <ElSelect v-model="form.frequency" style="width: 100%">
          <ElOption label="每天" value="daily" />
          <ElOption label="每周" value="weekly" />
        </ElSelect>
      </ElFormItem>
      <!-- 抓取时间支持配置多个，同时生效；逐行增删 -->
      <ElFormItem label="抓取时间" prop="crawlTimes">
        <div class="crawl-times">
          <div v-for="(_, index) in form.crawlTimes" :key="index" class="crawl-time-row">
            <ElTimePicker
              v-model="form.crawlTimes[index]"
              format="HH:mm"
              value-format="HH:mm"
              placeholder="选择抓取时间"
              style="flex: 1"
            />
            <ElButton
              link
              type="danger"
              :icon="Delete"
              :disabled="form.crawlTimes.length <= 1"
              @click="removeCrawlTime(index)"
            />
          </div>
          <ElButton link type="primary" :icon="Plus" @click="addCrawlTime">添加时间</ElButton>
        </div>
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
  import { Plus, Delete } from '@element-plus/icons-vue'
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
    frequency: 'daily' as 'daily' | 'weekly',
    crawlTimes: ['02:00'] as string[],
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
    account: [{ max: 100, message: '登录账号长度不能超过100个字符', trigger: 'blur' }],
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
    crawlTimes: [
      {
        validator: (_rule, value, callback) => {
          const arr = Array.isArray(value) ? value : []
          // 至少配置一个时间点，且不允许存在未填的空行
          if (!arr.length) return callback(new Error('请至少配置一个抓取时间'))
          if (arr.some((t) => !t)) return callback(new Error('请完成所有抓取时间的选择'))
          callback()
        },
        trigger: 'change'
      }
    ]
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
          frequency: props.editData.frequency,
          crawlTimes: normalizeTimes(props.editData.crawlTimes),
          status: props.editData.status
        })
      }
    }
  )

  function handleClose(val: boolean) {
    if (!val) emit('update:open', false)
  }

  /** 归一化抓取时间为数组：兼容历史单值字符串，去空去重，空则回落默认值 */
  function normalizeTimes(value: string[] | string | undefined): string[] {
    const arr = Array.isArray(value) ? value : value ? [value] : []
    // 去空去重后按时间升序（HH:mm 字典序即时间序），与 mock 侧 normalizeCrawlTimes 存储口径一致
    const cleaned = [...new Set(arr.map((t) => String(t).trim()).filter(Boolean))].sort()
    return cleaned.length ? cleaned : ['02:00']
  }

  /** 追加一个空时间行供用户选择 */
  function addCrawlTime() {
    form.crawlTimes.push('')
  }

  /** 删除指定时间行（至少保留一行由禁用按钮兜底） */
  function removeCrawlTime(index: number) {
    if (form.crawlTimes.length <= 1) return
    form.crawlTimes.splice(index, 1)
  }

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      // 提交前去重去空，避免同一时间点重复配置
      const crawlTimes = normalizeTimes(form.crawlTimes)
      if (isEditing.value && form.id) {
        // 密码留空则不提交该字段，避免覆盖原密码
        const payload: Record<string, unknown> = { ...form, crawlTimes, id: form.id }
        if (!form.password) delete payload.password
        await updateCrawlerPlatform(payload as Partial<CrawlerPlatform> & { id: number })
      } else {
        await addCrawlerPlatform({ ...form, crawlTimes })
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

<style lang="scss" scoped>
  // 多个抓取时间行纵向排列，每行时间选择器占满剩余宽度、删除按钮居右
  .crawl-times {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;

    .crawl-time-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
  }
</style>
