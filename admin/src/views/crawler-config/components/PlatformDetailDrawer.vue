<!-- 爬虫平台配置详情抽屉：展示平台的基本信息与采集配置，支持就地编辑全部字段（编辑态由统一表单承载、采集配置只读区隐藏；密码脱敏，URL 仅安全协议可点击） -->
<template>
  <ElDrawer class="crm-detail-drawer" v-model="visible" title="平台配置详情" size="1600px">
    <div v-if="detail" class="detail-wrap">
      <!-- 基本信息 -->
      <DetailSection title="基本信息">
        <template #tag>
          <ElTag :type="detail.status === 1 ? 'success' : 'info'" size="small" disable-transitions>
            {{ detail.status === 1 ? '启用' : '停用' }}
          </ElTag>
        </template>
        <!-- 只读态显示编辑，编辑态显示保存/取消 -->
        <template #actions>
          <template v-if="!editMode">
            <ElButton v-if="canEdit" link type="primary" @click="editMode = true"> 编辑 </ElButton>
          </template>
          <template v-else>
            <ElButton link @click="editMode = false">取消</ElButton>
            <ElButton link type="primary" :loading="editRef?.submitting" @click="handleSave"
              >保存</ElButton
            >
          </template>
        </template>
        <!-- 编辑态：复用统一编辑表单（含基本信息 + 采集配置全部字段） -->
        <PlatformInfoEdit
          v-if="editMode"
          ref="editRef"
          :edit-data="detail"
          @success="handleSaved"
        />
        <!-- detail-desc-uniform：标签列定宽，与全站详情表一致（见 app.scss），单列加 is-single-col -->
        <DetailDescriptions v-else class="detail-desc-uniform" :column="3">
          <ElDescriptionsItem label="平台编号">{{ detail.code || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="客户单位">{{
            detail.customerUnitName || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="客户等级">
            <CustomerGradeTag :customer-id="detail.customerId" :grade="detail.customerGrade" />
          </ElDescriptionsItem>
          <ElDescriptionsItem label="平台URL">
            <ElLink
              v-if="safeUrl"
              :href="safeUrl"
              type="primary"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ detail.url }}
            </ElLink>
            <span v-else>{{ detail.url || '-' }}</span>
          </ElDescriptionsItem>
          <ElDescriptionsItem label="登录账号">{{ detail.account || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="登录密码">
            <div class="password-field">
              <span class="password-text">{{ passwordDisplay }}</span>
              <ElButton
                v-if="canViewPassword"
                link
                type="primary"
                :icon="passwordVisible ? Hide : View"
                :loading="passwordLoading"
                @click="togglePassword"
              >
                {{ passwordVisible ? '隐藏' : '查看' }}
              </ElButton>
            </div>
          </ElDescriptionsItem>
          <ElDescriptionsItem label="创建时间">{{ detail.createTime || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="更新时间">{{ detail.updateTime || '-' }}</ElDescriptionsItem>
        </DetailDescriptions>
      </DetailSection>
      <!-- 采集配置：字段顺序与新增/编辑表单保持一致（关键词→频率→时间）；编辑态由上方统一表单承载，此处隐藏 -->
      <DetailSection v-if="!editMode" title="采集配置">
        <DetailDescriptions class="detail-desc-uniform" :column="3">
          <ElDescriptionsItem label="抓取关键词">
            <div v-if="keywordList.length" class="tag-list">
              <ElTag
                v-for="kw in keywordList"
                :key="kw"
                size="small"
                type="warning"
                disable-transitions
              >
                {{ kw }}
              </ElTag>
            </div>
            <span v-else>-</span>
          </ElDescriptionsItem>
          <ElDescriptionsItem label="抓取频率">{{
            FREQUENCY_MAP[detail.frequency] || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="抓取时间">
            <div v-if="crawlTimeList.length" class="tag-list">
              <ElTag
                v-for="t in crawlTimeList"
                :key="t"
                size="small"
                type="primary"
                disable-transitions
              >
                {{ t }}
              </ElTag>
            </div>
            <span v-else>-</span>
          </ElDescriptionsItem>
        </DetailDescriptions>
      </DetailSection>
    </div>
    <ElEmpty v-else description="暂无数据" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { View, Hide } from '@element-plus/icons-vue'
  import { getCrawlerPlatformPassword, type CrawlerPlatform } from '@/api/crawlerConfig'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import CustomerGradeTag from '@/components/business/CustomerGradeTag/index.vue'
  import PlatformInfoEdit from './PlatformInfoEdit.vue'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { splitCrawlerKeywords } from '@/utils/crawlerPlatform'

  defineOptions({ name: 'PlatformDetailDrawer' })

  // canEdit / canViewPassword 由父页按按钮权限传入，未传时按无权限处理
  const props = defineProps<{
    open: boolean
    detail: CrawlerPlatform | null
    canEdit?: boolean
    canViewPassword?: boolean
  }>()
  // 编辑保存后通知父级刷新列表
  const emit = defineEmits<{ 'update:open': [value: boolean]; refresh: [] }>()

  // 抓取频率名称映射：取字典 crawler_frequency，字典未加载时用原文兜底
  const { labelMap: frequencyLabels } = useDictOptions('crawler_frequency')
  const FREQUENCY_MAP = computed<Record<string, string>>(() => ({
    daily: '每天',
    weekly: '每周',
    ...frequencyLabels.value
  }))

  const visible = ref(false)

  // 详情内部副本：props.detail 为列表下发的只读行，编辑保存后就地更新此副本刷新展示
  const detail = ref<CrawlerPlatform | null>(props.detail)

  // 基本信息就地编辑态 + 编辑表单引用
  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof PlatformInfoEdit>>()

  /** 点击保存：触发子表单提交 */
  async function handleSave() {
    await editRef.value?.submit()
  }

  /** 编辑保存成功：更新本地详情、回到只读态、重置密码明文状态、通知父级刷新列表 */
  function handleSaved(saved: CrawlerPlatform) {
    detail.value = saved
    editMode.value = false
    passwordVisible.value = false
    plainPassword.value = ''
    hasFetched.value = false
    emit('refresh')
  }

  // 登录密码明文查看：列表下发的密码已脱敏，明文需点击后单独按需拉取
  const passwordVisible = ref(false)
  const passwordLoading = ref(false)
  const plainPassword = ref('')
  // 是否已成功拉取过明文（独立标记，避免用空密码的真值误判缓存/展示状态）
  const hasFetched = ref(false)

  // 明文可见且已拉取时展示明文（空密码也如实展示），否则统一掩码
  const passwordDisplay = computed(() =>
    passwordVisible.value && hasFetched.value ? plainPassword.value || '（空）' : '••••••'
  )

  /** 切换密码明文/掩码：首次查看时按需拉取明文 */
  async function togglePassword() {
    if (passwordVisible.value) {
      passwordVisible.value = false
      return
    }
    const id = detail.value?.id
    if (!id) return
    // 已拉取过则直接展示，避免重复请求（空密码同样命中缓存）
    if (hasFetched.value) {
      passwordVisible.value = true
      return
    }
    passwordLoading.value = true
    try {
      const { data } = await getCrawlerPlatformPassword(id)
      plainPassword.value = data?.password || ''
      hasFetched.value = true
      passwordVisible.value = true
    } catch (error: any) {
      ElMessage.error(error.message || '获取登录密码失败')
    } finally {
      passwordLoading.value = false
    }
  }

  // 关键词按中英文逗号、顿号拆分为标签（与命中关键词计算同口径），去空去重
  const keywordList = computed(() => splitCrawlerKeywords(detail.value?.keywords))

  // 抓取时间点列表：兼容数组与历史单值字符串，过滤空项
  const crawlTimeList = computed(() => {
    const raw = detail.value?.crawlTimes
    const arr = Array.isArray(raw) ? raw : raw ? [raw] : []
    return arr.map((t) => String(t).trim()).filter(Boolean)
  })

  // URL 仅在 http/https 协议下才渲染为可点击外链，防止 javascript: 等恶意协议
  const safeUrl = computed(() => {
    const raw = detail.value?.url?.trim()
    if (!raw) return ''
    return /^https?:\/\//i.test(raw) ? raw : ''
  })

  // 同时监听打开状态与平台 id：抽屉不关直接切换到另一平台时（open 恒为 true）
  // 也能触发重置，避免残留上一个平台的明文密码造成串号泄露
  watch([() => props.open, () => props.detail?.id], ([open]) => {
    visible.value = open
    // 同步列表下发的最新行到内部副本，并回到只读态
    detail.value = props.detail
    editMode.value = false
    passwordVisible.value = false
    plainPassword.value = ''
    hasFetched.value = false
  })
  watch(visible, (val) => emit('update:open', val))
</script>

<style lang="scss" scoped>
  // 信息块之间留统一间距，与其他详情抽屉保持一致
  .detail-wrap {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  // 关键词/时间标签换行排列
  .tag-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  // 登录密码：明文/掩码文本与查看按钮同行对齐
  .password-field {
    display: flex;
    gap: 8px;
    align-items: center;

    .password-text {
      letter-spacing: 1px;
      // 明文可能较长，允许换行且保留占位字符间距
      word-break: break-all;
    }
  }
</style>
