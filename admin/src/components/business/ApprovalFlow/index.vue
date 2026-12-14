<!-- 通用审批流展示组件：按 实体类型+记录ID 展示该业务记录的审批流（状态、发起信息、节点时间轴），供全系统各详情复用，为后续接入审批流系统预留 -->
<template>
  <div v-loading="loading" class="approval-flow">
    <template v-if="activeFlow">
      <!-- 第一层｜类别标签：一个审批类别一个标签，角标为该类别单据数；仅一个类别时隐藏 -->
      <ElRadioGroup
        v-if="categories.length > 1"
        v-model="activeCategory"
        class="flow-cats"
        size="small"
      >
        <ElRadioButton v-for="c in categories" :key="c.name" :value="c.name">
          <span class="cat-dot" :class="`is-${c.tagType}`"></span>
          {{ c.name }}
          <span class="cat-count">{{ c.count }}</span>
        </ElRadioButton>
      </ElRadioGroup>

      <div class="flow-body" :class="{ 'has-list': docs.length > 1 }">
        <!-- 第二层｜单据列表：同类别多份单据时才出现（如一个项目多份标书、多轮审核） -->
        <ul v-if="docs.length > 1" class="doc-list">
          <li
            v-for="d in docs"
            :key="d.id"
            class="doc-item"
            :class="{ 'is-active': d.id === activeFlow.id }"
            @click="activeId = d.id"
          >
            <div class="doc-title">
              <span class="doc-subject">{{ d.subject || d.flowName }}</span>
              <ApprovalStatusBadge :status="d.status" :label="flowStatusLabel(d.status)" />
            </div>
            <div class="doc-meta">{{ d.serialNo }}</div>
            <div class="doc-meta">{{ d.initiator }} · {{ d.initiateTime || '—' }}</div>
          </li>
        </ul>
        <div class="flow-main">
          <!-- 单据概要：流程名 + 单号 + 状态 + 发起信息；来源模块存在时标出（如由标书审核映射而来） -->
          <div class="flow-head">
            <span class="flow-name">{{ activeFlow.flowName }}</span>
            <ApprovalStatusBadge
              :status="activeFlow.status"
              :label="flowStatusLabel(activeFlow.status)"
            />
            <span class="flow-serial">{{ activeFlow.serialNo }}</span>
            <span class="flow-meta">
              发起人：{{ activeFlow.initiator }} · {{ activeFlow.initiateTime || '—' }}
            </span>
            <span v-if="activeFlow.sourceModule" class="flow-source">
              来源：{{ activeFlow.sourceModule }}
            </span>
          </div>
          <!-- 变更类申请：字段原值 → 新值 -->
          <ApprovalChanges v-if="activeFlow.changes?.length" :changes="activeFlow.changes" />
          <!-- 第三层｜节点时间轴：节点名 + 审批人 + 结果 + 意见 + 处理时间 -->
          <ElTimeline class="flow-timeline">
            <ElTimelineItem
              v-for="node in activeFlow.nodes"
              :key="node.id"
              :type="resultTimelineType[node.result]"
              :timestamp="node.time || '待处理'"
              placement="top"
            >
              <div class="node-head">
                <span class="node-name">{{ node.nodeName }}</span>
                <ApprovalStatusBadge :status="node.result" :label="nodeResultLabel(node.result)" />
                <span class="node-approver">{{ node.approver }}</span>
              </div>
              <p v-if="node.comment" class="node-comment">{{ node.comment }}</p>
              <!-- 就地审批：只挂在审批中的节点上，可处理性与权限由操作条自行判定 -->
              <ApprovalHandleBar
                v-if="node.result === '审批中' && !hideHandle"
                :flow="activeFlow"
                @handled="onHandled"
              />
            </ElTimelineItem>
          </ElTimeline>
        </div>
      </div>
    </template>
    <!-- 未发起审批：空态提示，接入审批流系统后此处将展示实际流程 -->
    <ElEmpty v-else-if="!loading" description="暂无审批流程" :image-size="60" />
  </div>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getApprovalFlows,
    type ApprovalFlowInstance,
    type ApprovalStatus,
    type ApprovalResult
  } from '@/api/approvalFlow'
  import ApprovalChanges from './ApprovalChanges.vue'
  import ApprovalHandleBar from './ApprovalHandleBar.vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import { flowStatusLabel, nodeResultLabel } from './statusLabel'

  defineOptions({ name: 'ApprovalFlow' })

  const props = defineProps<{
    /** 实体类型：customer / opportunity / contract / bidding / visit 等 */
    entityType: string
    /** 业务记录 ID，为空时不请求 */
    entityId: number | string | null
    /** 隐藏节点上的就地审批操作条（宿主自带统一审批操作时用，如工作台审批抽屉） */
    hideHandle?: boolean
    /** 已由父级取得的审批记录，用于只读期间快照。 */
    providedFlows?: ApprovalFlowInstance[]
    /** 加载后按业务需要筛选展示的审批流 */
    flowFilter?: (flows: ApprovalFlowInstance[]) => ApprovalFlowInstance[]
  }>()

  const emit = defineEmits<{
    /** 审批流条数变化：供父级详情在 Tab/区块标题展示 (N) 数字标记 */
    'count-change': [count: number]
    /** 就地审批完成：父级据此刷新业务数据（审批通过会改写记录或使其生效） */
    handled: []
  }>()

  const loading = ref(false)
  // 同一记录可挂多条审批流，按「类别 → 单据 → 节点」三层展示
  const flows = ref<ApprovalFlowInstance[]>([])
  const activeCategory = ref<string>('')
  const activeId = ref<number | undefined>(undefined)
  let selectedSource: { module: string; id: number | string } | null = null

  type TagType = 'primary' | 'success' | 'warning' | 'danger' | 'info'

  // 审批流状态对应标签颜色
  const statusTagMap: Record<ApprovalStatus, TagType> = {
    未发起: 'info',
    审批中: 'primary',
    审批通过: 'success',
    已退回: 'danger',
    // 已撤回：与已退回同为可重新发起的终态，但无人作出结论，故用中性色区分
    已撤回: 'info'
  }

  // 节点结果对应时间轴节点颜色
  const resultTimelineType: Record<ApprovalResult, TagType> = {
    待审批: 'info',
    审批中: 'primary',
    通过: 'success',
    退回: 'danger'
  }

  /**
   * 类别标签数据：按接口返回顺序去重（顺序由服务端 CATEGORY_ORDER 定，前端不再排）
   * 色点取该类别的代表状态——有审批中取审批中，否则取最后一条单据的状态，
   * 这样一眼能看出哪个类别还卡着人
   */
  const categories = computed(() => {
    const map = new Map<string, ApprovalFlowInstance[]>()
    flows.value.forEach((f) => {
      const arr = map.get(f.category)
      if (arr) arr.push(f)
      else map.set(f.category, [f])
    })
    return [...map.entries()].map(([name, items]) => {
      const repr = items.find((i) => i.status === '审批中') ?? items[items.length - 1]
      return { name, count: items.length, tagType: statusTagMap[repr.status] }
    })
  })

  // 当前类别下的单据列表（类别失效时兜底取全部，避免切换记录瞬间空白）
  const docs = computed(() => {
    const list = flows.value.filter((f) => f.category === activeCategory.value)
    return list.length ? list : flows.value
  })

  // 当前选中的单据（activeId 失效时兜底取本类别第一条）
  const activeFlow = computed<ApprovalFlowInstance | null>(
    () => docs.value.find((f) => f.id === activeId.value) ?? docs.value[0] ?? null
  )

  /** 在一组单据里挑默认选中项：优先审批中，否则第一条 */
  function pickDefaultDoc(list: ApprovalFlowInstance[]) {
    return (list.find((f) => f.status === '审批中') ?? list[0])?.id
  }

  // 切换类别时重挑单据：不能沿用上一类别的 activeId，否则 activeFlow 兜底到本类别第一条
  // 而列表高亮跟着 activeFlow 走，会出现「选中项与审批中项不一致」的错觉
  watch(activeCategory, () => {
    // activeId 已落在本类别（如处理审批后 onHandled 恢复选中）时不覆盖：
    // watch 回调异步执行，会晚于同步的 activeId 恢复，不判就会把刚处理的那张单顶掉
    if (docs.value.some((f) => f.id === activeId.value)) return
    activeId.value = pickDefaultDoc(docs.value)
  })

  /** 加载审批流列表（带乱序保护：仅接受最新一次请求的结果） */
  async function loadFlows(entityId: number | string) {
    loading.value = true
    // 切换记录时先归零上报，避免新请求返回前标题残留上一条记录的旧计数
    emit('count-change', 0)
    try {
      const data =
        props.providedFlows ??
        (await getApprovalFlows({ entityType: props.entityType, entityId })).data
      // 响应到达时记录已切换则丢弃过期数据
      if (entityId !== props.entityId) return
      const list = props.flowFilter ? props.flowFilter(data || []) : data || []
      flows.value = list
      emit('count-change', list.length)
      // 优先定位业务侧指定的单据；未指定时选首个在途审批，无在途则选第一条。
      const selected = selectedSource
      const target =
        list.find(
          (f) =>
            selected &&
            f.sourceModule === selected.module &&
            String(f.sourceId) === String(selected.id)
        ) ??
        list.find((f) => f.status === '审批中') ??
        list[0]
      activeCategory.value = target?.category ?? ''
      activeId.value = target?.id
    } catch (error: any) {
      ElMessage.error(error.message || '获取审批流程失败')
      flows.value = []
      activeCategory.value = ''
      activeId.value = undefined
      emit('count-change', 0)
    } finally {
      loading.value = false
    }
  }

  /** 审批处理完成：保持当前选中单据重载流程，并通知父级刷新业务数据 */
  async function onHandled() {
    const keepId = activeId.value
    const keepCategory = activeCategory.value
    if (props.entityId !== null && props.entityId !== '') await loadFlows(props.entityId)
    // loadFlows 会把选中项跳到下一张审批中的单，处理完更想看刚处理的那张结果
    if (flows.value.some((f) => f.id === keepId)) {
      activeCategory.value = keepCategory
      activeId.value = keepId
    }
    emit('handled')
  }

  /** 供父级在业务侧提交新审批后刷新流程列表 */
  function reload() {
    if (props.entityId !== null && props.entityId !== '') loadFlows(props.entityId)
  }

  /** 从业务子记录定位对应审批单；后续刷新仍保留该单，避免回到其他在途审批。 */
  async function selectSource(sourceModule: string, sourceId: number | string) {
    selectedSource = { module: sourceModule, id: sourceId }
    if (props.entityId !== null && props.entityId !== '') await loadFlows(props.entityId)
  }

  defineExpose({ reload, selectSource })

  // entityId 变化时重新加载；为空时清空展示
  watch(
    () => props.entityId,
    (id) => {
      selectedSource = null
      if (id === null || id === undefined || id === '') {
        flows.value = []
        activeCategory.value = ''
        activeId.value = undefined
        emit('count-change', 0)
        return
      }
      loadFlows(id)
    },
    { immediate: true }
  )
