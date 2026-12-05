// @ts-nocheck
/**
 * 线索管理扩充种子数据（纯字面量，零 import，避免与 clue.ts 的循环依赖与 TDZ）
 * 由 clue.ts 在补齐默认值之前并入 mockClues，各状态口径与 clue.ts 头部种子一致：
 * - 主列表：已分配（assignStatus=2）且非待审核/审核无效的爬虫线索
 * - 待分配页：手工录入未命中地域规则（地区避开江苏/广州/北京）
 * - 公海池：爬虫审核有效且无负责人
 * - 爬虫审核页：sourceType=1 全量（待审核/有效/无效）
 * 爬虫线索的审核态与负责人只登记在 EXTRA_CLUE_CRAWLER_STATE，种子行不重复写，保持单一来源。
 * 配套跟进记录见 clueFollow.seed.ts。
 */

// 爬虫线索审核态覆盖表（合并进 clue.ts 的 SEED_CLUE_CRAWLER_STATE）
export const EXTRA_CLUE_CRAWLER_STATE = {}

// 关联客户档案的线索 → 客户 ID（customerName 须与档案名一致，客户单位名由此带出）
export const EXTRA_CLUE_CUSTOMER_IDS = {
  17: 3,
  19: 9,
  21: 10,
  23: 13,
  25: 14,
  28: 16,
  30: 19,
  56: 3
}

// 与客户档案扩充种子 100-119 一一对应的线索 500-519。
export const EXPANSION_CLUE_CUSTOMER_IDS = Object.fromEntries(
  Array.from({ length: 20 }, (_, index) => [500 + index, 100 + index])
)

/**
 * 手工录入线索；负责人姓名、创建人姓名由 clue.ts 按 id 反查，避免 id 与姓名各写一份错配
 * @param ownerId 负责人 ID，null 表示待分配
 * @param extra 其余字段（creatorId 默认 1、validStatus/invalidReason/updateTime 等）
 */
function manual(id, customerName, regionPath, detail, ownerId, createTime, extra = {}) {
  return {
    id,
    customerName,
    regionPath,
    detail,
    source: '手工录入',
    sourceType: 2,
    ownerId,
    ownerName: '',
    assignStatus: ownerId ? 2 : 1,
    creatorId: 1,
    creatorName: '',
    createTime,
    updateTime: createTime,
    ...extra
  }
}

/**
 * 爬虫抓取线索；审核态与负责人登记进 EXTRA_CLUE_CRAWLER_STATE
 * @param state { auditStatus, ownerId?, invalidReason? }，有负责人即已分配
 */
function crawler(
  id,
  customerName,
  regionPath,
  detail,
  source,
  createTime,
  state,
  attachments = []
) {
  const ownerId = state.ownerId ?? null
  EXTRA_CLUE_CRAWLER_STATE[id] = {
    auditStatus: state.auditStatus,
    ownerId,
    ownerName: '',
    assignStatus: ownerId ? 2 : 1,
    ...(state.invalidReason ? { invalidReason: state.invalidReason } : {})
  }
  return {
    id,
    customerName,
    regionPath,
    detail,
    source,
    sourceType: 1,
    ownerId: null,
    ownerName: '',
    assignStatus: 1,
    creatorId: null,
    creatorName: '系统爬虫',
    attachments,
    createTime,
    updateTime: state.updateTime || createTime
  }
}

const CBPS = '中国招标投标公共服务平台'
const CCGP = '中国政府采购网'

