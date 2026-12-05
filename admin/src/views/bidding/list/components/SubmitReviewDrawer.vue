<!-- 提交标书审核：制作完成后由制作负责人发起，配置审核类型与串行审核节点 -->
<template>
  <ElDrawer
    v-model="visible"
    title="提交标书审核"
    size="1600px"
    :close-on-click-modal="false"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="110px">
      <ElRow :gutter="16">
        <ElCol :span="8">
          <ElFormItem label="标书名称">
            <span class="readonly-text">{{ making?.docName || '-' }}</span>
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="关联招投标项目">
            <span class="readonly-text">{{ making?.biddingName || '-' }}</span>
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="审核类型" prop="reviewType">
            <ElSelect fit-input-width filterable v-model="form.reviewType" style="width: 100%">
              <ElOption v-for="t in REVIEW_TYPES" :key="t" :label="t" :value="t" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="计划完成">
            <ElDatePicker
              v-model="form.planDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择计划完成时间"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="提交说明">
            <ElInput
              v-model="form.remark"
              type="textarea"
              :rows="2"
              maxlength="200"
              show-word-limit
              placeholder="可填写本轮送审的重点说明"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>

      <!-- 审核节点子表：按序号串行推进，首节点提交后即进入待审核 -->
      <div class="sub-header">
        <span>审核节点（{{ form.reviewFlow.length }}）</span>
        <ElButton link type="primary" :icon="Plus" @click="addNode">添加节点</ElButton>
      </div>
      <ElFormItem prop="reviewFlow" label-width="0">
        <ElTable :data="form.reviewFlow" border size="small" class="node-table">
          <ElTableColumn label="序号" width="70" align="center">
            <template #default="{ $index }">{{ $index + 1 }}</template>
          </ElTableColumn>
          <ElTableColumn label="审核节点" min-width="160" align="center">
            <template #default="{ row }">
              <ElInput v-model="row.node" placeholder="如：部门初审" />
            </template>
          </ElTableColumn>
          <ElTableColumn label="审核角色" min-width="140" align="center">
            <template #default="{ row }">
              <ElInput v-model="row.role" placeholder="如：部门经理" />
            </template>
          </ElTableColumn>
          <ElTableColumn label="审核人" min-width="160" align="center">
            <template #default="{ row }">
              <ElSelect
                fit-input-width
                filterable
                v-model="row.reviewerId"
                placeholder="请选择"
                style="width: 100%"
                @change="(id: number) => onReviewerChange(row as ReviewNodeRow, id)"
              >
                <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
              </ElSelect>
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="90" align="left">
            <template #default="{ $index }">
              <span class="op-actions">
                <ElButton link type="danger" @click="form.reviewFlow.splice($index, 1)"
                  >删除</ElButton
                >
              </span>
            </template>
          </ElTableColumn>
          <template #empty>
            <span>暂无节点，点击上方添加</span>
          </template>
        </ElTable>
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交审核</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import { submitMakingReview, type BidDocMaking } from '@/api/bidDocument'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'

  defineOptions({ name: 'SubmitReviewDrawer' })

  const props = defineProps<{ open: boolean; making: BidDocMaking | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const REVIEW_TYPES = ['内部审核', '专家评审', '合规审核']

  /** 审核节点行（ElTable 插槽的 row 是 DefaultRow，需断言回本表的行类型） */
  type ReviewNodeRow = { node: string; role: string; reviewer: string; reviewerId: number | null }

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const userOptions = ref<{ id: number; name: string }[]>([])

  const initialForm = () => ({
    reviewType: '内部审核',
    planDate: '' as string | null,
    remark: '',
    reviewFlow: [] as ReviewNodeRow[]
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    reviewType: [{ required: true, message: '请选择审核类型', trigger: 'change' }],
    reviewFlow: [
      {
        // 自定义校验：节点数与每行必填一起校验，避免提交后才被服务端拒掉
        validator: (_rule, _value, callback) => {
          if (!form.reviewFlow.length) return callback(new Error('请至少添加一个审核节点'))
          const bad = form.reviewFlow.findIndex((n) => !n.node.trim() || !n.reviewerId)
          if (bad >= 0) return callback(new Error(`第 ${bad + 1} 个节点的名称与审核人为必填`))
          callback()
        },
        trigger: 'change'
      }
    ]
  }

  function addNode() {
    form.reviewFlow.push({ node: '', role: '', reviewer: '', reviewerId: null })
  }

  /** 选审核人时同步姓名：reviewerId 与 reviewer 必须指同一主体，否则「待我审核」会错配 */
  function onReviewerChange(row: ReviewNodeRow, id: number) {
    row.reviewer = userOptions.value.find((u) => u.id === id)?.name || ''
  }

  async function loadUsers() {
    try {
      const list = await fetchAllPages((p) => getUserList(p))
      userOptions.value = list.map((u: { id: number; name: string }) => ({
        id: u.id,
        name: u.name
      }))
    } catch {
      userOptions.value = []
    }
  }

  async function handleSubmit() {
    if (!props.making) return
    const valid = await formRef.value?.validate().catch(() => false)
    if (!valid) return
    submitting.value = true
    try {
      await submitMakingReview({
        id: props.making.id,
        reviewType: form.reviewType,
        reviewFlow: form.reviewFlow.map((n) => ({ ...n })),
        planDate: form.planDate || null,
        remark: form.remark
      })
      ElMessage.success('已提交审核')
      emit('success')
      visible.value = false
    } finally {
      submitting.value = false
    }
  }

  function handleClosed() {
    formRef.value?.clearValidate()
    Object.assign(form, initialForm())
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) {
        loadUsers()
        // 计划完成默认沿用制作记录的计划完成时间
        form.planDate = props.making?.planDate || ''
        if (!form.reviewFlow.length) addNode()
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))
</script>

<style lang="scss" scoped>
  .sub-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin: 4px 0 12px;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
  /* 只读字段值：与相邻输入框文本视觉对齐 */
  .readonly-text {
    color: var(--el-text-color-regular);
  }
  .node-table {
    width: 100%;
  }
</style>
