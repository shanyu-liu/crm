<!-- 投标结果登记/编辑弹窗：登记或修改中标/未中标结果、金额、排名、得分、说明 -->
<template>
  <ElDialog
    v-model="visible"
    :title="isEditing ? '编辑开标结果' : '登记开标结果'"
    width="760px"
    top="6vh"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="120px">
      <ElRow :gutter="16">
        <ElCol :span="12">
          <ElFormItem label="开标结果" prop="result">
            <ElSelect v-model="form.result" placeholder="请选择开标结果" style="width: 100%">
              <ElOption label="中标" :value="1" />
              <ElOption label="未中标" :value="2" />
              <ElOption label="流标" :value="3" />
              <ElOption label="废标" :value="4" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="开标时间">
            <ElDatePicker
              v-model="form.openTime"
              type="datetime"
              value-format="YYYY-MM-DD HH:mm:ss"
              placeholder="请选择开标时间"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="开标地点">
            <ElInput v-model="form.openPlace" maxlength="100" placeholder="请输入开标地点" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="项目开始时间">
            <ElDatePicker
              v-model="form.projectStartTime"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择项目开始时间"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="项目结束时间">
            <ElDatePicker
              v-model="form.projectEndTime"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择项目结束时间"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="我司投标报价">
            <ElInputNumber
              v-model="form.ourQuote"
              :min="0"
              :precision="2"
              placeholder="万元"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="参与单位">
            <ElInput
              v-model="form.participants"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="各投标参与单位，换行或顿号分隔"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="我司排名">
            <ElInputNumber
              v-model="form.winRank"
              :min="1"
              placeholder="我方排名"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="我司得分">
            <ElInputNumber
              v-model="form.score"
              :min="0"
              :precision="2"
              placeholder="评分总分"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem v-if="form.result === 1" label="中标金额" prop="winAmount">
            <ElInputNumber
              v-model="form.winAmount"
              :min="0"
              :precision="2"
              placeholder="万元"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="中标单位">
            <ElInput v-model="form.winnerUnit" maxlength="100" placeholder="中标单位名称" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="结果公示时间">
            <ElDatePicker
              v-model="form.publishTime"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择公示时间"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="中标候选人名单">
            <ElInput
              v-model="form.candidateList"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="中标候选人排序名单"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="公示链接/附件">
            <ElInput v-model="form.publishLink" maxlength="200" placeholder="公示链接或附件名" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="结果录入人">
            <ElInput v-model="form.recorder" maxlength="50" placeholder="结果录入人" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem
            v-if="form.result === 2 || form.result === 3 || form.result === 4"
            label="废标/流标原因"
          >
            <ElInput
              v-model="form.remark"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="请输入未中标、流标或废标原因"
            />
          </ElFormItem>
          <ElFormItem v-else label="结果说明">
            <ElInput
              v-model="form.remark"
              type="textarea"
              :rows="2"
              maxlength="1000"
              placeholder="请输入结果说明"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { registerResult, type Bidding } from '@/api/bidding'

  defineOptions({ name: 'BiddingResultForm' })

  const props = defineProps<{
    open: boolean
    biddingId: number | null
    editData?: Bidding | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  // 由项目状态反推结果码：已中标→1、未中标→2、已流标→3、已废标→4，其余未出结果→undefined
  function statusToResultCode(status?: string): number | undefined {
    if (status === '已中标') return 1
    if (status === '未中标') return 2
    if (status === '已流标') return 3
    if (status === '已废标') return 4
    return undefined
  }

  // editData 已进入结果态时进入编辑模式，回填原有数据
  const isEditing = computed(() => statusToResultCode(props.editData?.status) !== undefined)
  const visible = ref(false)
  const submitLoading = ref(false)
  const formRef = ref<FormInstance>()
  const initialForm = () => ({
    result: undefined as number | undefined,
    winAmount: undefined as number | undefined,
    winRank: undefined as number | undefined,
    score: undefined as number | undefined,
    remark: '',
    openTime: '',
    projectStartTime: '',
    projectEndTime: '',
    openPlace: '',
    participants: '',
    ourQuote: undefined as number | undefined,
    candidateList: '',
    winnerUnit: '',
    publishTime: '',
    publishLink: '',
    recorder: ''
  })
  const form = reactive(initialForm())

  const formRules: FormRules = {
    result: [{ required: true, message: '请选择开标结果', trigger: 'change' }],
    winAmount: [{ required: true, message: '中标时必须填写中标金额', trigger: 'blur' }]
  }

  // 切换为非中标结果时清空中标金额，避免提交脏数据
  watch(
    () => form.result,
    (val) => {
      if (val !== 1) form.winAmount = undefined
    }
  )

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      // 编辑模式打开时回填已登记的结果数据
      const ed = props.editData
      const resultCode = statusToResultCode(ed?.status)
      if (val && ed && resultCode !== undefined) {
        const or = ed.openResult
        Object.assign(form, {
          result: resultCode,
          winAmount: ed.winAmount ?? undefined,
          winRank: ed.winRank ?? undefined,
          score: ed.score ?? undefined,
          remark: ed.resultRemark || '',
          openTime: or?.openTime || ed.openTime || '',
          projectStartTime: or?.projectStartTime || '',
          projectEndTime: or?.projectEndTime || '',
          openPlace: or?.openPlace || '',
          participants: or?.participants || '',
          ourQuote: or?.ourQuote ?? undefined,
          candidateList: or?.candidateList || '',
          winnerUnit: or?.winnerUnit || '',
          publishTime: or?.publishTime || '',
          publishLink: or?.publishLink || '',
          recorder: or?.recorder || ''
        })
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    if (!props.biddingId) return
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await registerResult(props.biddingId, {
        result: form.result!,
        winAmount: form.winAmount,
        winRank: form.winRank,
        score: form.score,
        resultRemark: form.remark,
        openTime: form.openTime || undefined,
        projectStartTime: form.projectStartTime || undefined,
        projectEndTime: form.projectEndTime || undefined,
        openPlace: form.openPlace || undefined,
        participants: form.participants || undefined,
        ourQuote: form.ourQuote,
        candidateList: form.candidateList || undefined,
        winnerUnit: form.winnerUnit || undefined,
        publishTime: form.publishTime || undefined,
        publishLink: form.publishLink || undefined,
        recorder: form.recorder || undefined,
        remark: form.remark || undefined
      })
      ElMessage.success(isEditing.value ? '开标结果已更新' : '开标结果已登记')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