// 扩充线索 id 17-56，按创建时间升序排列（列表按 id 倒序即时间倒序）
export const EXTRA_CLUES = [
  // —— 手工录入·已分配有效线索（主列表主体） ——
  manual(
    17,
    '国家电网江苏电力公司',
    ['江苏省', '南京市'],
    '客户计划建设配网设备状态监测平台，已完成内部立项，预算约 450 万元。',
    3,
    '2026-08-18 09:20:00',
    { updateTime: '2026-08-20 10:05:00' }
  ),
  crawler(
    18,
    '苏州市工业和信息化局',
    ['江苏省', '苏州市'],
    '招标公告：工业互联网标识解析二级节点建设项目，预算约 380 万元，投标截止 2026-09-10。',
    '江苏省公共资源交易中心',
    '2026-08-18 08:00:00',
    { auditStatus: 2, ownerId: 4, updateTime: '2026-08-19 09:30:00' },
    [
      {
        name: '工业互联网标识解析二级节点建设项目招标文件.pdf',
        size: 2457600,
        type: 'application/pdf'
      },
      {
        name: '公告页面截图.png',
        size: 384000,
        type: 'image/png'
      }
    ]
  ),
  manual(
    19,
    '国家电网浙江电力公司',
    ['浙江省', '杭州市'],
    '老客户续约沟通中提出营销数据中台二期需求，需梳理与一期的边界。',
    5,
    '2026-08-19 14:10:00',
    { creatorId: 5 }
  ),
  crawler(
    20,
    '昆明市大数据中心',
    ['云南省', '昆明市'],
    '政务一网通办平台运维服务采购，公告预算 96 万元，服务期一年。',
    CCGP,
    '2026-08-19 08:00:00',
    { auditStatus: 1 },
    [
      {
        name: '政务一网通办平台运维服务采购公告截图.jpg',
        size: 218000,
        type: 'image/jpeg'
      }
    ]
  ),
  manual(
    21,
    '南方电网广东电网公司',
    ['广东省', '广州市'],
    '客户信息部来访交流，有意建设输电线路无人机巡检数据管理系统。',
    5,
    '2026-08-20 10:30:00',
    { updateTime: '2026-08-22 16:40:00' }
  ),
  crawler(
    22,
    '郑州市城市管理局',
    ['河南省', '郑州市'],
    '招标公告：城市综合管理服务平台升级改造，预算约 260 万元，投标截止 2026-09-15。',
    CBPS,
    '2026-08-20 08:00:00',
    { auditStatus: 2, updateTime: '2026-08-21 10:00:00' }
  ),
  manual(
    23,
    '北京中科软件技术股份有限公司',
    ['北京市'],
    '合作伙伴推荐，客户拟采购研发效能度量平台，希望九月底前完成方案演示。',
    6,
    '2026-08-21 11:00:00',
    { creatorId: 6 }
  ),
  manual(
    24,
    '贵阳经济技术开发区管委会',
    ['贵州省', '贵阳市'],
    '园区招商服务平台建设意向，对接人为园区信息中心主任，预算未定。',
    null,
    '2026-08-21 15:30:00'
  ),
  manual(
    25,
    '成都天府云计算有限公司',
    ['四川省', '成都市'],
    '客户数据中心扩容，计划引入机房动环监控与能效分析系统。',
    7,
    '2026-08-22 09:45:00',
    { updateTime: '2026-08-25 11:20:00' }
  ),
  crawler(
    26,
    '国网山东省电力公司',
    ['山东省', '济南市'],
    '集中采购公告：营销服务智能客服系统，预算约 720 万元，要求具备电力行业业绩。',
    '国家电网电子商务平台',
    '2026-08-22 08:00:00',
    { auditStatus: 3, invalidReason: '资质要求含电力行业专项甲级，公司暂不具备' },
    [
      {
        name: '营销服务智能客服系统采购文件.zip',
        size: 5242880,
        type: 'application/zip'
      }
    ]
  ),
  crawler(
    27,
    '南宁市公共资源交易中心',
    ['广西壮族自治区', '南宁市'],
    '电子交易平台系统等保测评与安全加固服务，公告预算 55 万元。',
    CCGP,
    '2026-08-23 08:00:00',
    { auditStatus: 1 }
  ),
  manual(
    28,
    '中国中车株洲电力机车研究所',
    ['湖南省', '株洲市'],
    '客户拟建设车间设备预测性维护平台，已提供初步需求清单，待安排技术交流。',
    4,
    '2026-08-23 13:20:00',
    { creatorId: 4 }
  ),
  crawler(
    29,
    '无锡市数据局',
    ['江苏省', '无锡市'],
    '招标公告：城市数据资源目录与共享交换系统，预算约 310 万元，投标截止 2026-09-22。',
    CBPS,
    '2026-08-24 08:00:00',
    { auditStatus: 2, ownerId: 3, updateTime: '2026-08-25 09:00:00' }
  ),
  manual(
    30,
    '工商银行江苏省分行',
    ['江苏省', '南京市'],
    '分行科技部咨询网点智能运营看板建设，需求方向明确，需进一步确认采购方式。',
    4,
    '2026-08-24 16:00:00',
    { updateTime: '2026-08-27 10:15:00' }
  ),
  crawler(
    31,
    '太原市行政审批服务管理局',
    ['山西省', '太原市'],
    '政务服务事项标准化管理系统采购，公告预算 140 万元。',
    CCGP,
    '2026-08-25 08:00:00',
    { auditStatus: 2, updateTime: '2026-08-26 14:30:00' }
  ),
  manual(
    32,
    '厦门象屿智慧物流有限公司',
    ['福建省', '厦门市'],
    '展会接触，客户有仓储管理系统国产化替换需求，已加微信待约拜访。',
    8,
    '2026-08-25 10:40:00',
    { creatorId: 8 }
  ),
  manual(
    33,
    '南昌市高新区科技局',
    ['江西省', '南昌市'],
    '科技项目申报管理系统建设意向，客户转介绍，联系人信息已补充。',
    null,
    '2026-08-26 09:10:00'
  ),
  crawler(
    34,
    '广州市越秀区政务服务数据管理局',
    ['广东省', '广州市'],
    '招标公告：基层治理数字化平台，预算约 480 万元，投标截止 2026-09-28。',
    '广东省招标投标监管网',
    '2026-08-26 08:00:00',
    { auditStatus: 2, ownerId: 5, updateTime: '2026-08-27 09:20:00' }
  ),
  manual(
    35,
    '天津港信息技术发展有限公司',
    ['天津市'],
    '集装箱码头智能理货系统改造需求，客户已完成可研，预计年底招标。',
    6,
    '2026-08-27 14:25:00',
    { updateTime: '2026-09-01 10:00:00' }
  ),
  crawler(
    36,
    '重庆市两江新区管委会',
    ['重庆市'],
    '智慧园区运营管理平台建设，公告预算约 650 万元，投标截止 2026-10-08。',
    CBPS,
    '2026-08-27 08:00:00',
    { auditStatus: 1 }
  ),
  manual(
    37,
    '宁波舟山港集团有限公司',
    ['浙江省', '宁波市'],
    '港口作业调度系统与闸口识别系统联调需求，客户希望一体化交付。',
    7,
    '2026-08-28 11:15:00',
    { creatorId: 7 }
  ),
  manual(
    38,
    '石家庄市卫生健康委员会',
    ['河北省', '石家庄市'],
    '咨询区域全民健康信息平台建设，经沟通属医疗专网项目，不在公司业务范围。',
    3,
    '2026-08-28 15:50:00',
    {
      validStatus: 2,
      invalidReason: '医疗专网项目，不在公司承接范围',
      updateTime: '2026-08-30 09:40:00'
    }
  ),
  crawler(
    39,
    '沈阳市浑南区人民政府',
    ['辽宁省', '沈阳市'],
    '数字乡村综合服务平台采购，公告预算 85 万元，服务期两年。',
    CCGP,
    '2026-08-29 08:00:00',
    { auditStatus: 3, invalidReason: '公告已流标，采购终止' }
  ),
  manual(
    40,
    '长春一汽数字科技有限公司',
    ['吉林省', '长春市'],
    '经销商管理系统云化改造，客户已明确预算约 200 万元，待提交方案。',
    8,
    '2026-08-29 10:20:00',
    { updateTime: '2026-09-02 15:10:00' }
  ),
  crawler(
    41,
    '南京江北新区管理委员会',
    ['江苏省', '南京市'],
    '招标公告：新区产业大脑数据平台，预算约 900 万元，投标截止 2026-10-12。',
    '江苏省公共资源交易中心',
    '2026-08-30 08:00:00',
    { auditStatus: 2, ownerId: 4, updateTime: '2026-08-31 10:30:00' }
  ),
  manual(
    42,
    '兰州新区城市发展投资集团',
    ['甘肃省', '兰州市'],
    '智慧水务监测系统建设意向，客户尚在预算申请阶段。',
    null,
    '2026-08-31 09:00:00'
  ),
  crawler(
    43,
    '海口市大数据管理局',
    ['海南省', '海口市'],
    '城市运行管理中心一期建设，公告预算约 520 万元。',
    CBPS,
    '2026-09-01 08:00:00',
    { auditStatus: 2, updateTime: '2026-09-02 11:00:00' }
  ),
  manual(
    44,
    '北京市海淀区城市管理委员会',
    ['北京市'],
    '垃圾分类全流程监管平台升级，客户已邀请三家厂商做方案交流。',
    7,
    '2026-09-01 14:30:00',
    { creatorId: 6, updateTime: '2026-09-03 09:30:00' }
  ),
  crawler(
    45,
    '呼和浩特市政务服务局',
    ['内蒙古自治区', '呼和浩特市'],
    '12345 政务服务便民热线系统扩容采购，公告预算 130 万元。',
    CCGP,
    '2026-09-02 08:00:00',
    { auditStatus: 1 }
  ),
  manual(
    46,
    '杭州市余杭区数据资源局',
    ['浙江省', '杭州市'],
    '公共数据授权运营平台咨询，客户希望了解同类项目建设经验，暂未立项。',
    5,
    '2026-09-03 10:50:00',
    { creatorId: 5 }
  ),
  crawler(
    47,
    '佛山市南海区工业和信息化局',
    ['广东省', '佛山市'],
    '中小企业数字化转型公共服务平台，公告预算约 210 万元，投标截止 2026-10-15。',
    '广东省招标投标监管网',
    '2026-09-04 08:00:00',
    { auditStatus: 2, ownerId: 5, updateTime: '2026-09-05 09:15:00' }
  ),
  manual(
    48,
    '大连海事局信息中心',
    ['辽宁省', '大连市'],
    '与已有线索「大连海事船舶监管平台」为同一项目，由不同同事重复录入。',
    6,
    '2026-09-05 11:30:00',
    {
      validStatus: 2,
      invalidReason: '与线索「大连海事船舶监管平台」重复',
      updateTime: '2026-09-06 10:00:00'
    }
  ),
  crawler(
    49,
    '常州市武进区行政审批局',
    ['江苏省', '常州市'],
    '投资项目在线审批监管平台升级，公告预算 160 万元。',
    '江苏省公共资源交易中心',
    '2026-09-06 08:00:00',
    { auditStatus: 1 }
  ),
  manual(
    50,
    '深圳市南山区科技创新局',
    ['广东省', '深圳市'],
    '科技企业服务平台改版需求，客户已明确九月下旬启动询价。',
    3,
    '2026-09-07 15:00:00',
    { updateTime: '2026-09-09 14:20:00' }
  ),
  crawler(
    51,
    '拉萨市经济和信息化局',
    ['西藏自治区', '拉萨市'],
    '工业企业运行监测系统采购，公告预算 70 万元。',
    CCGP,
    '2026-09-08 08:00:00',
    { auditStatus: 3, invalidReason: '项目地处高海拔偏远地区，实施成本过高' }
  ),
  manual(
    52,
    '武汉东湖新技术开发区政务服务局',
    ['湖北省', '武汉市'],
    '园区企业服务一张网建设意向，客户转介绍，已约下周拜访。',
    4,
    '2026-09-09 09:40:00',
    { creatorId: 4 }
  ),
  crawler(
    53,
    '西宁市城市管理局',
    ['青海省', '西宁市'],
    '智慧城管平台建设，公告预算约 230 万元，投标截止 2026-10-20。',
    CBPS,
    '2026-09-10 08:00:00',
    { auditStatus: 2, updateTime: '2026-09-11 10:40:00' }
  ),
  manual(
    54,
    '上海临港新片区信息飞鱼科技有限公司',
    ['上海市'],
    '跨境数据流通服务平台合作意向，需求较前沿，需技术部评估可行性。',
    8,
    '2026-09-11 13:10:00',
    { updateTime: '2026-09-14 16:00:00' }
  ),
  crawler(
    55,
    '合肥市数据资源局',
    ['安徽省', '合肥市'],
    '招标公告：城市大脑二期数据治理项目，预算约 780 万元，投标截止 2026-10-26。',
    '安徽合肥公共资源交易中心',
    '2026-09-12 08:00:00',
    { auditStatus: 2, ownerId: 6, updateTime: '2026-09-13 09:00:00' }
  ),
  manual(
    56,
    '国家电网江苏电力公司',
    ['江苏省', '苏州市'],
    '苏州供电分公司提出变电站视频巡检平台需求，与配网监测为不同项目。',
    3,
    '2026-09-14 10:00:00',
    { updateTime: '2026-09-15 11:30:00' }
  ),
  // 超管名下的跟进中线索：工作台「线索跟进」小类要有超管的演示数据（跟进记录见 clueFollow.seed.ts）
  manual(
    57,
    '杭州城市大脑运营有限公司',
    ['浙江省', '杭州市'],
    '城市运行指标监测平台扩容需求，客户信息中心已完成初步预算申报。',
    1,
    '2026-09-15 09:30:00',
    // 人工指派给超管（超管不在线索规则浙江行的人员内），登记在 clue.ts 的 SEED_MANUAL_ASSIGNED_IDS
    { updateTime: '2026-09-16 15:00:00' }
  )
]

