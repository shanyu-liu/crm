<!-- 商机新增弹窗：包裹 OpportunityInfoEdit 表单，仅用于手动录入新商机 -->
<template>
  <ElDrawer v-model="visible" title="新增商机" size="1600px" class="crm-form-drawer">
    <div class="drawer-intro">
      <div class="drawer-intro__eyebrow">商机管理</div>
      <h2>录入商机基本信息</h2>
      <p>完善客户、业务和项目类型信息，提交后系统将按规则分配负责人。</p>
    </div>
    <OpportunityInfoEdit v-if="visible" ref="editRef" :edit-data="null" @success="handleSuccess" />
    <template #footer>
      <div class="drawer-footer">
        <span class="drawer-footer__hint">带 <b>*</b> 的字段为必填项</span>
        <div class="drawer-footer__actions">
          <ElButton @click="visible = false">取消</ElButton>
          <ElButton type="primary" :loading="editRef?.submitting" @click="handleConfirm"
            >提交</ElButton
          >
        </div>
      </div>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import OpportunityInfoEdit from './OpportunityInfoEdit.vue'

  defineOptions({ name: 'OpportunityForm' })

  const props = defineProps<{ open: boolean }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const editRef = ref<InstanceType<typeof OpportunityInfoEdit>>()

  watch(
    () => props.open,
    (val) => (visible.value = val)
  )
  watch(visible, (val) => emit('update:open', val))

  /** 点击确定：触发子表单提交，成功后关闭 */
  async function handleConfirm() {
    const ok = await editRef.value?.submit()
    if (ok) visible.value = false
  }

  function handleSuccess() {
    emit('success')
  }
</script>

<style lang="scss" scoped>
  .drawer-intro {
    padding: 4px 0 20px;
    border-bottom: 1px solid var(--el-border-color-lighter);

    &__eyebrow {
      color: var(--el-color-primary);
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    h2 {
      margin: 6px 0 4px;
      color: var(--el-text-color-primary);
      font-size: 20px;
      line-height: 1.4;
    }

    p {
      margin: 0;
      color: var(--el-text-color-secondary);
      font-size: 13px;
    }
  }

  .drawer-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;

    &__hint {
      color: var(--el-text-color-secondary);
      font-size: 12px;

      b {
        color: var(--el-color-danger);
      }
    }

    &__actions {
      display: flex;
      gap: 10px;
    }
  }
</style>
