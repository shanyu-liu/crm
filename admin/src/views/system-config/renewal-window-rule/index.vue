<!-- 续标认定规则配置页：设置续标认定窗口，招投标立项时据此对超窗的续标给出软提示 -->
<template>
  <div class="renewal-window-rule">
    <ElCard shadow="never" class="config-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">续标认定规则</span>
          <!-- 单例配置的日志入口挂区块级，entityId 固定 1 -->
          <AuditLogButton v-if="can('audit-log')" entity-type="renewalWindowRule" :entity-id="1" />
        </div>
      </template>
      <ElForm :model="config" label-width="140px" class="config-form">
        <ElFormItem label="续标认定窗口">
          <div class="field-content">
            <div class="control-line">
              <ElInputNumber
                v-model="config.windowMonths"
                :min="1"
                :max="60"
                :step="1"
                step-strictly
                controls-position="right"
              />
              <span class="unit-text">个月</span>
            </div>
            <p class="rule-tip">
              招投标立项按「续标」并关联原合同时，若原合同到期日距今超过该窗口，提示经办人确认是否确为同一标的的延续。仅提示不阻断提交——客户停招一两年后重启招标属正常情形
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

    <!-- 认定口径说明：字段层面只有「新标/续标」两值，边界情形靠口径统一而非再拆字段 -->
    <ElCard shadow="never" class="config-card">
      <template #header>
        <span class="card-title">续标认定口径</span>
      </template>
      <ul class="rule-list">
        <li>
          只有需要重新走招标程序的才立招投标项目；客户直接续签（不重新招标）走合同侧的续签/顺延，不在招投标模块立项
        </li>
        <li>
          续标必须关联到期后重新招标的那份在手合同作为凭据，无可关联的系统内合同时一律按新标立项
        </li>
        <li>此前投过但未中标、如今重新投同一个标的算新标——手上没有在手业绩，本质是二次获客</li>
        <li>标的范围有增减时按「主要标的延续」从宽认定，差异写在项目说明里，不在字段层面细分</li>
      </ul>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  // 续标认定规则配置页：维护单例规则（续标认定窗口），
  // 招投标立项表单据此对超窗的续标给出软提示
  import { reactive, ref, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getRenewalWindowRule,
    saveRenewalWindowRule,
    type RenewalWindowRule
  } from '@/api/biddingRenewalRule'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'RenewalWindowRule' })

  // 按钮权限：无保存权限时隐藏「保存配置」，表单仍可浏览，提交由接口守卫兜底
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:renewal-window-rule:${action}`)

  // 续标认定规则（单例全局配置）
  const config = reactive<RenewalWindowRule>({
    windowMonths: 12,
    remark: ''
  })
  const configLoading = ref(false)

  /** 加载规则配置 */
  async function loadConfig() {
    try {
      configLoading.value = true
      const { data } = await getRenewalWindowRule()
      if (data) {
        config.windowMonths = data.windowMonths ?? 12
        config.remark = data.remark ?? ''
      }
    } catch (error: any) {
      ElMessage.error(error.message || '获取规则配置失败')
    } finally {
      configLoading.value = false
    }
  }

  /** 保存前校验：窗口必须为 1-60 的整数（月） */
  function validateConfig(): string | null {
    const months = config.windowMonths
    if (!Number.isInteger(months) || months < 1 || months > 60) {
      return '请填写 1-60 之间的续标认定窗口（月）'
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
      await saveRenewalWindowRule({ ...config })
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
  .renewal-window-rule {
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
      line-height: 1.6;
      color: var(--el-text-color-secondary);
      font-size: 13px;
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

    // 认定口径条目：正文字号，条目间留呼吸
    .rule-list {
      margin: 0;
      padding-left: 20px;
      font-size: 13px;
      line-height: 1.8;
      color: var(--el-text-color-regular);

      li + li {
        margin-top: 6px;
      }
    }
  }
</style>
