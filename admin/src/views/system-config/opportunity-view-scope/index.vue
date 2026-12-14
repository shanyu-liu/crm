<template>
  <RegionViewScopePage kind="opportunity" entity-type="opportunityViewScope" />
</template>

<script setup lang="ts">
  // 商机分配查看范围：按业务区域配置商机分配页的查看人，另设默认查看人兜底；页面实现见共用组件
  import RegionViewScopePage from '../region-view-scope/RegionViewScopePage.vue'

  defineOptions({ name: 'OpportunityViewScope' })
</script>
