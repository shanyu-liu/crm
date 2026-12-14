// 线索分配 / 商机分配查看范围：两页同构，差异项（标题、位置编码、日志实体、列设置键）集中在此
import type { RegionViewScopeKind } from '@/api/regionViewScope'

/** 一个查看范围配置页的差异项 */
export interface RegionViewScopeMeta {
  /** 页面名称，用于导入/导出文件名与日志抽屉标题 */
  title: string
  /** 位置目录子页面编码（字段编排 config_basic / config_list 挂在其下） */
  subPage: string
  /** 操作日志实体类型 */
  entity: string
  /** 列设置本地存储键 */
  columnKey: string
  /** 被控制查看范围的数据名称：线索 / 商机 */
  dataName: string
  /** 数据的地区字段名称，用于默认查看人说明 */
  regionName: string
  /** 按钮权限码的页面段，与菜单 path 一致：system:{permPath}:{动作} */
  permPath: string
}

export const REGION_VIEW_SCOPE_META: Record<RegionViewScopeKind, RegionViewScopeMeta> = {
  clue: {
    title: '线索分配查看范围',
    subPage: 'sys_clue_view_scope',
    entity: 'clueViewScope',
    columnKey: 'clue-view-scope',
    dataName: '线索',
    regionName: '所属区域',
    permPath: 'clue-view-scope'
  },
  opportunity: {
    title: '商机分配查看范围',
    subPage: 'sys_opportunity_view_scope',
    entity: 'opportunityViewScope',
    columnKey: 'opportunity-view-scope',
    dataName: '商机',
    regionName: '业务区域',
    permPath: 'opportunity-view-scope'
  }
}
