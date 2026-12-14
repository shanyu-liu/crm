<!-- 资质证照详情抽屉（按 id 加载）：供工作台到期待办「查看详情」直接弹出，
     字段区与企业资信页证照详情同一编排位置 -->
<template>
  <AssetDetailDrawer
    :model-value="open"
    :title="license ? `证照详情 - ${license.licenseName}` : '证照详情'"
    :field-location="{
      menu: 'bidding',
      subPage: 'bidding_credit',
      subModule: 'credit_license_detail'
    }"
    :entity="entity"
    :attachments="attachments"
    :download-disabled-reason="license?.canDownload === false ? ACCESS_DENIED_TIP : ''"
    @update:model-value="(v: boolean) => emit('update:open', v)"
  />
</template>

<script setup lang="ts">
  // 资质证照详情抽屉：打开时按 licenseId 拉取详情，证照类型显示字典名称
  import { computed, ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import AssetDetailDrawer from '@/components/AssetDetailDrawer/index.vue'
  import { getLicenseDetail, type CreditLicense } from '@/api/enterpriseCredit'

  defineOptions({ name: 'CreditLicenseDetailDrawer' })

  const props = defineProps<{ open: boolean; licenseId: number }>()
  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  // 下载权限提示：与企业资信页证照详情同口径（预览不受限）
  const ACCESS_DENIED_TIP = '需本人借阅审批通过且在借阅期内方可下载（借阅审批在工作台处理）'

  const license = ref<CreditLicense | null>(null)

  // 详情只读展示：证照类型存编码，换成名称
  const entity = computed(() =>
    license.value
      ? ({
          ...license.value,
          licenseType: license.value.licenseTypeName || license.value.licenseType
        } as unknown as Record<string, unknown>)
      : null
  )
  const attachments = computed(() =>
    license.value ? [{ label: '证照扫描件', fileName: license.value.licenseFile }] : []
  )

  // 请求序号：换 id 时丢弃晚到的旧响应，避免旧证照覆盖新证照
  let requestSeq = 0

  // 打开时加载详情（先清空防止闪现上一张证照；证照已删除则提示并关闭）
  watch(
    () => [props.open, props.licenseId] as const,
    async ([open, id]) => {
      if (!open || !id) return
      const seq = ++requestSeq
      license.value = null
      try {
        const { data } = await getLicenseDetail(id)
        if (seq !== requestSeq) return
        license.value = data || null
      } catch (e: any) {
        if (seq !== requestSeq) return
        license.value = null
        ElMessage.error(e?.message || '证照不存在或已删除')
        emit('update:open', false)
      }
    },
    { immediate: true }
  )
</script>
