<!-- 合同到期线索规则配置页：设置合同到期前的提前天数，系统据此自动生成跟进线索 -->
<template>
  <div class="expiry-clue-rule">
    <ElCard shadow="never" class="config-card">
      <template #header>
        <div class="card-header">
          <!-- 页面标题与菜单名、操作日志名称统一为「合同到期线索规则」 -->
          <span class="card-title">合同到期线索规则</span>
          <!-- 单例配置的日志入口挂区块级，entityId 固定 1 -->
          <AuditLogButton v-if="can('audit-log')" entity-type="expiryClueRule" :entity-id="1" />
        </div>
      </template>
      <ElForm :model="config" label-width="140px" class="config-form">
        <ElFormItem label="启用自动生成">
          <div class="field-content">
            <div class="control-line">
              <ElSwitch v-model="config.enabled" />
            </div>
            <p class="rule-tip">关闭后系统不再自动生成合同到期跟进线索</p>
          </div>
        </ElFormItem>

        <ElFormItem label="按市场人员分配">
          <div class="field-content">
            <div class="control-line">
              <ElSwitch v-model="config.assignByMarketOwner" :disabled="!config.enabled" />
            </div>
            <p class="rule-tip"
              >开启后，合同到期生成的线索分配给合同上的市场人员；本人已停用时转其已启用的上级，都找不到时按线索分配规则处理</p
            >
          </div>
        </ElFormItem>

        <ElFormItem label="到期前提前天数">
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
              合同到期日前该天数内，系统自动为未生成过线索的合同生成跟进线索；顺延审批通过的合同以最近一次顺延到期日期为准，否则取合同结束日期（已到期合同一并纳入）
            </p>
          </div>
        </ElFormItem>

        <!-- 线索字段由「合同到期→跟进线索」转换配置带出，配置停用时本规则不生成线索 -->
        <ConversionConfigSwitch
          source-entity="contract"
          trigger-scene="expiry"
          target-entity="clue"
          :rule-enabled="config.enabled"
          :disabled="!can('edit')"
        />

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
  // 合同到期线索规则配置页：维护单例规则（启用开关 + 到期前提前天数），
  // 系统据此在合同有效到期日（顺延优先）前 N 天自动生成跟进线索
  import { reactive, ref, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getExpiryClueRule,
    saveExpiryClueRule,
    type ExpiryClueRule
  } from '@/api/contractExpiryClue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ConversionConfigSwitch from '@/components/business/ConversionConfigSwitch/index.vue'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'ExpiryClueRule' })

  // 按钮权限：无保存权限时隐藏「保存配置」并禁用转换配置启停，表单仍可浏览，提交由接口守卫兜底
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:expiry-clue-rule:${action}`)

  // 合同到期线索规则（单例全局配置）
  const config = reactive<ExpiryClueRule>({
    enabled: true,
    advanceDays: 90,
    assignByMarketOwner: false,
    remark: ''
  })
  const configLoading = ref(false)

  /** 加载规则配置 */
  async function loadConfig() {
    try {
      configLoading.value = true
      const { data } = await getExpiryClueRule()
      if (data) {
        config.enabled = data.enabled ?? true
        config.advanceDays = data.advanceDays ?? 90
        config.assignByMarketOwner = data.assignByMarketOwner ?? false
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
      await saveExpiryClueRule({ ...config })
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
  .expiry-clue-rule {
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
