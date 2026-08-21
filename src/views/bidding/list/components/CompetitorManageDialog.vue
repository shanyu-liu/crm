<!-- 竞对信息管理弹窗：查看竞对列表、自定义添加多条、逐条删除 -->
<template>
  <ElDrawer v-model="visible" title="竞对信息管理" size="960px" @closed="handleClosed">
    <!-- 工具栏：右侧新增竞对，点击弹出录入弹窗 -->
    <div class="tab-toolbar">
      <span class="toolbar-tip">共 {{ competitors.length }} 条竞对信息</span>
      <ElButton type="primary" :icon="Plus" @click="handleAdd">新增竞对</ElButton>
    </div>

    <!-- 竞对列表：列走配置驱动（招投标详情/竞对信息列），是否中标派生标签走插槽，删除走 #actions -->
    <DynamicTable
      menu="bidding"
      sub-page="bidding_detail"
      sub-module="competitor_column"
      :data="competitors as unknown as Record<string, unknown>[]"
      :data-loading="loading"
      empty-text="暂无竞对信息"
      :action-width="80"
    >
      <template #col:isWin="{ row }">
        <ElTag :type="row.isWin ? 'success' : 'info'" size="small" disable-transitions>
          {{ row.isWin ? '中标' : '未中标' }}
        </ElTag>
      </template>
      <template #actions="{ row }">
        <ElButton link type="danger" @click="handleDelete(row as Competitor)">删除</ElButton>
      </template>
    </DynamicTable>

    <template #footer>
      <ElButton type="primary" @click="visible = false">关闭</ElButton>
    </template>

    <!-- 新增竞对录入弹窗：竖排表单，与系统其它详情编辑页一致 -->
    <ElDialog
      v-model="addVisible"
      title="新增竞对"
      width="560px"
      append-to-body
      @closed="resetForm"
    >
      <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px">
        <ElFormItem label="投标公司" prop="company">
          <ElInput v-model="form.company" placeholder="请输入投标公司" maxlength="100" />
        </ElFormItem>
        <ElFormItem label="报价">
          <ElInputNumber v-model="form.quote" :min="0" :precision="2" placeholder="万元" class="full-width" />
        </ElFormItem>
        <ElFormItem label="得分">
          <ElInputNumber v-model="form.score" :min="0" :precision="2" class="full-width" />
        </ElFormItem>
        <ElFormItem label="排名">
          <ElInputNumber v-model="form.rank" :min="1" class="full-width" />
        </ElFormItem>
        <ElFormItem label="是否中标">
          <ElSelect fit-input-width filterable v-model="form.isWin" placeholder="请选择" class="full-width">
            <ElOption label="中标" :value="true" />
            <ElOption label="未中标" :value="false" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="备注">
          <ElInput
            v-model="form.remark"
            type="textarea"
            :rows="2"
            placeholder="选填"
            maxlength="200"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="addVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="addLoading" @click="handleSubmit">确定</ElButton>
      </template>
    </ElDialog>
  </ElDrawer>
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
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'CompetitorManageDialog' })

  const props = defineProps<{ open: boolean; biddingId: number | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const loading = ref(false)
  const addLoading = ref(false)
  const addVisible = ref(false)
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
    loading.value = true
    try {
      const { data } = await getCompetitorList(props.biddingId)
      competitors.value = data || []
    } catch {
      competitors.value = []
    } finally {
      loading.value = false
    }
  }

  /** 打开新增竞对录入弹窗 */
  function handleAdd() {
    resetForm()
    addVisible.value = true
  }

  /** 提交新增竞对信息 */
  async function handleSubmit() {
    if (!props.biddingId) return
    try {
      await formRef.value?.validate()
      addLoading.value = true
      await addCompetitor({ biddingId: props.biddingId, ...form })
      ElMessage.success('竞对信息已添加')
      addVisible.value = false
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
  .tab-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;

    .toolbar-tip {
      font-size: 13px;
      color: var(--el-text-color-secondary);
    }
  }

  // 弹窗内数字输入框撑满，与其它文本框对齐
  .full-width {
    width: 100%;
  }
</style>
