<!-- 竞对信息管理弹窗：查看竞对列表、自定义添加多条、逐条删除 -->
<template>
  <ElDialog v-model="visible" title="竞对信息管理" width="720px" @closed="handleClosed">
    <!-- 已录入竞对列表，支持逐条删除 -->
    <ElTable
      :data="competitors"
      border
      size="small"
      empty-text="暂无竞对信息"
      class="competitor-table"
    >
      <ElTableColumn type="index" label="序号" width="60" align="center" />
      <ElTableColumn prop="company" label="投标公司" min-width="160" show-overflow-tooltip />
      <ElTableColumn prop="quote" label="报价(万元)" width="110" align="right">
        <template #default="{ row }">{{ row.quote ?? '-' }}</template>
      </ElTableColumn>
      <ElTableColumn prop="score" label="得分" width="80" align="center">
        <template #default="{ row }">{{ row.score ?? '-' }}</template>
      </ElTableColumn>
      <ElTableColumn prop="rank" label="排名" width="70" align="center">
        <template #default="{ row }">{{ row.rank ?? '-' }}</template>
      </ElTableColumn>
      <ElTableColumn prop="isWin" label="是否中标" width="90" align="center">
        <template #default="{ row }">
          <ElTag :type="row.isWin ? 'success' : 'info'" size="small" disable-transitions>
            {{ row.isWin ? '中标' : '未中标' }}
          </ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="remark" label="备注" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.remark || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn label="操作" width="70" align="center" fixed="right">
        <template #default="{ row }">
          <ElButton link type="danger" @click="handleDelete(row as Competitor)">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>

    <!-- 新增竞对表单：一次录入一条，可连续添加多条 -->
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px" class="add-form" inline>
      <ElFormItem label="投标公司" prop="company">
        <ElInput
          v-model="form.company"
          placeholder="请输入投标公司"
          maxlength="100"
          style="width: 200px"
        />
      </ElFormItem>
      <ElFormItem label="报价">
        <ElInputNumber
          v-model="form.quote"
          :min="0"
          :precision="2"
          placeholder="万元"
          controls-position="right"
          style="width: 140px"
        />
      </ElFormItem>
      <ElFormItem label="得分">
        <ElInputNumber
          v-model="form.score"
          :min="0"
          :precision="2"
          controls-position="right"
          style="width: 120px"
        />
      </ElFormItem>
      <ElFormItem label="排名">
        <ElInputNumber
          v-model="form.rank"
          :min="1"
          controls-position="right"
          style="width: 110px"
        />
      </ElFormItem>
      <ElFormItem label="是否中标">
        <ElSwitch v-model="form.isWin" />
      </ElFormItem>
      <ElFormItem label="备注">
        <ElInput v-model="form.remark" placeholder="选填" maxlength="200" style="width: 200px" />
      </ElFormItem>
      <ElFormItem>
        <ElButton type="primary" :icon="Plus" :loading="addLoading" @click="handleAdd"
          >添加</ElButton
        >
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton type="primary" @click="visible = false">关闭</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    getCompetitorList,
    addCompetitor,
    deleteCompetitor,
    type Competitor
  } from '@/api/bidding'

  defineOptions({ name: 'CompetitorManageDialog' })

  const props = defineProps<{ open: boolean; biddingId: number | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const addLoading = ref(false)
  const competitors = ref<Competitor[]>([])
  const formRef = ref<FormInstance>()

  const initialForm = () => ({
    company: '',
    quote: undefined as number | undefined,
    score: undefined as number | undefined,
    rank: undefined as number | undefined,
    isWin: false,
    remark: ''
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    company: [{ required: true, message: '请输入投标公司', trigger: 'blur' }]
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.biddingId) loadCompetitors()
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 加载当前项目的竞对列表 */
  async function loadCompetitors() {
    if (!props.biddingId) return
    try {
      const { data } = await getCompetitorList(props.biddingId)
      competitors.value = data || []
    } catch {
      competitors.value = []
    }
  }

  /** 添加一条竞对信息，成功后清空表单便于连续录入 */
  async function handleAdd() {
    if (!props.biddingId) return
    try {
      await formRef.value?.validate()
      addLoading.value = true
      await addCompetitor({ biddingId: props.biddingId, ...form })
      ElMessage.success('竞对信息已添加')
      resetForm()
      await loadCompetitors()
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      addLoading.value = false
    }
  }

  /** 删除一条竞对信息，删除前二次确认 */
  async function handleDelete(row: Competitor) {
    try {
      await ElMessageBox.confirm(`确定删除竞对「${row.company}」吗？`, '提示', { type: 'warning' })
      await deleteCompetitor(row.id)
      ElMessage.success('删除成功')
      await loadCompetitors()
      emit('success')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close' && error?.message) ElMessage.error(error.message)
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }

  function handleClosed() {
    resetForm()
    competitors.value = []
  }
</script>

<style lang="scss" scoped>
  .competitor-table {
    margin-bottom: 16px;
  }

  .add-form {
    padding-top: 12px;
    border-top: 1px solid var(--el-border-color-lighter);
  }
</style>
