// @ts-nocheck
/** 枚举映射数据(4条真实映射,演示映射 push 在 itemMappingCrud.ts) */
export const mappingsData = [
  {
    id: 301,
    mappingName: '客户大类→客户小类',
    parentDictCode: 'customer_category',
    childDictCode: 'customer_sub_category',
    status: 1,
    createTime: '2024-01-06 10:00:00',
    updateTime: '2024-01-06 10:00:00',
    mappingItems: [
      { parentItemId: 101, childItemIds: [121, 122, 125] },
      { parentItemId: 102, childItemIds: [123, 124] },
      { parentItemId: 105, childItemIds: [126] }
    ]
  },
  {
    id: 302,
    mappingName: '交付业务类别→业务类型',
    parentDictCode: 'delivery_business',
    childDictCode: 'business_type',
    status: 1,
    createTime: '2024-01-06 10:05:00',
    updateTime: '2024-01-06 10:05:00',
    mappingItems: [
      { parentItemId: 161, childItemIds: [181, 182] },
      { parentItemId: 162, childItemIds: [183] },
      { parentItemId: 163, childItemIds: [184, 185] }
    ]
  },
  {
    id: 303,
    mappingName: '客户大类→项目类型',
    parentDictCode: 'customer_category',
    childDictCode: 'project_type',
    status: 1,
    createTime: '2024-07-02 10:00:00',
    updateTime: '2024-07-02 10:00:00',
    mappingItems: [
      { parentItemId: 101, childItemIds: [141, 143] },
      { parentItemId: 105, childItemIds: [142, 144] }
    ]
  },
  {
    id: 304,
    mappingName: '商机来源→商机阶段（停用）',
    parentDictCode: 'opportunity_source',
    childDictCode: 'opportunity_stage',
    status: 0,
    createTime: '2024-07-02 10:05:00',
    updateTime: '2024-10-02 10:05:00',
    mappingItems: [
      { parentItemId: 261, childItemIds: [271, 272] },
      { parentItemId: 263, childItemIds: [271] }
    ]
  }
]
