<!-- 资质与证照左侧投标主体列表：按公司归集证照，显示各公司证照数/已过期数，选中后驱动右侧证照表 -->
<template>
  <aside class="subject-list">
    <header class="list-header">
      <span class="header-title">公司名称</span>
      <span class="header-sub">{{ stats.length }} 家</span>
    </header>
    <ElInput v-model="keyword" placeholder="搜索公司名称" clearable :prefix-icon="Search" />

    <!-- 全部公司：汇总行，与公司列表分隔 -->
    <div
      class="subject-item is-all"
      :class="{ 'is-active': modelValue === undefined }"
      @click="emit('update:modelValue', undefined)"
    >
      <div class="item-name">全部公司</div>
      <div class="item-meta">
        <span>证照 {{ allTotal }}</span>
        <span v-if="allExpired" class="meta-expired">已过期 {{ allExpired }}</span>
      </div>
    </div>

    <ElScrollbar v-loading="loading" class="list-body">
      <ul class="subject-items">
        <li
          v-for="s in filteredStats"
          :key="s.subjectId"
          class="subject-item"
          :class="{ 'is-active': modelValue === s.subjectId }"
          :title="s.subjectName"
          @click="emit('update:modelValue', s.subjectId)"
        >
          <div class="item-name">{{ s.subjectName }}</div>
          <div class="item-meta">
            <template v-if="s.total">
              <span>证照 {{ s.total }}</span>
              <span v-if="s.expired" class="meta-expired">已过期 {{ s.expired }}</span>
            </template>
            <span v-else class="meta-empty">暂无证照</span>
          </div>
        </li>
        <li v-if="!loading && !filteredStats.length" class="list-empty">无匹配的公司</li>
      </ul>
    </ElScrollbar>
  </aside>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import { getLicenseSubjectStats, type LicenseSubjectStat } from '@/api/enterpriseCredit'

  defineProps<{ modelValue?: number }>()
  const emit = defineEmits<{ (e: 'update:modelValue', id: number | undefined): void }>()

  // 主体统计：全局口径（不受证照类型筛选影响），证照增删改后由父组件调用 refresh 刷新
  const loading = ref(false)
  const stats = ref<LicenseSubjectStat[]>([])
  const keyword = ref('')

  const allTotal = computed(() => stats.value.reduce((sum, s) => sum + s.total, 0))
  const allExpired = computed(() => stats.value.reduce((sum, s) => sum + s.expired, 0))
  const filteredStats = computed(() => {
    // 搜索口径：去首尾空格、忽略大小写
    const kw = keyword.value.trim().toLowerCase()
    return kw
      ? stats.value.filter((s) => (s.subjectName || '').toLowerCase().includes(kw))
      : stats.value
  })

  /** 拉取各主体证照统计 */
  async function refresh() {
    loading.value = true
    try {
      const { data } = await getLicenseSubjectStats()
      stats.value = data || []
    } catch (e: any) {
      ElMessage.error(e.message || '加载主体统计失败')
    } finally {
      loading.value = false
    }
  }

  refresh()
  defineExpose({ refresh })
</script>

<style lang="scss" scoped>
  .subject-list {
    display: flex;
    flex-direction: column;
    height: 100%;

    .list-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 12px;

      .header-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .header-sub {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    // 全部公司与公司列表之间留出分隔
    .is-all {
      padding-bottom: 10px;
      margin: 12px 0 8px;
      border-bottom: 1px solid var(--el-border-color-lighter);
    }

    .list-body {
      flex: 1;
      overflow: hidden;
    }

    .subject-items {
      padding: 0;
      margin: 0;
      list-style: none;
    }

    .list-empty {
      padding: 24px 0;
      font-size: 13px;
      color: var(--el-text-color-placeholder);
      text-align: center;
    }

    // 主体项：上行公司名、下行证照概况；选中态左侧色条 + 浅底
    .subject-item {
      position: relative;
      padding: 8px 12px;
      margin-bottom: 2px;
      cursor: pointer;
      border-radius: 6px;

      &:hover {
        background: var(--el-fill-color-light);
      }

      &.is-active {
        background: var(--el-color-primary-light-9);

        &::before {
          position: absolute;
          top: 10px;
          bottom: 10px;
          left: 0;
          width: 3px;
          content: '';
          background: var(--el-color-primary);
          border-radius: 2px;
        }

        .item-name {
          font-weight: 600;
          color: var(--el-color-primary);
        }
      }

      // 公司名独占一行，超长截断（完整名称见 title 悬停）
      .item-name {
        overflow: hidden;
        font-size: 13px;
        line-height: 20px;
        color: var(--el-text-color-primary);
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .item-meta {
        display: flex;
        gap: 10px;
        margin-top: 2px;
        font-size: 12px;
        line-height: 18px;
        color: var(--el-text-color-secondary);
        white-space: nowrap;

        .meta-expired {
          color: var(--el-color-danger);
        }

        .meta-empty {
          color: var(--el-text-color-placeholder);
        }
      }
    }
  }
</style>