const CONTACT_SURNAMES = '王 李 张 刘 陈 杨 赵 黄 周 吴 徐 孙 胡 朱 高 林'.split(' ')
const CONTACT_GIVEN_NAMES =
  '建华 晓燕 志强 丽娟 海涛 雅琴 文斌 秀英 俊杰 慧敏 志远 春梅 国栋'.split(' ')
const CONTACT_STREETS = '人民路 建设大道 解放路 广场东路 科技园路 新华街 中山北路'.split(' ')
const CONTACT_PHONE_PREFIXES = ['138', '139', '136', '159', '186', '177', '150', '188']

/**
 * 种子线索联系人：按线索 id 确定性生成（不用随机数，每次运行一致），地址沿用线索自身省市。
 * 只供 clue.ts 在加载期补种子使用；用户新建的线索不走这里，未填联系人就保持为空
 * @param id 线索 id
 * @param regionPath 线索地区 [省, 市]
 */
export function seedClueContact(id, regionPath) {
  const n = Number(id) || 0
  const region = Array.isArray(regionPath) ? regionPath.filter(Boolean).join('') : ''
  return {
    contactName:
      CONTACT_SURNAMES[n % CONTACT_SURNAMES.length] +
      CONTACT_GIVEN_NAMES[(n * 7) % CONTACT_GIVEN_NAMES.length],
    contactPhone:
      CONTACT_PHONE_PREFIXES[n % CONTACT_PHONE_PREFIXES.length] +
      String(10000000 + ((n * 7919) % 90000000)).slice(-8),
    contactAddress: `${region}${CONTACT_STREETS[(n * 3) % CONTACT_STREETS.length]}${(n % 180) + 1}号`
  }
}
