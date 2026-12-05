<!-- 水印组件：登录后强制显示「姓名 账号 + 日期」，用于截图外泄时追溯到人，不提供关闭开关 -->
<template>
  <div v-if="isLogin" class="layout-watermark" :style="{ zIndex: zIndex }">
    <ElWatermark
      :content="watermarkContent"
      :font="{ fontSize: fontSize, color: fontColor }"
      :rotate="rotate"
      :gap="[gapX, gapY]"
      :offset="[offsetX, offsetY]"
    >
      <div style="height: 100vh"></div>
    </ElWatermark>
  </div>
</template>

<script setup lang="ts">
  import AppConfig from '@/config'
  import { useUserStore } from '@/store/modules/user'
  import { todayDate } from '@/utils/dataprocess/format'

  defineOptions({ name: 'ArtWatermark' })

  const userStore = useUserStore()
  const { isLogin, info } = storeToRefs(userStore)

  interface WatermarkProps {
    /** 水印内容 */
    content?: string
    /** 水印是否可见 */
    visible?: boolean
    /** 水印字体大小 */
    fontSize?: number
    /** 水印字体颜色 */
    fontColor?: string
    /** 水印旋转角度 */
    rotate?: number
    /** 水印间距X */
    gapX?: number
    /** 水印间距Y */
    gapY?: number
    /** 水印偏移X */
    offsetX?: number
    /** 水印偏移Y */
    offsetY?: number
    /** 水印层级 */
    zIndex?: number
  }

  const props = withDefaults(defineProps<WatermarkProps>(), {
    content: AppConfig.systemInfo.name,
    visible: false,
    fontSize: 16,
    fontColor: 'rgba(128, 128, 128, 0.2)',
    rotate: -22,
    gapX: 100,
    gapY: 100,
    offsetX: 50,
    offsetY: 50,
    zIndex: 3100
  })

  // 水印文案：两行，首行「姓名 账号」，次行当天日期；用户信息未就绪时回退为系统名称
  const watermarkContent = computed(() => {
    const { name, nickName, username } = info.value
    const who = [name || nickName, username].filter(Boolean).join(' ')
    return who ? [who, todayDate()] : props.content
  })
</script>

<style lang="scss" scoped>
  .layout-watermark {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    pointer-events: none;
  }
</style>
