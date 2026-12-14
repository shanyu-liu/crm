<template>
  <RegionViewScopePage kind="clue" entity-type="clueViewScope" />
</template>

<script setup lang="ts">
  // 线索分配查看范围：按所属区域配置线索分配页的查看人，另设默认查看人兜底；页面实现见共用组件
  import RegionViewScopePage from '../region-view-scope/RegionViewScopePage.vue'

  defineOptions({ name: 'ClueViewScope' })
</script>
