<!-- 爬虫平台配置详情抽屉：只读展示平台的基本信息与采集配置（密码脱敏，URL 仅安全协议可点击） -->
<template>
  <ElDrawer v-model="visible" title="平台配置详情" size="680px">
    <div v-if="detail" class="detail-wrap">
      <!-- 基本信息 -->
      <DetailSection title="基本信息">
        <template #tag>
          <ElTag
            :type="detail.status === 1 ? 'success' : 'info'"
            size="small"
            disable-transitions
          >
            {{ detail.status === 1 ? '启用' : '停用' }}
          </ElTag>
        </template>
        <ElDescriptions :column="1" border>
          <ElDescriptionsItem label="平台ID">{{ detail.id ?? '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="平台名称">{{ detail.name || '-' }}</ElDescriptionsItem>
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
        </ElDescriptions>
      </DetailSection>
      <!-- 采集配置：字段顺序与新增/编辑表单保持一致（关键词→频率→时间） -->
      <DetailSection title="采集配置">
        <ElDescriptions :column="1" border>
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
        </ElDescriptions>
      </DetailSection>
    </div>
    <ElEmpty v-else description="暂无数据" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { View, Hide } from '@element-plus/icons-vue'
  import { getCrawlerPlatformPassword, type CrawlerPlatform } from '@/api/crawlerConfig'
  import DetailSection from '@/components/business/DetailSection/index.vue'

  defineOptions({ name: 'PlatformDetailDrawer' })

  const props = defineProps<{ open: boolean; detail: CrawlerPlatform | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  // 抓取频率枚举映射
  const FREQUENCY_MAP: Record<string, string> = { daily: '每天', weekly: '每周' }

  const visible = ref(false)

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
    const id = props.detail?.id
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

  // 关键词按逗号（中英文）拆分为标签，过滤空项
  const keywordList = computed(() =>
    (props.detail?.keywords || '')
      .split(/[,，]/)
      .map((k) => k.trim())
      .filter(Boolean)
  )

  // 抓取时间点列表：兼容数组与历史单值字符串，过滤空项
  const crawlTimeList = computed(() => {
    const raw = props.detail?.crawlTimes
    const arr = Array.isArray(raw) ? raw : raw ? [raw] : []
    return arr.map((t) => String(t).trim()).filter(Boolean)
  })

  // URL 仅在 http/https 协议下才渲染为可点击外链，防止 javascript: 等恶意协议
  const safeUrl = computed(() => {
    const raw = props.detail?.url?.trim()
    if (!raw) return ''
    return /^https?:\/\//i.test(raw) ? raw : ''
  })

  // 同时监听打开状态与平台 id：抽屉不关直接切换到另一平台时（open 恒为 true）
  // 也能触发重置，避免残留上一个平台的明文密码造成串号泄露
  watch(
    [() => props.open, () => props.detail?.id],
    ([open]) => {
      visible.value = open
      passwordVisible.value = false
      plainPassword.value = ''
      hasFetched.value = false
    }
  )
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
    align-items: center;
    gap: 8px;

    .password-text {
      // 明文可能较长，允许换行且保留占位字符间距
      word-break: break-all;
      letter-spacing: 1px;
    }
  }
</style>
