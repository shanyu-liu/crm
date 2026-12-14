<!-- 开标提醒规则配置页：设置开标前提前天数，系统据此给投标负责人派开标待办 -->
<template>
  <div class="bidding-open-remind-rule">
    <ElCard shadow="never" class="config-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">开标提醒规则</span>
          <!-- 单例配置的日志入口挂区块级，entityId 固定 1 -->
          <AuditLogButton
            v-if="can('audit-log')"
            entity-type="biddingOpenRemindRule"
            :entity-id="1"
          />
        </div>
      </template>
      <ElForm :model="config" label-width="140px" class="config-form">
        <ElFormItem label="启用提醒">
          <div class="field-content">
            <div class="control-line">
              <ElSwitch v-model="config.enabled" />
            </div>
            <p class="rule-tip"
              >关闭后系统不再派发开标待办，已派发的待办保留，由投标负责人手动完成</p
            >
          </div>
        </ElFormItem>

        <ElFormItem label="开标前提前天数">
          <div class="field-content">
            <div class="control-line">
              <ElInputNumber
                v-model="config.advanceDays"
                :min="1"
                :max="365"
                :step="1"
                step-strictly
                :disabled="!config.enabled"
                controls-position="right"
              />
              <span class="unit-text">天</span>
            </div>
            <p class="rule-tip">
              按项目基本信息中的开标时间，开标前该天数内给投标负责人派开标待办；立项审批未通过、已作废、已有开标结果的项目不提醒；
              开标时间或投标负责人变更后，仍在提醒期内的按新值另派一条；已派发的待办不自动关闭，由投标负责人手动完成
            </p>
          </div>
        </ElFormItem>

        <ElFormItem label="规则说明">
          <div class="field-content">
            <ElInput
              v-model="config.remark"
              class="remark-input"
              type="textarea"
              :rows="2"
              maxlength="200"
              placeholder="补充说明该规则的适用场景"
            />
          </div>
        </ElFormItem>

        <ElFormItem v-if="can('edit')">
          <ElButton type="primary" :loading="configLoading" @click="handleSaveConfig"
            >保存配置</ElButton
          >
        </ElFormItem>
      </ElForm>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  // 开标提醒规则配置页：维护单例规则（启用开关 + 开标前提前天数），
  // 系统据此在开标前 N 天给投标负责人派开标待办
  import { reactive, ref, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getBiddingOpenRemindRule,
    saveBiddingOpenRemindRule,
    type BiddingOpenRemindRule
  } from '@/api/biddingOpenRemind'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'BiddingOpenRemindRule' })

  // 按钮权限：无保存权限时隐藏「保存配置」，表单仍可浏览，提交由接口守卫兜底
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:bidding-open-remind-rule:${action}`)

  // 开标提醒规则（单例全局配置）
  const config = reactive<BiddingOpenRemindRule>({
    enabled: true,
    advanceDays: 3,
    remark: ''
  })
  const configLoading = ref(false)

  /** 加载规则配置 */
  async function loadConfig() {
    try {
      configLoading.value = true
      const { data } = await getBiddingOpenRemindRule()
      if (data) {
        config.enabled = data.enabled ?? true
        config.advanceDays = data.advanceDays ?? 3
        config.remark = data.remark ?? ''
      }
    } catch (error: any) {
      ElMessage.error(error.message || '获取规则配置失败')
    } finally {
      configLoading.value = false
    }
  }

  /** 保存前校验：启用时提前天数必须为 1-365 的整数 */
  function validateConfig(): string | null {
    if (!config.enabled) return null
    const days = config.advanceDays
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      return '请填写 1-365 之间的提前天数'
    }
    return null
  }

  /** 保存规则配置 */
  async function handleSaveConfig() {
    const errMsg = validateConfig()
    if (errMsg) {
      ElMessage.warning(errMsg)
      return
    }
    try {
      configLoading.value = true
      await saveBiddingOpenRemindRule({ ...config })
      ElMessage.success('配置保存成功')
    } catch (error: any) {
      ElMessage.error(error.message || '保存失败')
    } finally {
      configLoading.value = false
    }
  }

  onMounted(loadConfig)
</script>

<style lang="scss" scoped>
  .bidding-open-remind-rule {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
    overflow: auto;

    .config-card {
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      flex-shrink: 0;

      :deep(.el-card__header) {
        padding: 20px 28px;
      }

      :deep(.el-card__body) {
        padding: 28px;
      }

      // 标题栏：标题居左、操作日志入口居右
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

    .remark-input {
      width: 100%;
      max-width: 560px;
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