</script>

<style lang="scss" scoped>
  .approval-flow {
    min-height: 120px;

    // 第一层：类别标签栏
    .flow-cats {
      margin-bottom: 16px;

      // 标签内的状态色点
      .cat-dot {
        display: inline-block;
        width: 6px;
        height: 6px;
        margin-right: 6px;
        vertical-align: middle;
        border-radius: 50%;
        background: var(--el-color-info);

        &.is-primary {
          background: var(--el-color-primary);
        }
        &.is-success {
          background: var(--el-color-success);
        }
        &.is-warning {
          background: var(--el-color-warning);
        }
        &.is-danger {
          background: var(--el-color-danger);
        }
      }

      // 单据数角标：类别名后跟一个小圆数字
      .cat-count {
        display: inline-block;
        min-width: 16px;
        padding: 0 4px;
        margin-left: 6px;
        font-size: 11px;
        line-height: 16px;
        text-align: center;
        border-radius: 8px;
        background: var(--el-fill-color);
        color: var(--el-text-color-secondary);
      }
    }

    // 有单据列表时左右分栏：左列表定宽，右时间轴占剩余
    .flow-body.has-list {
      display: flex;
      gap: 20px;
      align-items: flex-start;

      .flow-main {
        flex: 1;
        min-width: 0;
      }
    }

    // 第二层：单据列表
    .doc-list {
      // 允许收缩（0 1）而非定宽（0 0）：区块型宿主容器比 Tab 窄，定宽会把时间轴挤到折行
      flex: 0 1 220px;
      padding: 0;
      margin: 0;
      list-style: none;
      border-right: 1px solid var(--el-border-color-lighter);

      .doc-item {
        padding: 10px 12px 10px 0;
        cursor: pointer;
        border-left: 2px solid transparent;
        padding-left: 10px;

        &:hover {
          background: var(--el-fill-color-lighter);
        }

        &.is-active {
          border-left-color: var(--el-color-primary);
          background: var(--el-color-primary-light-9);
        }

        .doc-title {
          display: flex;
          gap: 6px;
          align-items: center;
          margin-bottom: 4px;

          .doc-subject {
            flex: 1;
            min-width: 0;
            overflow: hidden;
            font-size: 13px;
            font-weight: 600;
            color: var(--el-text-color-primary);
            text-overflow: ellipsis;
            white-space: nowrap;
          }
        }

        .doc-meta {
          font-size: 12px;
          line-height: 1.6;
          color: var(--el-text-color-secondary);
        }
      }
    }

    .flow-head {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      padding-bottom: 12px;
      margin-bottom: 16px;
      border-bottom: 1px solid var(--el-border-color-lighter);

      .flow-name {
        font-size: 14px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .flow-serial {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }

      .flow-meta {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }

      // 来源标记：区分「本模块发起」与「由其他模块数据映射而来」
      .flow-source {
        padding: 1px 6px;
        font-size: 12px;
        border-radius: 3px;
        background: var(--el-fill-color);
        color: var(--el-text-color-secondary);
      }
    }

    .flow-timeline {
      padding-left: 2px;

      .node-head {
        display: flex;
        align-items: center;
        gap: 8px;

        .node-name {
          font-weight: 600;
          color: var(--el-text-color-primary);
        }

        .node-approver {
          font-size: 13px;
          color: var(--el-text-color-regular);
        }
      }

      .node-comment {
        margin: 6px 0 0;
        font-size: 13px;
        line-height: 1.6;
        color: var(--el-text-color-regular);
        word-break: break-all;
      }
    }
  }
</style>
