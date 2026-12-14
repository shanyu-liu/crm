<!-- 招投标未中标线索规则配置页：设置项目结束前的天数窗口，未中标项目在窗口内自动生成跟进线索 -->
<template>
  <div class="bidding-loss-clue-rule">
    <ElCard shadow="never" class="config-card">
      <template #header>
        <div class="card-header">
          <!-- 页面标题与菜单名、操作日志名称统一为「招投标未中标线索规则」 -->
          <span class="card-title">招投标未中标线索规则</span>
          <!-- 单例配置的日志入口挂区块级，entityId 固定 1 -->
          <AuditLogButton
            v-if="can('audit-log')"
            entity-type="biddingLossClueRule"
            :entity-id="1"
          />
        </div>
      </template>
      <ElForm :model="config" label-width="140px" class="config-form">
        <ElFormItem label="启用自动生成">
          <div class="field-content">
            <div class="control-line">
              <ElSwitch v-model="config.enabled" />
            </div>
            <p class="rule-tip">关闭后系统不再为未中标项目自动生成跟进线索</p>
          </div>
        </ElFormItem>

        <ElFormItem label="按市场人员分配">
          <div class="field-content">
            <div class="control-line">
              <ElSwitch v-model="config.assignByMarketOwner" :disabled="!config.enabled" />
            </div>
            <p class="rule-tip"
              >开启后，未中标生成的线索分配给招投标记录上的市场负责人；本人已停用时转其已启用的上级，都找不到时按线索分配规则处理</p
            >
          </div>
        </ElFormItem>

        <ElFormItem label="项目结束前天数">
          <div class="field-content">
            <div class="control-line">
              <ElInputNumber
                v-model="config.endDays"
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
              项目结束时间前该天数内（含已结束），开标结果登记为未中标、流标或废标并审批通过时自动生成跟进线索；结束时间距今超过该天数则暂不生成
            </p>
          </div>
        </ElFormItem>

        <!-- 线索字段由「招投标未中标→跟进线索」转换配置带出，配置停用时本规则不生成线索 -->
        <ConversionConfigSwitch
          source-entity="bidding"
          trigger-scene="bidFail"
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
  import { reactive, ref, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getBiddingLossClueRule,
    saveBiddingLossClueRule,
    type BiddingLossClueRule
  } from '@/api/biddingLossClue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ConversionConfigSwitch from '@/components/business/ConversionConfigSwitch/index.vue'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'BiddingLossClueRule' })

  // 按钮权限：无保存权限时隐藏「保存配置」并禁用转换配置启停，表单仍可浏览，提交由接口守卫兜底
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:bidding-loss-clue-rule:${action}`)

  // 招投标未中标线索规则（单例全局配置）
  const config = reactive<BiddingLossClueRule>({
    enabled: true,
    endDays: 90,
    assignByMarketOwner: false,
    remark: ''
  })
  const configLoading = ref(false)

  /** 加载规则配置 */
  async function loadConfig() {
    try {
      configLoading.value = true
      const { data } = await getBiddingLossClueRule()
      if (data) {
        config.enabled = data.enabled ?? true
        config.endDays = data.endDays ?? 90
        config.assignByMarketOwner = data.assignByMarketOwner ?? false
        config.remark = data.remark ?? ''
      }
    } catch (error: any) {
      ElMessage.error(error.message || '获取规则配置失败')
    } finally {
      configLoading.value = false
    }
  }

  /** 保存前校验：启用时结束前天数必须为 1-365 的整数 */
  function validateConfig(): string | null {
    if (!config.enabled) return null
    const days = config.endDays
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      return '请填写 1-365 之间的结束前天数'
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
      await saveBiddingLossClueRule({ ...config })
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
  .bidding-loss-clue-rule {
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
