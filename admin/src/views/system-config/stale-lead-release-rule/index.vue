<template>
  <div class="stale-lead-release-rule">
    <ElCard shadow="never" class="config-card">
      <template #header>
        <div class="card-header">
          <!-- 页面标题与菜单名、操作日志名称统一为「超时释放规则」 -->
          <span class="card-title">超时释放规则</span>
          <AuditLogButton
            v-if="can('audit-log')"
            entity-type="staleLeadReleaseRule"
            :entity-id="1"
          />
        </div>
      </template>

      <ElForm :model="config" label-width="150px" class="config-form">
        <ElDivider content-position="left">线索</ElDivider>
        <ElFormItem label="启用超时释放">
          <div class="field-content">
            <div class="control-line">
              <ElSwitch v-model="config.clueEnabled" />
            </div>
            <p class="rule-tip">启用后，符合公海条件的线索超时未跟进时自动释放至线索公海。</p>
          </div>
        </ElFormItem>
        <ElFormItem label="未跟进天数">
          <div class="field-content">
            <div class="control-line">
              <ElInputNumber
                v-model="config.clueDays"
                :min="1"
                :max="365"
                :step="1"
                step-strictly
                :disabled="!config.clueEnabled"
                controls-position="right"
              />
              <span class="unit-text">天</span>
            </div>
            <p class="rule-tip"
              >从最后一条跟进记录的创建时间起算；没有跟进记录时从线索创建时间起算。</p
            >
          </div>
        </ElFormItem>

        <ElDivider content-position="left">商机</ElDivider>
        <ElFormItem label="启用超时释放">
          <div class="field-content">
            <div class="control-line">
              <ElSwitch v-model="config.opportunityEnabled" />
            </div>
            <p class="rule-tip"
              >启用后，符合公海条件的商机超时未跟进时自动释放至商机公海。</p
            >
          </div>
        </ElFormItem>
        <ElFormItem label="未跟进天数">
          <div class="field-content">
            <div class="control-line">
              <ElInputNumber
                v-model="config.opportunityDays"
                :min="1"
                :max="365"
                :step="1"
                step-strictly
                :disabled="!config.opportunityEnabled"
                controls-position="right"
              />
              <span class="unit-text">天</span>
            </div>
            <p class="rule-tip"
              >从最后一条跟进记录的创建时间起算；没有跟进记录时从商机创建时间起算。</p
            >
          </div>
        </ElFormItem>

        <ElFormItem v-if="can('edit')">
          <ElButton type="primary" :loading="loading" @click="saveConfig">保存配置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  import { onMounted, reactive, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import {
    getStaleLeadReleaseRule,
    saveStaleLeadReleaseRule,
    type StaleLeadReleaseRule
  } from '@/api/staleLeadRelease'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'StaleLeadReleaseRule' })

  // 按钮权限：无保存权限时隐藏「保存配置」，表单仍可浏览，提交由接口守卫兜底
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:stale-lead-release-rule:${action}`)

  const config = reactive<StaleLeadReleaseRule>({
    clueEnabled: false,
    clueDays: 90,
    opportunityEnabled: false,
    opportunityDays: 90
  })
  const loading = ref(false)

  async function loadConfig() {
    loading.value = true
    try {
      const { data } = await getStaleLeadReleaseRule()
      if (data) Object.assign(config, data)
    } catch (error: any) {
      ElMessage.error(error.message || '获取规则配置失败')
    } finally {
      loading.value = false
    }
  }

  function validateConfig(): string | null {
    if (
      config.clueEnabled &&
      (!Number.isInteger(config.clueDays) || config.clueDays < 1 || config.clueDays > 365)
    ) {
      return '线索未跟进天数需为 1-365 之间的整数'
    }
    if (
      config.opportunityEnabled &&
      (!Number.isInteger(config.opportunityDays) ||
        config.opportunityDays < 1 ||
        config.opportunityDays > 365)
    ) {
      return '商机未跟进天数需为 1-365 之间的整数'
    }
    return null
  }

  async function saveConfig() {
    const errorMessage = validateConfig()
    if (errorMessage) {
      ElMessage.warning(errorMessage)
      return
    }
    loading.value = true
    try {
      await saveStaleLeadReleaseRule({ ...config })
      ElMessage.success('配置保存成功')
    } catch (error: any) {
      ElMessage.error(error.message || '保存失败')
    } finally {
      loading.value = false
    }
  }

  onMounted(loadConfig)
</script>

<style lang="scss" scoped>
  .stale-lead-release-rule {
    height: 100%;
    overflow: auto;

    .config-card {
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;

      :deep(.el-card__header) {
        padding: 20px 28px;
      }

      :deep(.el-card__body) {
        padding: 28px;
      }
    }

    .card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .card-title {
      font-size: 15px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }

    .config-form {
      max-width: 920px;
      padding-bottom: 8px;

      :deep(.el-form-item) {
        align-items: flex-start;
        margin-bottom: 24px;
      }

      :deep(.el-form-item__label) {
        line-height: 32px;
        padding-right: 20px;
        color: var(--el-text-color-regular);
      }

      :deep(.el-form-item__content) {
        display: block;
        min-width: 0;
        line-height: 1.5;
      }
    }

    .field-content {
      width: 100%;
      min-width: 0;
    }

    .control-line {
      display: flex;
      min-height: 32px;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .unit-text {
      color: var(--el-text-color-regular);
    }

    .rule-tip {
      max-width: 760px;
      margin: 6px 0 0;
      color: var(--el-text-color-secondary);
      font-size: 13px;
      line-height: 1.6;
    }

    @media (max-width: 768px) {
      .config-card {
        :deep(.el-card__header),
        :deep(.el-card__body) {
          padding: 16px;
        }
      }

      .config-form {
        :deep(.el-form-item) {
          display: block;
          margin-bottom: 20px;
        }

        :deep(.el-form-item__label) {
          display: block;
          width: auto !important;
          margin-bottom: 8px;
          padding: 0;
          line-height: 1.5;
          text-align: left;
        }
      }
    }
  }
</style>
