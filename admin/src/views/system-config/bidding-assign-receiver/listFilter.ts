// 招投标立项分配接收人列表：筛选条件的初始值、快照与查询参数组装（从页面拆出，使页面组件保持在 500 行以内）

/** 列表筛选条件 */
export interface ReceiverFilter {
  // 级联点 × 清空后 element-plus 回填 undefined，不是空数组
  region: string[] | undefined
  receiverId: number | undefined
  /** 创建人人员档案编号（D82） */
  creatorId: number | null
  dateRange: [string, string] | undefined
}

/** 列表查询参数（不含分页） */
export interface ReceiverQuery {
  province?: string
  city?: string
  receiverId?: number
  /** 创建人人员档案编号（精确匹配，D82） */
  creatorId?: number
  startTime?: string
  endTime?: string
}

/**
 * 空的筛选条件
 * @returns 新的筛选条件对象
 */
export function emptyReceiverFilter(): ReceiverFilter {
  return { region: [], receiverId: undefined, creatorId: null, dateRange: undefined }
}

/**
 * 给筛选条件拍快照：点「查询」时生效，之后改筛选框不影响翻页和导出
 * @param filter 筛选框当前的值
 * @returns 与筛选框不共享数组的副本
 */
export function snapshotReceiverFilter(filter: ReceiverFilter): ReceiverFilter {
  return {
    ...filter,
    region: [...(filter.region ?? [])],
    dateRange: filter.dateRange ? [filter.dateRange[0], filter.dateRange[1]] : undefined
  }
}

/**
 * 由已生效的筛选条件组装查询参数，列表与导出共用
 * @param applied 已生效的筛选条件
 * @returns 查询参数
 */
export function toReceiverQuery(applied: ReceiverFilter): ReceiverQuery {
  return {
    province: applied.region?.[0],
    city: applied.region?.[1],
    receiverId: applied.receiverId,
    creatorId: applied.creatorId ?? undefined,
    startTime: applied.dateRange?.[0],
    endTime: applied.dateRange?.[1]
  }
}
