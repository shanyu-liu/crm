<!-- 判重命中商机：审批申请表与线索转商机申请共用 -->
<template>
  <section v-if="matches.length" class="duplicate-card" aria-labelledby="duplicate-title">
    <div class="duplicate-card__header">
      <div>
        <span class="duplicate-card__eyebrow">判重结果</span>
        <div class="duplicate-card__title-row">
          <h4 id="duplicate-title">发现重复商机</h4>
          <ElTag type="warning" effect="plain" round size="small">{{ matches.length }} 条</ElTag>
        </div>
      </div>
      <span class="duplicate-card__rule">所属客户 + 联系人姓名匹配</span>
    </div>

    <div class="duplicate-list">
      <article v-for="(item, index) in matches" :key="item.id" class="duplicate-item">
        <span class="duplicate-item__index">{{ String(index + 1).padStart(2, '0') }}</span>
        <div class="duplicate-item__body">
          <div class="duplicate-item__title-row">
            <strong>{{ item.name || item.code || '未命名商机' }}</strong>
            <ElTag type="warning" effect="light" size="small">重复商机</ElTag>
          </div>
          <div class="duplicate-item__facts">
            <span><i>负责人</i>{{ item.ownerName || '公海池' }}</span>
            <span><i>所属部门</i>{{ item.deptName || '未分配部门' }}</span>
            <span v-if="item.code"><i>商机编号</i>{{ item.code }}</span>
          </div>
        </div>
        <ElButton
          v-if="canViewDetail"
          class="duplicate-item__action"
          link
          type="primary"
          size="small"
          @click="goDetail(item.id)"
        >
          查看详情 <span aria-hidden="true">→</span>
        </ElButton>
      </article>
    </div>

    <p class="duplicate-card__tip">请核实重复商机归属。选择继续创建后，将提交领导审批。</p>
  </section>
</template>

<script setup lang="ts">
  import type { OpportunityDuplicateMatch } from '@/api/opportunity'
  import { useAuth } from '@/composables/useAuth'

  type DuplicateMatch = Partial<OpportunityDuplicateMatch> & { id: number | string }

  defineProps<{ matches: DuplicateMatch[] }>()
  const emit = defineEmits<{ go: [{ target: { type: 'opportunity'; id: number } }] }>()

  // 重复商机不是本次审批单据，可能属于他人，打开详情按商机列表的详情权限收紧
  const { hasAuth } = useAuth()
  const canViewDetail = computed(() => hasAuth('opportunity:list:detail'))

  function goDetail(id: number | string) {
    if (!canViewDetail.value) return
    emit('go', { target: { type: 'opportunity', id: Number(id) } })
  }
</script>

<style scoped>
  .duplicate-card {
    padding: 16px 18px 14px;
    margin-top: 18px;
    overflow: hidden;
    background: linear-gradient(135deg, #fffaf0 0%, #fff 72%);
    border: 1px solid #f3d7a3;
    border-radius: 10px;
    box-shadow: 0 4px 14px rgb(240 168 0 / 8%);
  }

  .duplicate-card__header,
  .duplicate-item,
  .duplicate-item__title-row,
  .duplicate-card__title-row {
    display: flex;
    align-items: center;
  }

  .duplicate-card__header {
    justify-content: space-between;
    padding-bottom: 12px;
    border-bottom: 1px solid rgb(243 215 163 / 70%);
  }

  .duplicate-card__eyebrow {
    display: block;
    margin-bottom: 3px;
    font-size: 11px;
    letter-spacing: 0.08em;
    color: #b88230;
  }

  .duplicate-card__title-row {
    gap: 8px;
  }

  .duplicate-card h4 {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  .duplicate-card__rule {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .duplicate-list {
    display: grid;
    gap: 8px;
    padding-top: 12px;
  }

  .duplicate-item {
    gap: 12px;
    min-height: 58px;
    padding: 10px 12px;
    background: rgb(255 255 255 / 88%);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 7px;
    transition:
      border-color 0.2s ease,
      box-shadow 0.2s ease;
  }

  .duplicate-item:hover {
    border-color: #e6a23c;
    box-shadow: 0 3px 10px rgb(64 158 255 / 10%);
  }

  .duplicate-item__index {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 28px;
    width: 28px;
    height: 28px;
    font-size: 11px;
    font-weight: 600;
    color: #b88230;
    background: #fff3d8;
    border-radius: 50%;
  }

  .duplicate-item__body {
    flex: 1;
    min-width: 0;
  }

  .duplicate-item__title-row {
    gap: 8px;
    min-width: 0;
  }

  .duplicate-item__title-row strong {
    overflow: hidden;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .duplicate-item__facts {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 20px;
    margin-top: 6px;
    font-size: 12px;
    color: var(--el-text-color-regular);
  }

  .duplicate-item__facts span {
    display: inline-flex;
    gap: 5px;
  }

  .duplicate-item__facts i {
    font-style: normal;
    color: var(--el-text-color-secondary);
  }

  .duplicate-item__action {
    flex: 0 0 auto;
    padding-right: 0;
  }

  .duplicate-card__tip {
    padding-top: 10px;
    margin: 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  @media (max-width: 680px) {
    .duplicate-card__header {
      align-items: flex-start;
      flex-direction: column;
      gap: 5px;
    }

    .duplicate-item {
      align-items: flex-start;
    }

    .duplicate-item__action {
      align-self: center;
    }
  }
</style>
