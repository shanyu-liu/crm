<!-- 爬虫平台配置编辑表单：新增/编辑共用。编辑时密码留空表示不修改。
     通过 ref 暴露 submit()，成功回传合并后的平台对象，对外契约与商机 InfoEdit 一致。 -->
<template>
  <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
    <ElFormItem label="客户单位">
      <ElSelect
        v-model="form.customerId"
        filterable
        clearable
        placeholder="请选择客户单位（选填）"
        :loading="customersLoading"
        style="width: 100%"
      >
        <ElOption
          v-for="customer in customerOptions"
          :key="customer.id"
          :label="customer.name"
          :value="customer.id"
        />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="客户等级">
      <CustomerGradeTag :customer-id="form.customerId" :grade="selectedCustomer?.customerGrade" />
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
        :placeholder="isEditing ? '留空表示不修改密码' : '选填，平台无需登录时可留空'"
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
      <ElSelect fit-input-width filterable v-model="form.frequency" style="width: 100%">
        <ElOption
          v-for="o in frequencyOptions(form.frequency)"
          :key="o.value"
          :label="o.label"
          :value="o.value"
        />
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
        <ElRadio v-for="o in crawlerStatusOptions(form.status)" :key="o.value" :value="o.value">{{
          o.label
        }}</ElRadio>
      </ElRadioGroup>
    </ElFormItem>
  </ElForm>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch, onMounted } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Plus, Delete } from '@element-plus/icons-vue'
  import { getCustomerOptions } from '@/api/customer'
  import CustomerGradeTag from '@/components/business/CustomerGradeTag/index.vue'
  import { useDictOptions } from '@/composables/useDictOptions'
  import {
    addCrawlerPlatform,
    updateCrawlerPlatform,
    type CrawlerPlatform
  } from '@/api/crawlerConfig'
  import { isValidCrawlerUrl, splitCrawlerKeywords } from '@/utils/crawlerPlatform'

  defineOptions({ name: 'PlatformInfoEdit' })

  // editData 有值即编辑态，回填其字段（密码不回填）；null 为新增态
  const props = defineProps<{ editData?: CrawlerPlatform | null }>()
  const emit = defineEmits<{ (e: 'success', saved: CrawlerPlatform): void }>()

  // 平台状态、抓取频率选项取字典；补回当前值对应的已停用项，编辑存量记录时照常回显
  const { optionsWithCurrent: crawlerStatusOptions } = useDictOptions('crawler_status')
  const { optionsWithCurrent: frequencyOptions } = useDictOptions('crawler_frequency')

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const customersLoading = ref(false)
  const customerOptions = ref<NonNullable<Awaited<ReturnType<typeof getCustomerOptions>>['data']>>(
    []
  )
  const isEditing = computed(() => !!(props.editData && props.editData.id))

  const initialForm = () => ({
    id: undefined as number | undefined,
    customerId: undefined as number | undefined,
    url: '',
    account: '',
    password: '',
    keywords: '',
    frequency: 'daily' as 'daily' | 'weekly',
    crawlTimes: ['02:00'] as string[],
    status: 1
  })
  const form = reactive(initialForm())
  const selectedCustomer = computed(() =>
    customerOptions.value.find(({ id }) => id === form.customerId)
  )

  const formRules: FormRules = {
    url: [
      { required: true, whitespace: true, message: '请输入平台URL', trigger: 'blur' },
      // 与导入、服务端同口径：只接受 http/https 网址（内置 type:'url' 会放行 ftp:// 与 // 开头）
      {
        validator: (_rule, value, callback) =>
          !String(value ?? '').trim() || isValidCrawlerUrl(value)
            ? callback()
            : callback(new Error('请输入合法的URL地址')),
        trigger: 'blur'
      }
    ],
    account: [{ max: 100, message: '登录账号长度不能超过100个字符', trigger: 'blur' }],
    // 只填分隔符（如「,,」）拆不出关键词，与服务端同口径按未填处理
    keywords: [
      {
        validator: (_rule, value, callback) =>
          splitCrawlerKeywords(value).length ? callback() : callback(new Error('请输入抓取关键词')),
        trigger: 'blur'
      }
    ],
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

  async function loadCustomers() {
    customersLoading.value = true
    try {
      const { data } = await getCustomerOptions()
      customerOptions.value = data || []
    } catch {
      ElMessage.error('获取客户档案选项失败')
    } finally {
      customersLoading.value = false
    }
  }

  /** 归一化抓取时间为数组：兼容历史单值字符串，去空去重升序，空则回落默认值 */
  function normalizeTimes(value: string[] | string | undefined): string[] {
    const arr = Array.isArray(value) ? value : value ? [value] : []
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

  /** 按 editData 回填/清空表单（密码不回填，留空表示不修改） */
  function resetFromProps() {
    const d = props.editData
    if (d && d.id) {
      Object.assign(form, {
        id: d.id,
        customerId: d.customerId ?? undefined,
        url: d.url,
        account: d.account,
        password: '',
        keywords: d.keywords,
        frequency: d.frequency,
        crawlTimes: normalizeTimes(d.crawlTimes),
        status: d.status
      })
    } else {
      Object.assign(form, initialForm())
    }
    formRef.value?.clearValidate()
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true 并回传合并后的平台对象 */
  async function submit(): Promise<boolean> {
    try {
      await formRef.value?.validate()
      submitting.value = true
      // 提交前去重去空，避免同一时间点重复配置
      const crawlTimes = normalizeTimes(form.crawlTimes)
      let saved: CrawlerPlatform
      if (isEditing.value && form.id) {
        // 密码留空则不提交该字段，避免覆盖原密码
        // 客户单位选填：清空时显式传 null，避免 undefined 被序列化丢弃导致清空不生效
        const payload: Record<string, unknown> = {
          ...form,
          customerId: form.customerId || null,
          crawlTimes,
          id: form.id
        }
        if (!form.password) delete payload.password
        const { data } = await updateCrawlerPlatform(
          payload as Partial<CrawlerPlatform> & { id: number }
        )
        // 合并本地表单值到原对象作为回显兜底（密码不写回、保留原时间戳）
        saved =
          data && typeof data === 'object'
            ? (data as CrawlerPlatform)
            : ({
                ...(props.editData as CrawlerPlatform),
                ...form,
                customerUnitName: selectedCustomer.value?.name || '',
                customerGrade: selectedCustomer.value?.customerGrade || '',
                crawlTimes,
                password: (props.editData as CrawlerPlatform).password
              } as CrawlerPlatform)
      } else {
        const { data } = await addCrawlerPlatform({
          ...form,
          customerId: form.customerId || null,
          crawlTimes
        })
        saved = data as CrawlerPlatform
      }
      ElMessage.success('平台配置已保存')
      emit('success', saved)
      return true
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  // editData 变化时回填/清空表单
  watch(() => props.editData, resetFromProps, { immediate: true })
  onMounted(loadCustomers)

  defineExpose({ submit, submitting })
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
