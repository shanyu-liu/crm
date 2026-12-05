<!-- 工作台审批单抽屉：变更内容 + 申请内容（发起表单原样只读）+ 关联业务信息 + 审批记录 + 意见与通过/驳回；
     「查看业务详情」在工作台内弹出业务详情抽屉，不跳页 -->
<template>
  <ElDrawer
    class="crm-detail-drawer"
    :model-value="open"
    :title="task ? `${task.typeName}审批单` : '审批单'"
    :size="drawerSize"
    destroy-on-close
    @update:model-value="emit('update:open', $event)"
  >
    <template v-if="task">
      <header class="ad-head">
        <div class="ad-tags">
          <ElTag size="small" disable-transitions>{{ task.typeName }}</ElTag>
          <ApprovalStatusBadge :status="task.status" />
          <span v-if="detail?.serialNo" class="ad-serial">编号 {{ detail.serialNo }}</span>
        </div>
        <h2>{{ task.title }}</h2>
        <p class="ad-meta">
          <span>{{ task.applicantName || '-' }} 提交于 {{ task.submitTime || '-' }}</span>
          <span v-if="task.currentNode">当前：{{ task.currentNode }}</span>
          <span v-if="detail?.task.customerId"
            >客户单位：{{ detail.task.customerName
            }}<CustomerGradeTag
              :customer-id="detail.task.customerId"
              :grade="detail.task.customerGrade"
          /></span>
        </p>
      </header>

      <div v-loading="loading" class="ad-body">
        <ElAlert v-if="loadError" :title="loadError" type="error" :closable="false" show-icon />

        <ElTabs v-else-if="detail" v-model="activeSection" class="approval-detail-tabs">
          <ElTabPane label="申请内容" name="application">
            <!-- 变更类审批：改动明细放最前，审批人最关心改了什么 -->
            <section v-if="detail.changes?.length" class="ad-section">
              <h3>
                变更内容
                <em>{{ detail.changes.length }} 项</em>
              </h3>
              <table class="ad-changes">
                <thead>
                  <tr><th>字段</th><th>变更前</th><th>变更后</th></tr>
                </thead>
                <tbody>
                  <tr v-for="c in detail.changes" :key="c.label">
                    <td>{{ c.label }}</td>
                    <td class="before">{{ c.before || '空' }}</td>
                    <td class="after">{{ c.after || '空' }}</td>
                  </tr>
                </tbody>
              </table>
            </section>

            <!-- 申请内容：按发起表单原样只读回显（同一份字段编排），变更单回显提交的改后值 -->
            <section class="ad-section">
              <h3>申请内容</h3>
              <ApplyFormView
                v-if="detail.form"
                :form="detail.form"
                @go="(link) => emit('go', link)"
              />
              <ElEmpty v-else :image-size="60" description="申请对应的业务记录已删除" />
            </section>

            <!-- 关联业务信息：被审对象与上下文（附件可预览/下载），无关联信息的来源不出 -->
            <section
              v-for="(b, i) in detail.related || []"
              :key="`${b.kind}-${i}`"
              class="ad-section"
            >
              <h3>{{ b.title }}</h3>
              <RelatedInfoView :block="b" />
            </section>
          </ElTabPane>
          <ElTabPane label="审批记录" name="history">
            <section class="ad-section">
              <h3>审批记录</h3>
              <ElEmpty v-if="!detail.history.length" :image-size="60" description="暂无审批记录" />
              <ol v-else class="ad-steps">
                <li v-for="(s, i) in detail.history" :key="i" :class="stepClass(s.result)">
                  <span class="dot" aria-hidden="true" />
                  <div class="step-main">
                    <div class="step-head">
                      <!-- 未处理显示指定审批人，已处理显示实际处理人；状态独立展示 -->
                      <strong>{{ s.node }}</strong>
                      <span class="step-op">处理人：{{ s.operator || '—' }}</span>
                      <span class="step-result">{{ s.result }}</span>
                      <time v-if="s.time">{{ s.time }}</time>
                    </div>
                    <p v-if="s.comment" class="step-comment">{{ s.comment }}</p>
                  </div>
                </li>
              </ol>
            </section>
          </ElTabPane>
        </ElTabs>
      </div>
    </template>
    <template #footer>
      <div class="ad-footer">
        <p v-if="task && pendingView && !task.handleable && !canReview" class="ad-hint">
          该类审批需在业务页面处理
        </p>
        <ElInput
          v-if="canHandle"
          v-model="comment"
          class="ad-comment"
          type="textarea"
          :rows="2"
          maxlength="200"
          show-word-limit
          placeholder="审批意见（驳回时必填）"
        />
        <!-- 操作行：查看业务详情在前，驳回/通过在后 -->
        <div v-if="hasBizLink || canHandle || canReview" class="ad-actions">
          <ElButton
            v-if="hasBizLink"
            @click="
              openBizDetail()
            "
          >
            查看业务详情
          </ElButton>
          <!-- 标书审核：须录入校验结论，不走通过/驳回快捷处理，改开审核处理表单 -->
          <ElButton v-if="canReview" type="primary" @click="task && emit('review', task)">
            审核
          </ElButton>
          <template v-if="canHandle">
            <ElButton :loading="submitting === 'reject'" @click="submit('reject')">驳回</ElButton>
            <ElButton type="primary" :loading="submitting === 'approve'" @click="submit('approve')">
              通过
            </ElButton>
          </template>
        </div>
      </div>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import CustomerGradeTag from '@/components/business/CustomerGradeTag/index.vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  // 审批单抽屉：打开时按来源拉审批单详情；处理成功上抛 handled 由父级刷新列表与计数
  import { computed, ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getApprovalCenterDetail,
    type ApprovalCenterDetail,
    type ApprovalHistoryStep,
    type ApprovalTask
  } from '@/api/approvalCenter'
  import { getOperator, submitApproval } from '../approvalActions'
  import ApplyFormView from './apply-forms/ApplyFormView.vue'
  import RelatedInfoView from './related/RelatedInfoView.vue'
  import { resolveApprovalBizLink, type BizLink } from '../workbench'

  const props = defineProps<{
    open: boolean
    task: ApprovalTask | null
    /** 当前视角是否为待我审批（其余视角只读） */
    pendingView: boolean
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    /** 查看业务详情：由工作台弹出对应业务详情抽屉 */
    go: [link: BizLink]
    handled: []
    /** 标书审核：由父级打开审核处理表单 */
    review: [task: ApprovalTask]
  }>()

  const comment = ref('')
  const activeSection = ref('application')
  const submitting = ref<'approve' | 'reject' | null>(null)
  const detail = ref<ApprovalCenterDetail | null>(null)
  const loading = ref(false)
  const loadError = ref('')
  let requestSeq = 0

  const canHandle = computed(() => props.pendingView && !!props.task?.handleable)
  // 待我审批视角下的标书审核单：激活节点审核人是本人，可打开审核处理表单
  const canReview = computed(() => props.pendingView && props.task?.sourceType === 'bidDocReview')
  const approvalBizLink = computed(() =>
    props.task ? resolveApprovalBizLink(props.task) : null
  )
  const hasBizLink = computed(() => !!approvalBizLink.value)
  // 保留宽屏详情，给申请明细和审批记录留出完整展示空间。
  const drawerSize = '1600px'

  // 打开或切换任务时重新拉详情；requestSeq 丢弃过期响应
  async function loadDetail() {
    const task = props.task
    if (!props.open || !task) return
    activeSection.value = 'application'
    const seq = ++requestSeq
    loading.value = true
    loadError.value = ''
    detail.value = null
    try {
      const { data } = await getApprovalCenterDetail({
        sourceType: task.sourceType,
        sourceId: task.sourceId,
        operatorId: getOperator().operatorId
      })
      if (seq === requestSeq) detail.value = data
    } catch (error: any) {
      if (seq === requestSeq) loadError.value = error?.message || '审批单加载失败'
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  watch(
    () => props.task?.key,
    () => {
      comment.value = ''
    }
  )
  watch(() => [props.open, props.task?.key], loadDetail, { immediate: true })

  function openBizDetail() {
    if (approvalBizLink.value) emit('go', approvalBizLink.value)
  }

  // 审批记录节点配色
  function stepClass(result: ApprovalHistoryStep['result']) {
    const map: Record<string, string> = {
      提交: 'is-submit',
      通过: 'is-pass',
      驳回: 'is-reject',
      待处理: 'is-current',
      撤回: 'is-muted',
      未开始: 'is-muted'
    }
    return map[result]
  }

  // 提交审批：驳回意见必填，失败（含已被他人处理）由 submitApproval 统一提示
  async function submit(action: 'approve' | 'reject') {
    if (!props.task) return
    if (action === 'reject' && !comment.value.trim()) {
      ElMessage.warning('驳回时请填写审批意见')
      return
    }
    submitting.value = action
    try {
      const ok = await submitApproval(props.task, action, comment.value.trim())
      if (ok) {
        emit('update:open', false)
        emit('handled')
      }
    } finally {
      submitting.value = null
    }
  }
</script>
<style lang="scss" scoped src="./approval-detail-drawer.scss"></style>
