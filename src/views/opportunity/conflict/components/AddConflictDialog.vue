<!-- 添加认领冲突弹窗：选择多条疑似重复商机（≥2）+ 指定主商机 -->
<template>
  <ElDrawer v-model="visible" title="添加冲突商机" size="960px" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="96px" class="annot-oppo-conflict-field-add-form">
      <ElFormItem label="重复商机" prop="opportunityIds">
        <ElSelect fit-input-width
          v-model="form.opportunityIds"
          multiple
          filterable
          remote
          reserve-keyword
          collapse-tags
          collapse-tags-tooltip
          :remote-method="searchOpportunity"
          :loading="oppLoading"
          placeholder="搜索并选择疑似重复的商机（至少 2 条）"
          style="width: 100%"
          @change="handleOppChange"
        >
          <ElOption
            v-for="o in oppOptions"
            :key="o.id"
            :label="`${o.name}（${o.ownerName || '无负责人'}）`"
            :value="o.id"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="主商机" prop="primaryOpportunityId">
        <ElSelect fit-input-width
          v-model="form.primaryOpportunityId"
          filterable
          placeholder="从上方商机中指定保留的主商机"
          style="width: 100%"
        >
          <ElOption
            v-for="o in selectedOptions"
            :key="o.id"
            :label="o.name"
            :value="o.id"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem>
        <!-- 裁决合并规则提示 -->
        <span class="tip-text"
          >裁决时其余重复商机将合并至主商机（跟进记录归集、原商机标记为「重复商机」转入无效池），并为主商机指定唯一对接人。</span
        >
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { getOpportunityList, addAssignConflict } from '@/api/opportunity'

  defineOptions({ name: 'AddConflictDialog' })

  interface OppOption {
    id: number
    name: string
    ownerName: string
  }

  const props = defineProps<{ open: boolean }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitLoading = ref(false)
  const oppLoading = ref(false)
  const oppOptions = ref<OppOption[]>([])
  const formRef = ref<FormInstance>()

  const initialForm = () => ({
    opportunityIds: [] as number[],
    primaryOpportunityId: undefined as number | undefined
  })
  const form = reactive(initialForm())

  // 已选商机对应的选项（供主商机下拉展示，保证主商机来自所选集合）
  const selectedOptions = computed(() =>
    oppOptions.value.filter((o) => form.opportunityIds.includes(o.id))
  )

  const formRules: FormRules = {
    opportunityIds: [
      {
        validator: (_rule, value, callback) => {
          if (!Array.isArray(value) || value.length < 2) {
            callback(new Error('冲突商机至少需要 2 条'))
          } else {
            callback()
          }
        },
        trigger: 'change'
      }
    ],
    primaryOpportunityId: [{ required: true, message: '请指定主商机', trigger: 'change' }]
  }

  /** 远程搜索商机 */
  async function searchOpportunity(keyword: string) {
    oppLoading.value = true
    try {
      const { data } = await getOpportunityList({
        name: keyword || undefined,
        page: 1,
        pageSize: 30
      })
      const list = (data?.list || []).map((o) => ({
        id: o.id,
        name: o.name,
        ownerName: o.ownerName || ''
      }))
      // 合并已选项，避免远程刷新后主商机下拉丢失已选商机
      const merged = [...list]
      selectedOptions.value.forEach((sel) => {
        if (!merged.some((o) => o.id === sel.id)) merged.push(sel)
      })
      oppOptions.value = merged
    } catch {
      oppOptions.value = [...selectedOptions.value]
    } finally {
      oppLoading.value = false
    }
  }

  /** 商机多选变化：主商机若已不在所选集合内则清空 */
  function handleOppChange(ids: number[]) {
    if (form.primaryOpportunityId && !ids.includes(form.primaryOpportunityId)) {
      form.primaryOpportunityId = undefined
    }
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) searchOpportunity('')
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 提交添加冲突 */
  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await addAssignConflict({
        opportunityIds: form.opportunityIds,
        primaryOpportunityId: form.primaryOpportunityId as number
      })
      ElMessage.success('冲突商机已添加')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  /** 关闭时重置表单 */
  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>

<style lang="scss" scoped>
  .tip-text {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    line-height: 1.5;
  }
</style>
