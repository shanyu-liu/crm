// @ts-nocheck
/**
 * 企业资信库 Mock 数据
 * 六类子模块：企业基础信息 / 财务信息 / 社保信息 / 资质证照 / 人员证书档案 / 业绩合同
 * 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime, todayDate } from '@/utils/dataprocess/format'
// 登录人：仅在函数体内调用
import { currentUser as loginUser, assertActiveUser } from './currentUser'
// 证照借阅权限与借阅作废：仅在函数体内调用（模块顶层不访问），与 biddingMaterial 的双向 import 不触发 TDZ
import { canAccessLicense, voidPendingLicenseBorrowsMock } from './biddingMaterial'
// 以下三个模块均不 import 本模块，顶层调用其注册函数无循环依赖
import { alignPersonIdsByName, getUserCodeByIdMock, getUserNameByIdMock } from './organization'
import { registerDictItemUsageCounter } from './dict/itemMappingCrud'
import {
  LICENSE_TYPE_DICT,
  getLicenseTypeItem,
  getLicenseTypePathName,
  getLicenseTypeSelfAndDescendantCodes
} from './licenseType'
import {
  bindLicenseExpirySource,
  closeLicenseExpiryRemindersMock,
  isLicenseInExpiryWindow,
  scanLicenseExpiryMock
} from './licenseExpiryRule'

const now = () => nowDateTime()

// 企业资信子模块的操作日志实体类型（财务并入基础信息，各自独立避免跨子类型 id 冲突）
const CREDIT_ENTITY = {
  basic: 'creditBasic',
  license: 'creditLicense'
}

// 企业资信各子模块审计字段中文名（字段为六类并集，diffFields 只遍历提交字段，全集安全）
const CREDIT_FIELD_LABELS = {
  // 企业基础信息
  companyName: '公司名称',
  creditCode: '统一社会信用代码',
  legalPerson: '法定代表人',
  registerAddress: '注册地址',
  officeAddress: '办公地址',
  businessScope: '经营范围',
  registerCapital: '注册资本',
  paidCapital: '实缴资本',
  branches: '分支机构',
  finances: '财务信息',
  // 资质证照
  licenseType: '证照类型',
  licenseName: '证照名称',
  licenseNo: '证照编号',
  issuer: '发证机关',
  validStart: '有效期起始',
  validEnd: '有效期截止'
}

// 各子模块各自注册同一份字段标签
Object.values(CREDIT_ENTITY).forEach((type) => registerEntityFields(type, CREDIT_FIELD_LABELS))
// 各子模块独有的可编辑字段分开登记：licenseFile 在两边含义不同（营业执照 / 证照扫描件），
// 放进共用表只能取一个中文名。中文名取 dict/fields/credit.ts 的 dictName
registerEntityFields(CREDIT_ENTITY.basic, {
  director: '董事',
  supervisor: '监事',
  financeLeader: '财务负责人',
  licenseFile: '营业执照',
  leaseFile: '租赁地址合同',
  introFile: '公司简介'
})
// 归属主体只登记名称侧（subjectName），subjectId 无枚举映射，登记了只会显示裸数字
registerEntityFields(CREDIT_ENTITY.license, {
  subjectName: '归属主体',
  issueDate: '发证日期',
  licenseFile: '证照扫描件',
  // 负责人同归属主体：只登记名称侧，ownerId 登记了只会显示裸数字
  ownerName: '负责人'
})

// ==================== 企业基础信息（投标主体）====================
export const mockCreditBasics = [
  {
    id: 1,
    companyName: '华能建设工程集团有限公司',
    creditCode: '91110000100000001X',
    legalPerson: '张建国',
    registerAddress: '北京市朝阳区建国路88号',
    officeAddress: '北京市朝阳区建国路88号A座',
    businessScope: '工程施工总承包；机电设备安装；建筑智能化工程；市政公用工程',
    registerCapital: '50000万元',
    paidCapital: '50000万元',
    director: '张建国、李明',
    supervisor: '王强',
    financeLeader: '赵敏',
    licenseFile: '营业执照.pdf',
    leaseFile: '',
    introFile: '公司简介.pdf',
    branches: [
      {
        companyName: '华能建设工程集团上海分公司',
        registerAddress: '上海市浦东新区世纪大道100号',
        leader: '李明',
        establishDate: '2016-05-20',
        province: '上海市'
      },
      {
        companyName: '华能建设工程集团广州分公司',
        registerAddress: '广东省广州市天河区珠江新城华夏路10号',
        leader: '王强',
        establishDate: '2018-09-01',
        province: '广东省'
      }
    ],
    createTime: '2024-02-01 09:00:00',
    updateTime: '2025-03-10 14:00:00'
  },
  {
    id: 2,
    companyName: '华能能源科技有限公司',
    creditCode: '91110000200000002Y',
    legalPerson: '刘伟',
    registerAddress: '北京市海淀区中关村南大街5号',
    officeAddress: '',
    businessScope: '新能源技术研发；电力工程咨询；节能技术服务',
    registerCapital: '20000万元',
    paidCapital: '15000万元',
    director: '刘伟',
    supervisor: '陈静',
    financeLeader: '孙丽',
    licenseFile: '营业执照-科技.pdf',
    leaseFile: '租赁合同.pdf',
    introFile: '',
    branches: [],
    createTime: '2024-05-01 09:00:00',
    updateTime: '2025-02-01 10:00:00'
  },
  {
    id: 3,
    companyName: '国网电力工程建设有限公司',
    creditCode: '91320100300000003K',
    legalPerson: '陈志远',
    registerAddress: '江苏省南京市玄武区中山路100号',
    officeAddress: '江苏省南京市玄武区中山路100号B座',
    businessScope: '电力工程施工；输变电工程；电力设备安装调试',
    registerCapital: '80000万元',
    paidCapital: '80000万元',
    director: '陈志远、周涛',
    supervisor: '吴静',
    financeLeader: '郑海',
    licenseFile: '营业执照-国网.pdf',
    leaseFile: '',
    introFile: '公司简介-国网.pdf',
    branches: [
      {
        companyName: '国网电力工程建设苏州分公司',
        registerAddress: '江苏省苏州市工业园区星海街50号',
        leader: '周涛',
        establishDate: '2017-03-15',
        province: '江苏省'
      },
      {
        companyName: '国网电力工程建设无锡分公司',
        registerAddress: '江苏省无锡市新吴区长江路20号',
        leader: '吴静',
        establishDate: '2019-06-01',
        province: '江苏省'
      }
    ],
    createTime: '2024-01-15 09:00:00',
    updateTime: '2025-04-01 11:00:00'
  },
  {
    id: 4,
    companyName: '南方电网综合能源股份有限公司',
    creditCode: '91440300400000004L',
    legalPerson: '黄德明',
    registerAddress: '广东省深圳市福田区深南大道1000号',
    officeAddress: '广东省深圳市福田区深南大道1000号C座',
    businessScope: '综合能源服务；分布式能源；储能系统集成；电力需求侧管理',
    registerCapital: '120000万元',
    paidCapital: '100000万元',
    director: '黄德明、林峰',
    supervisor: '许文',
    financeLeader: '梁晓',
    licenseFile: '营业执照-南网.pdf',
    leaseFile: '租赁合同-南网.pdf',
    introFile: '',
    branches: [
      {
        companyName: '南方电网综合能源广州分公司',
        registerAddress: '广东省广州市天河区体育东路120号',
        leader: '林峰',
        establishDate: '2016-08-10',
        province: '广东省'
      },
      {
        companyName: '南方电网综合能源珠海分公司',
        registerAddress: '广东省珠海市香洲区情侣中路88号',
        leader: '许文',
        establishDate: '2018-04-22',
        province: '广东省'
      },
      {
        companyName: '南方电网综合能源东莞分公司',
        registerAddress: '广东省东莞市南城区鸿福路60号',
        leader: '梁晓',
        establishDate: '2020-11-05',
        province: '广东省'
      }
    ],
    createTime: '2023-11-20 09:00:00',
    updateTime: '2025-05-10 14:30:00'
  },
  {
    id: 5,
    companyName: '大唐新能源工程有限公司',
    creditCode: '91620100500000005M',
    legalPerson: '马俊卿',
    registerAddress: '甘肃省兰州市城关区东岗西路200号',
    officeAddress: '',
    businessScope: '风力发电工程；光伏发电工程；新能源项目总承包',
    registerCapital: '30000万元',
    paidCapital: '30000万元',
    director: '马俊卿',
    supervisor: '田野',
    financeLeader: '白雪',
    licenseFile: '营业执照-大唐.pdf',
    leaseFile: '',
    introFile: '公司简介-大唐.pdf',
    branches: [],
    createTime: '2024-03-08 09:00:00',
    updateTime: '2025-01-20 10:00:00'
  },
  {
    id: 6,
    companyName: '华电电力设计研究院有限公司',
    creditCode: '91330100600000006N',
    legalPerson: '钱学礼',
    registerAddress: '浙江省杭州市西湖区文三路300号',
    officeAddress: '浙江省杭州市西湖区文三路300号科技楼',
    businessScope: '电力工程勘察设计；工程咨询；工程监理',
    registerCapital: '15000万元',
    paidCapital: '15000万元',
    director: '钱学礼、冯磊',
    supervisor: '沈娟',
    financeLeader: '韩梅',
    licenseFile: '营业执照-华电.pdf',
    leaseFile: '',
    introFile: '',
    branches: [
      {
        companyName: '华电电力设计研究院宁波分院',
        registerAddress: '浙江省宁波市鄞州区中山东路360号',
        leader: '冯磊',
        establishDate: '2018-07-18',
        province: '浙江省'
      }
    ],
    createTime: '2024-06-12 09:00:00',
    updateTime: '2025-03-25 15:00:00'
  },
  {
    id: 7,
    companyName: '三峡水利枢纽建设有限责任公司',
    creditCode: '91420100700000007P',
    legalPerson: '曹国安',
    registerAddress: '湖北省宜昌市西陵区港窑路400号',
    officeAddress: '湖北省宜昌市西陵区港窑路400号',
    businessScope: '水利水电工程施工；大坝建设；抽水蓄能电站建设',
    registerCapital: '200000万元',
    paidCapital: '200000万元',
    director: '曹国安、袁力',
    supervisor: '范斌',
    financeLeader: '孔燕',
    licenseFile: '营业执照-三峡.pdf',
    leaseFile: '',
    introFile: '公司简介-三峡.pdf',
    branches: [
      {
        companyName: '三峡水利枢纽建设重庆分公司',
        registerAddress: '重庆市渝北区龙溪街道红锦大道68号',
        leader: '袁力',
        establishDate: '2016-10-12',
        province: '重庆市'
      },
      {
        companyName: '三峡水利枢纽建设贵州分公司',
        registerAddress: '贵州省贵阳市南明区遵义路150号',
        leader: '范斌',
        establishDate: '2019-03-28',
        province: '贵州省'
      }
    ],
    createTime: '2023-09-01 09:00:00',
    updateTime: '2025-06-01 09:00:00'
  },
  {
    id: 8,
    companyName: '中核核电运行管理有限公司',
    creditCode: '91350200800000008Q',
    legalPerson: '汤宏伟',
    registerAddress: '福建省福州市鼓楼区五四路500号',
    officeAddress: '',
    businessScope: '核电站运行维护；辐射防护工程；应急电源系统集成',
    registerCapital: '60000万元',
    paidCapital: '50000万元',
    director: '汤宏伟',
    supervisor: '姚明',
    financeLeader: '龚敏',
    licenseFile: '营业执照-中核.pdf',
    leaseFile: '租赁合同-中核.pdf',
    introFile: '',
    branches: [],
    createTime: '2024-04-18 09:00:00',
    updateTime: '2025-02-15 11:00:00'
  },
  {
    id: 9,
    companyName: '国家能源煤电一体化有限公司',
    creditCode: '91150100900000009R',
    legalPerson: '贺兰山',
    registerAddress: '内蒙古自治区呼和浩特市新城区成吉思汗大街600号',
    officeAddress: '内蒙古自治区呼和浩特市新城区成吉思汗大街600号',
    businessScope: '煤炭开采；火力发电；输煤系统建设；除尘脱硫工程',
    registerCapital: '150000万元',
    paidCapital: '150000万元',
    director: '贺兰山、乌兰',
    supervisor: '阿木',
    financeLeader: '塔娜',
    licenseFile: '营业执照-国能.pdf',
    leaseFile: '',
    introFile: '公司简介-国能.pdf',
    branches: [
      {
        companyName: '国家能源煤电一体化鄂尔多斯分公司',
        registerAddress: '内蒙古自治区鄂尔多斯市东胜区鄂尔多斯大街200号',
        leader: '乌兰',
        establishDate: '2017-05-30',
        province: '内蒙古自治区'
      }
    ],
    createTime: '2023-12-05 09:00:00',
    updateTime: '2025-05-28 14:00:00'
  },
  {
    id: 10,
    companyName: '中国能建电力设备制造有限公司',
    creditCode: '91510100A00000010S',
    legalPerson: '罗建华',
    registerAddress: '四川省成都市高新区天府大道700号',
    officeAddress: '四川省成都市高新区天府大道700号',
    businessScope: '电力设备制造；变压器生产；开关柜制造；电缆生产',
    registerCapital: '45000万元',
    paidCapital: '45000万元',
    director: '罗建华、谭勇',
    supervisor: '文倩',
    financeLeader: '宋佳',
    licenseFile: '营业执照-能建.pdf',
    leaseFile: '',
    introFile: '',
    branches: [
      {
        companyName: '中国能建电力设备制造绵阳分公司',
        registerAddress: '四川省绵阳市涪城区临园路东段90号',
        leader: '谭勇',
        establishDate: '2018-12-08',
        province: '四川省'
      }
    ],
    createTime: '2024-07-01 09:00:00',
    updateTime: '2025-04-15 10:30:00'
  },
  {
    id: 11,
    companyName: '晶科光伏科技有限公司',
    creditCode: '91360100B00000011T',
    legalPerson: '李阳',
    registerAddress: '江西省南昌市高新区火炬大道800号',
    officeAddress: '',
    businessScope: '光伏组件制造；太阳能电池研发；分布式光伏电站建设',
    registerCapital: '25000万元',
    paidCapital: '20000万元',
    director: '李阳',
    supervisor: '杜鹃',
    financeLeader: '严格',
    licenseFile: '营业执照-晶科.pdf',
    leaseFile: '租赁合同-晶科.pdf',
    introFile: '公司简介-晶科.pdf',
    branches: [],
    createTime: '2024-08-10 09:00:00',
    updateTime: '2025-06-05 11:00:00'
  },
  {
    id: 12,
    companyName: '宁德时代储能技术有限公司',
    creditCode: '91350900C00000012U',
    legalPerson: '曾毓群',
    registerAddress: '福建省宁德市蕉城区福宁大道900号',
    officeAddress: '福建省宁德市蕉城区福宁大道900号',
    businessScope: '储能电池研发；储能系统集成；电网侧储能电站建设',
    registerCapital: '180000万元',
    paidCapital: '180000万元',
    director: '曾毓群、黄世霖',
    supervisor: '李平',
    financeLeader: '郑舒',
    licenseFile: '营业执照-宁德.pdf',
    leaseFile: '',
    introFile: '公司简介-宁德.pdf',
    branches: [
      {
        companyName: '宁德时代储能技术厦门分公司',
        registerAddress: '福建省厦门市思明区湖滨南路210号',
        leader: '黄世霖',
        establishDate: '2017-09-16',
        province: '福建省'
      },
      {
        companyName: '宁德时代储能技术上海分公司',
        registerAddress: '上海市嘉定区安亭镇墨玉路68号',
        leader: '李平',
        establishDate: '2020-02-20',
        province: '上海市'
      }
    ],
    createTime: '2023-10-15 09:00:00',
    updateTime: '2025-06-20 14:00:00'
  },
  {
    id: 13,
    companyName: '许继电气继电保护有限公司',
    creditCode: '91410100D00000013V',
    legalPerson: '尚金锋',
    registerAddress: '河南省许昌市魏都区许继大道1010号',
    officeAddress: '',
    businessScope: '继电保护设备制造；智能变电站系统集成；电力自动化',
    registerCapital: '35000万元',
    paidCapital: '35000万元',
    director: '尚金锋',
    supervisor: '刘洋',
    financeLeader: '赵璐',
    licenseFile: '营业执照-许继.pdf',
    leaseFile: '',
    introFile: '',
    branches: [],
    createTime: '2024-05-20 09:00:00',
    updateTime: '2025-03-18 10:00:00'
  },
  {
    id: 14,
    companyName: '金风科技风电装备有限公司',
    creditCode: '91650100E00000014W',
    legalPerson: '武钢',
    registerAddress: '新疆维吾尔自治区乌鲁木齐市经济技术开发区1100号',
    officeAddress: '新疆维吾尔自治区乌鲁木齐市经济技术开发区1100号',
    businessScope: '风力发电机组制造；风电场运维；风资源评估',
    registerCapital: '90000万元',
    paidCapital: '90000万元',
    director: '武钢、王海波',
    supervisor: '张莉',
    financeLeader: '陈刚',
    licenseFile: '营业执照-金风.pdf',
    leaseFile: '',
    introFile: '公司简介-金风.pdf',
    branches: [
      {
        companyName: '金风科技风电装备北京分公司',
        registerAddress: '北京市海淀区中关村东路95号',
        leader: '王海波',
        establishDate: '2016-06-25',
        province: '北京市'
      },
      {
        companyName: '金风科技风电装备盐城分公司',
        registerAddress: '江苏省盐城市大丰区海港大道300号',
        leader: '张莉',
        establishDate: '2019-08-14',
        province: '江苏省'
      }
    ],
    createTime: '2024-02-28 09:00:00',
    updateTime: '2025-05-12 15:30:00'
  },
  {
    id: 15,
    companyName: '平高电气高压开关有限公司',
    creditCode: '91410800F00000015X',
    legalPerson: '丁焰',
    registerAddress: '河南省平顶山市新华区开源路1200号',
    officeAddress: '',
    businessScope: '高压开关设备制造；GIS组合电器生产；智能开关研发',
    registerCapital: '55000万元',
    paidCapital: '55000万元',
    director: '丁焰',
    supervisor: '孙悦',
    financeLeader: '周琳',
    licenseFile: '营业执照-平高.pdf',
    leaseFile: '租赁合同-平高.pdf',
    introFile: '',
    branches: [],
    createTime: '2024-06-30 09:00:00',
    updateTime: '2025-04-22 11:00:00'
  },
  {
    id: 16,
    companyName: '东方电气汽轮机制造有限公司',
    creditCode: '91510700G00000016Y',
    legalPerson: '俞培根',
    registerAddress: '四川省德阳市旌阳区嘉陵江西路1300号',
    officeAddress: '四川省德阳市旌阳区嘉陵江西路1300号',
    businessScope: '汽轮机制造；燃气轮机研发；水轮发电机组生产',
    registerCapital: '110000万元',
    paidCapital: '110000万元',
    director: '俞培根、李明杰',
    supervisor: '何芳',
    financeLeader: '邓超',
    licenseFile: '营业执照-东方.pdf',
    leaseFile: '',
    introFile: '公司简介-东方.pdf',
    branches: [
      {
        companyName: '东方电气汽轮机制造成都分公司',
        registerAddress: '四川省成都市青羊区人民西路18号',
        leader: '李明杰',
        establishDate: '2017-11-03',
        province: '四川省'
      }
    ],
    createTime: '2023-08-20 09:00:00',
    updateTime: '2025-06-18 09:00:00'
  },
  {
    id: 17,
    companyName: '特变电工输变电工程有限公司',
    creditCode: '91650200H00000017Z',
    legalPerson: '张新',
    registerAddress: '新疆维吾尔自治区昌吉市延安北路1400号',
    officeAddress: '',
    businessScope: '输变电工程施工；变压器制造；电线电缆生产',
    registerCapital: '75000万元',
    paidCapital: '70000万元',
    director: '张新',
    supervisor: '郭静',
    financeLeader: '马涛',
    licenseFile: '营业执照-特变.pdf',
    leaseFile: '',
    introFile: '',
    branches: [
      {
        companyName: '特变电工输变电工程衡阳分公司',
        registerAddress: '湖南省衡阳市蒸湘区船山大道210号',
        leader: '郭静',
        establishDate: '2016-04-19',
        province: '湖南省'
      },
      {
        companyName: '特变电工输变电工程沈阳分公司',
        registerAddress: '辽宁省沈阳市浑南区文溯街19号',
        leader: '马涛',
        establishDate: '2018-10-27',
        province: '辽宁省'
      }
    ],
    createTime: '2024-01-10 09:00:00',
    updateTime: '2025-02-28 14:00:00'
  },
  {
    id: 18,
    companyName: '国电投抽水蓄能开发有限公司',
    creditCode: '91520100J00000018A',
    legalPerson: '章建华',
    registerAddress: '贵州省贵阳市观山湖区金阳南路1500号',
    officeAddress: '贵州省贵阳市观山湖区金阳南路1500号',
    businessScope: '抽水蓄能电站建设；水电站运维；调峰调频服务',
    registerCapital: '160000万元',
    paidCapital: '160000万元',
    director: '章建华、卢纯',
    supervisor: '汪洋',
    financeLeader: '苏敏',
    licenseFile: '营业执照-国电投.pdf',
    leaseFile: '',
    introFile: '公司简介-国电投.pdf',
    branches: [
      {
        companyName: '国电投抽水蓄能开发毕节分公司',
        registerAddress: '贵州省毕节市七星关区碧阳大道120号',
        leader: '卢纯',
        establishDate: '2019-05-09',
        province: '贵州省'
      }
    ],
    createTime: '2023-07-15 09:00:00',
    updateTime: '2025-06-25 10:00:00'
  },
  {
    id: 19,
    companyName: '中天科技海缆工程有限公司',
    creditCode: '91320600K00000019B',
    legalPerson: '薛驰',
    registerAddress: '江苏省南通市如东县沿海经济开发区1600号',
    officeAddress: '',
    businessScope: '海底电缆制造；海上风电敷设；升压站建设',
    registerCapital: '65000万元',
    paidCapital: '65000万元',
    director: '薛驰',
    supervisor: '林芳',
    financeLeader: '高翔',
    licenseFile: '营业执照-中天.pdf',
    leaseFile: '租赁合同-中天.pdf',
    introFile: '',
    branches: [],
    createTime: '2024-04-05 09:00:00',
    updateTime: '2025-05-08 11:30:00'
  },
  {
    id: 20,
    companyName: '华能山东热电联产有限公司',
    creditCode: '91370100L00000020C',
    legalPerson: '温枢刚',
    registerAddress: '山东省济南市历下区经十路1700号',
    officeAddress: '山东省济南市历下区经十路1700号',
    businessScope: '热电联产；余热回收利用；集中供热工程',
    registerCapital: '40000万元',
    paidCapital: '40000万元',
    director: '温枢刚、李富民',
    supervisor: '张倩',
    financeLeader: '王磊',
    licenseFile: '营业执照-华能山东.pdf',
    leaseFile: '',
    introFile: '',
    branches: [
      {
        companyName: '华能山东热电联产青岛分公司',
        registerAddress: '山东省青岛市市南区香港中路180号',
        leader: '李富民',
        establishDate: '2018-03-21',
        province: '山东省'
      }
    ],
    createTime: '2024-03-22 09:00:00',
    updateTime: '2025-04-30 15:00:00'
  },
  {
    id: 21,
    companyName: '中广核海上风电有限公司',
    creditCode: '91440500M00000021D',
    legalPerson: '杨长利',
    registerAddress: '广东省汕头市金平区金环南路1800号',
    officeAddress: '',
    businessScope: '海上风电场开发；风电机组安装；海洋工程施工',
    registerCapital: '130000万元',
    paidCapital: '120000万元',
    director: '杨长利',
    supervisor: '陈晨',
    financeLeader: '刘畅',
    licenseFile: '营业执照-中广核.pdf',
    leaseFile: '',
    introFile: '公司简介-中广核.pdf',
    branches: [
      {
        companyName: '中广核海上风电深圳分公司',
        registerAddress: '广东省深圳市南山区科技园南区科苑路50号',
        leader: '陈晨',
        establishDate: '2017-07-11',
        province: '广东省'
      },
      {
        companyName: '中广核海上风电阳江分公司',
        registerAddress: '广东省阳江市江城区东风三路160号',
        leader: '刘畅',
        establishDate: '2020-09-30',
        province: '广东省'
      }
    ],
    createTime: '2023-11-08 09:00:00',
    updateTime: '2025-06-12 09:30:00'
  },
  {
    id: 22,
    companyName: '国网信通智能运维有限公司',
    creditCode: '91110100N00000022E',
    legalPerson: '王政涛',
    registerAddress: '北京市西城区西长安街1900号',
    officeAddress: '北京市西城区西长安街1900号',
    businessScope: '电力信息化；电力通信工程；智能运维系统开发',
    registerCapital: '28000万元',
    paidCapital: '28000万元',
    director: '王政涛、陈刚',
    supervisor: '李娜',
    financeLeader: '赵鹏',
    licenseFile: '营业执照-信通.pdf',
    leaseFile: '租赁合同-信通.pdf',
    introFile: '',
    branches: [],
    createTime: '2024-07-18 09:00:00',
    updateTime: '2025-05-20 10:00:00'
  },
  {
    id: 23,
    companyName: '安徽电力配网工程有限公司',
    creditCode: '91340100P00000023F',
    legalPerson: '吴迪',
    registerAddress: '安徽省合肥市蜀山区长江西路2000号',
    officeAddress: '',
    businessScope: '配电网建设；电力线路施工；台区改造工程',
    registerCapital: '18000万元',
    paidCapital: '18000万元',
    director: '吴迪',
    supervisor: '钱程',
    financeLeader: '孙芳',
    licenseFile: '营业执照-安徽配网.pdf',
    leaseFile: '',
    introFile: '',
    branches: [
      {
        companyName: '安徽电力配网工程芜湖分公司',
        registerAddress: '安徽省芜湖市镜湖区中山北路100号',
        leader: '钱程',
        establishDate: '2019-04-16',
        province: '安徽省'
      }
    ],
    createTime: '2024-08-25 09:00:00',
    updateTime: '2025-06-08 11:00:00'
  },
  {
    id: 24,
    companyName: '正泰新能源微电网有限公司',
    creditCode: '91330300Q00000024G',
    legalPerson: '南存辉',
    registerAddress: '浙江省温州市乐清市柳市镇2100号',
    officeAddress: '浙江省温州市乐清市柳市镇2100号',
    businessScope: '微电网系统集成；充电桩建设运营；智慧能源管理',
    registerCapital: '22000万元',
    paidCapital: '20000万元',
    director: '南存辉、林黎明',
    supervisor: '朱敏',
    financeLeader: '胡军',
    licenseFile: '营业执照-正泰.pdf',
    leaseFile: '',
    introFile: '公司简介-正泰.pdf',
    branches: [
      {
        companyName: '正泰新能源微电网杭州分公司',
        registerAddress: '浙江省杭州市滨江区江陵路88号',
        leader: '林黎明',
        establishDate: '2018-06-05',
        province: '浙江省'
      }
    ],
    createTime: '2024-05-30 09:00:00',
    updateTime: '2025-06-15 14:00:00'
  },
  {
    id: 25,
    companyName: '中国电建水利枢纽工程有限公司',
    creditCode: '91530100R00000025H',
    legalPerson: '丁焰章',
    registerAddress: '云南省昆明市五华区人民西路2200号',
    officeAddress: '',
    businessScope: '水利枢纽工程；水电站施工；引调水工程',
    registerCapital: '210000万元',
    paidCapital: '210000万元',
    director: '丁焰章、宋东升',
    supervisor: '杨帆',
    financeLeader: '罗敏',
    licenseFile: '营业执照-电建.pdf',
    leaseFile: '',
    introFile: '',
    branches: [
      {
        companyName: '中国电建水利枢纽工程大理分公司',
        registerAddress: '云南省大理市下关镇泰安路60号',
        leader: '宋东升',
        establishDate: '2016-09-13',
        province: '云南省'
      },
      {
        companyName: '中国电建水利枢纽工程丽江分公司',
        registerAddress: '云南省丽江市古城区香格里拉大道80号',
        leader: '杨帆',
        establishDate: '2019-11-22',
        province: '云南省'
      }
    ],
    createTime: '2023-06-28 09:00:00',
    updateTime: '2025-06-28 09:00:00'
  },
  {
    id: 26,
    companyName: '阳光电源光储融合有限公司',
    creditCode: '91340100S00000026J',
    legalPerson: '曹仁贤',
    registerAddress: '安徽省合肥市高新区习友路2300号',
    officeAddress: '安徽省合肥市高新区习友路2300号',
    businessScope: '光伏逆变器制造；储能变流器研发；光储充一体化',
    registerCapital: '48000万元',
    paidCapital: '48000万元',
    director: '曹仁贤、顾亦磊',
    supervisor: '徐静',
    financeLeader: '钱伟',
    licenseFile: '营业执照-阳光.pdf',
    leaseFile: '',
    introFile: '公司简介-阳光.pdf',
    branches: [],
    createTime: '2024-06-08 09:00:00',
    updateTime: '2025-05-25 10:30:00'
  },
  {
    id: 27,
    companyName: '思源电气智能配电有限公司',
    creditCode: '91310100T00000027K',
    legalPerson: '董增平',
    registerAddress: '上海市闵行区北松公路2400号',
    officeAddress: '',
    businessScope: '智能配电设备；箱式变电站制造；无功补偿装置',
    registerCapital: '32000万元',
    paidCapital: '32000万元',
    director: '董增平',
    supervisor: '王芳',
    financeLeader: '李强',
    licenseFile: '营业执照-思源.pdf',
    leaseFile: '租赁合同-思源.pdf',
    introFile: '',
    branches: [],
    createTime: '2024-07-28 09:00:00',
    updateTime: '2025-06-02 11:00:00'
  },
  {
    id: 28,
    companyName: '龙源电力风电运维有限公司',
    creditCode: '91110100U00000028L',
    legalPerson: '毕亚雄',
    registerAddress: '北京市海淀区阜成路2500号',
    officeAddress: '北京市海淀区阜成路2500号',
    businessScope: '风电场运维；风机检修；风功率预测服务',
    registerCapital: '70000万元',
    paidCapital: '70000万元',
    director: '毕亚雄、张小强',
    supervisor: '陈丽',
    financeLeader: '王勇',
    licenseFile: '营业执照-龙源.pdf',
    leaseFile: '',
    introFile: '',
    branches: [
      {
        companyName: '龙源电力风电运维张家口分公司',
        registerAddress: '河北省张家口市桥东区胜利中路45号',
        leader: '张小强',
        establishDate: '2017-10-08',
        province: '河北省'
      }
    ],
    createTime: '2024-02-14 09:00:00',
    updateTime: '2025-05-18 14:00:00'
  },
  {
    id: 29,
    companyName: '许昌开普电力检测有限公司',
    creditCode: '91411000V00000029M',
    legalPerson: '柴旭峥',
    registerAddress: '河南省许昌市东城区永昌大道2600号',
    officeAddress: '',
    businessScope: '电力设备检测；继电保护试验；状态检修服务',
    registerCapital: '16000万元',
    paidCapital: '16000万元',
    director: '柴旭峥',
    supervisor: '刘敏',
    financeLeader: '赵磊',
    licenseFile: '营业执照-开普.pdf',
    leaseFile: '',
    introFile: '公司简介-开普.pdf',
    branches: [],
    createTime: '2024-08-05 09:00:00',
    updateTime: '2025-06-10 10:00:00'
  },
  {
    id: 30,
    companyName: '华为数字能源技术有限公司',
    creditCode: '91440300W00000030N',
    legalPerson: '侯金龙',
    registerAddress: '广东省深圳市龙岗区坂田华为基地2700号',
    officeAddress: '广东省深圳市龙岗区坂田华为基地2700号',
    businessScope: '数字能源解决方案；智能光伏；数据中心供电系统',
    registerCapital: '250000万元',
    paidCapital: '250000万元',
    director: '侯金龙、方良周',
    supervisor: '李静',
    financeLeader: '孙涛',
    licenseFile: '营业执照-华为.pdf',
    leaseFile: '',
    introFile: '公司简介-华为.pdf',
    branches: [
      {
        companyName: '华为数字能源技术东莞分公司',
        registerAddress: '广东省东莞市松山湖高新区科技十路8号',
        leader: '方良周',
        establishDate: '2018-01-15',
        province: '广东省'
      },
      {
        companyName: '华为数字能源技术西安分公司',
        registerAddress: '陕西省西安市雁塔区高新四路25号',
        leader: '李静',
        establishDate: '2020-07-19',
        province: '陕西省'
      }
    ],
    createTime: '2023-05-20 09:00:00',
    updateTime: '2025-06-30 09:00:00'
  }
]

// ==================== 企业财务信息（作为基础信息子表，按 subjectId 分组挂载）====================
const financeSeed = [
  {
    id: 1,
    subjectId: 1,
    year: '2024',
    totalAssets: 800000000,
    currentAssets: 500000000,
    nonCurrentAssets: 300000000,
    totalLiabilities: 400000000,
    currentLiabilities: 250000000,
    nonCurrentLiabilities: 150000000,
    revenue: 600000000,
    totalProfit: 80000000,
    netProfit: 68000000,
    operatingCashFlow: 90000000,
    auditReportFile: '2024审计报告.pdf',
    taxCertFile: '完税证明.pdf',
    createTime: '2025-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 2,
    subjectId: 1,
    subjectName: '华能建设工程集团有限公司',
    year: '2023',
    totalAssets: 720000000,
    currentAssets: 450000000,
    nonCurrentAssets: 270000000,
    totalLiabilities: 380000000,
    currentLiabilities: 230000000,
    nonCurrentLiabilities: 150000000,
    revenue: 540000000,
    totalProfit: 70000000,
    netProfit: 59000000,
    operatingCashFlow: 82000000,
    auditReportFile: '2023审计报告.pdf',
    taxCertFile: '完税证明-2023.pdf',
    createTime: '2024-03-01 09:00:00',
    updateTime: '2024-03-01 09:00:00'
  },
  {
    id: 3,
    subjectId: 3,
    subjectName: '国网电力工程建设有限公司',
    year: '2024',
    totalAssets: 1200000000,
    currentAssets: 700000000,
    nonCurrentAssets: 500000000,
    totalLiabilities: 600000000,
    currentLiabilities: 380000000,
    nonCurrentLiabilities: 220000000,
    revenue: 950000000,
    totalProfit: 120000000,
    netProfit: 102000000,
    operatingCashFlow: 140000000,
    auditReportFile: '国网2024审计报告.pdf',
    taxCertFile: '国网完税证明.pdf',
    createTime: '2025-03-10 09:00:00',
    updateTime: '2025-03-10 09:00:00'
  },
  {
    id: 4,
    subjectId: 7,
    subjectName: '三峡水利枢纽建设有限责任公司',
    year: '2024',
    totalAssets: 3500000000,
    currentAssets: 1800000000,
    nonCurrentAssets: 1700000000,
    totalLiabilities: 1600000000,
    currentLiabilities: 900000000,
    nonCurrentLiabilities: 700000000,
    revenue: 2200000000,
    totalProfit: 320000000,
    netProfit: 272000000,
    operatingCashFlow: 360000000,
    auditReportFile: '三峡2024审计报告.pdf',
    taxCertFile: '三峡完税证明.pdf',
    createTime: '2025-03-15 09:00:00',
    updateTime: '2025-03-15 09:00:00'
  },
  {
    id: 5,
    subjectId: 12,
    subjectName: '宁德时代储能技术有限公司',
    year: '2024',
    totalAssets: 2800000000,
    currentAssets: 1600000000,
    nonCurrentAssets: 1200000000,
    totalLiabilities: 1200000000,
    currentLiabilities: 700000000,
    nonCurrentLiabilities: 500000000,
    revenue: 1900000000,
    totalProfit: 380000000,
    netProfit: 323000000,
    operatingCashFlow: 410000000,
    auditReportFile: '宁德2024审计报告.pdf',
    taxCertFile: '宁德完税证明.pdf',
    createTime: '2025-03-20 09:00:00',
    updateTime: '2025-03-20 09:00:00'
  }
]

// ==================== 资质与证照 ====================
export const mockCreditLicenses = [
  {
    id: 1,
    licenseType: 'lic_qual_general',
    licenseName: '建筑工程施工总承包一级',
    licenseNo: 'JZ-2020-001',
    issuer: '北京市住房和城乡建设委员会',
    issueDate: '2020-06-01',
    validStart: '2020-06-01',
    validEnd: '2027-05-31',
    subjectId: 1,
    subjectName: '华能建设工程集团有限公司',
    licenseFile: '施工总承包一级.pdf',
    uploader: '超级管理员',
    createTime: '2024-02-10 09:00:00',
    updateTime: '2024-02-10 09:00:00'
  },
  {
    id: 2,
    licenseType: 'lic_business',
    licenseName: '营业执照',
    licenseNo: '91110000100000001X',
    issuer: '北京市市场监督管理局',
    issueDate: '2010-03-15',
    validStart: '2010-03-15',
    validEnd: '2026-09-30',
    subjectId: 1,
    subjectName: '华能建设工程集团有限公司',
    licenseFile: '营业执照.pdf',
    uploader: '超级管理员',
    createTime: '2024-02-10 09:00:00',
    updateTime: '2024-02-10 09:00:00'
  },
  {
    id: 3,
    licenseType: 'lic_safety_construction',
    licenseName: '建筑施工企业安全生产许可证',
    licenseNo: 'AQ-2023-0301',
    issuer: '北京市住房和城乡建设委员会',
    issueDate: '2023-07-01',
    validStart: '2023-07-01',
    validEnd: '2026-06-30',
    subjectId: 1,
    subjectName: '华能建设工程集团有限公司',
    licenseFile: '安全生产许可证.pdf',
    uploader: '超级管理员',
    createTime: '2023-07-05 09:00:00',
    updateTime: '2023-07-05 09:00:00'
  },
  {
    id: 4,
    licenseType: 'lic_cert_iso9001',
    licenseName: 'ISO9001质量管理体系认证',
    licenseNo: 'ISO-9001-2024-0088',
    issuer: '中国质量认证中心',
    issueDate: '2024-01-10',
    validStart: '2024-01-10',
    validEnd: '2027-01-09',
    subjectId: 1,
    subjectName: '华能建设工程集团有限公司',
    licenseFile: 'ISO9001证书.pdf',
    uploader: '张伟',
    createTime: '2024-01-15 09:00:00',
    updateTime: '2024-01-15 09:00:00'
  },
  {
    id: 5,
    licenseType: 'lic_qual_general',
    licenseName: '电力工程施工总承包一级',
    licenseNo: 'DL-2021-0305',
    issuer: '住房和城乡建设部',
    issueDate: '2021-05-01',
    validStart: '2021-05-01',
    validEnd: '2028-04-30',
    subjectId: 3,
    subjectName: '国网电力工程建设有限公司',
    licenseFile: '电力施工总承包一级.pdf',
    uploader: '王建国',
    createTime: '2024-01-20 09:00:00',
    updateTime: '2024-01-20 09:00:00'
  },
  {
    id: 6,
    licenseType: 'lic_safety_construction',
    licenseName: '电力施工企业安全生产许可证',
    licenseNo: 'AQ-2024-0306',
    issuer: '江苏省住房和城乡建设厅',
    issueDate: '2024-08-01',
    validStart: '2024-08-01',
    validEnd: '2027-07-31',
    subjectId: 3,
    subjectName: '国网电力工程建设有限公司',
    licenseFile: '国网安全生产许可证.pdf',
    uploader: '王建国',
    createTime: '2024-08-05 09:00:00',
    updateTime: '2024-08-05 09:00:00'
  },
  {
    id: 7,
    licenseType: 'lic_equip_pressure',
    licenseName: '压力容器使用登记证',
    licenseNo: 'TZ-2020-0307',
    issuer: '国家市场监督管理总局',
    issueDate: '2020-03-01',
    validStart: '2020-03-01',
    validEnd: '2025-12-31',
    subjectId: 7,
    subjectName: '三峡水利枢纽建设有限责任公司',
    licenseFile: '压力容器使用证.pdf',
    uploader: '超级管理员',
    createTime: '2024-03-10 09:00:00',
    updateTime: '2024-03-10 09:00:00'
  },
  {
    id: 8,
    licenseType: 'lic_qual_general',
    licenseName: '水利水电工程施工总承包特级',
    licenseNo: 'SL-2019-0308',
    issuer: '住房和城乡建设部',
    issueDate: '2019-04-01',
    validStart: '2019-04-01',
    validEnd: '2026-07-25',
    subjectId: 7,
    subjectName: '三峡水利枢纽建设有限责任公司',
    licenseFile: '水利水电特级.pdf',
    uploader: '超级管理员',
    createTime: '2024-03-12 09:00:00',
    updateTime: '2024-03-12 09:00:00'
  },
  {
    id: 9,
    licenseType: 'lic_cert_iso14001',
    licenseName: 'ISO14001环境管理体系认证',
    licenseNo: 'ISO-14001-2023-0309',
    issuer: '中国质量认证中心',
    issueDate: '2023-08-01',
    validStart: '2023-08-01',
    validEnd: '2026-07-31',
    subjectId: 4,
    subjectName: '南方电网综合能源股份有限公司',
    licenseFile: 'ISO14001证书.pdf',
    uploader: '李娜',
    createTime: '2024-05-10 09:00:00',
    updateTime: '2024-05-10 09:00:00'
  },
  {
    id: 10,
    licenseType: 'lic_business',
    licenseName: '营业执照',
    licenseNo: '91440300400000004L',
    issuer: '深圳市市场监督管理局',
    issueDate: '2015-06-01',
    validStart: '2015-06-01',
    validEnd: '2030-05-31',
    subjectId: 4,
    subjectName: '南方电网综合能源股份有限公司',
    licenseFile: '营业执照-南网.pdf',
    uploader: '李娜',
    createTime: '2024-05-10 09:00:00',
    updateTime: '2024-05-10 09:00:00'
  },
  {
    id: 11,
    licenseType: 'lic_equip_crane',
    licenseName: '起重机械使用登记证',
    licenseNo: 'TZ-2022-0311',
    issuer: '福建省市场监督管理局',
    issueDate: '2022-09-01',
    validStart: '2022-09-01',
    validEnd: '2027-08-31',
    subjectId: 8,
    subjectName: '中核核电运行管理有限公司',
    licenseFile: '起重机械使用证.pdf',
    uploader: '李慧敏',
    createTime: '2024-04-20 09:00:00',
    updateTime: '2024-04-20 09:00:00'
  },
  {
    id: 12,
    licenseType: 'lic_qual_professional',
    licenseName: '电子与智能化工程专业承包一级',
    licenseNo: 'ZN-2020-0312',
    issuer: '住房和城乡建设部',
    issueDate: '2020-11-01',
    validStart: '2020-11-01',
    validEnd: '2024-10-31',
    subjectId: 2,
    subjectName: '华能能源科技有限公司',
    licenseFile: '智能化专业承包一级.pdf',
    uploader: '超级管理员',
    createTime: '2024-02-01 09:00:00',
    updateTime: '2024-02-01 09:00:00'
  },
  {
    id: 13,
    licenseType: 'lic_cert_iso45001',
    licenseName: 'ISO45001职业健康安全管理体系认证',
    licenseNo: 'ISO-45001-2024-0313',
    issuer: '方圆标志认证集团',
    issueDate: '2024-02-01',
    validStart: '2024-02-01',
    validEnd: '2027-01-31',
    subjectId: 12,
    subjectName: '宁德时代储能技术有限公司',
    licenseFile: 'ISO45001证书.pdf',
    uploader: '王强',
    createTime: '2024-06-15 09:00:00',
    updateTime: '2024-06-15 09:00:00'
  },
  {
    id: 14,
    licenseType: 'lic_safety_hazchem',
    licenseName: '危险化学品经营许可证',
    licenseNo: 'AQ-2021-0314',
    issuer: '福建省应急管理厅',
    issueDate: '2021-03-01',
    validStart: '2021-03-01',
    validEnd: '2026-08-05',
    subjectId: 12,
    subjectName: '宁德时代储能技术有限公司',
    licenseFile: '危化品经营许可证.pdf',
    uploader: '王强',
    createTime: '2024-06-15 09:00:00',
    updateTime: '2024-06-15 09:00:00'
  }
]

mockCreditBasics.push(
  ...Array.from({ length: 5 }, (_, index) => ({
    ...mockCreditBasics[index],
    // 派生记录不继承源记录的分支机构引用，避免浅拷贝共享数组 + 公司名与分支名错配
    branches: [],
    id: index + 100,
    companyName: `${['华北', '华东', '华南', '西部', '中部'][index]}投标服务有限公司`,
    creditCode: `91110000CREDIT${String(index + 100).padStart(4, '0')}`,
    legalPerson: ['周建国', '吴志强', '郑敏', '冯磊', '蒋欣'][index],
    registerAddress: `${['北京市', '上海市', '广州市', '成都市', '武汉市'][index]}高新技术产业园`,
    officeAddress: `${['北京市', '上海市', '广州市', '成都市', '武汉市'][index]}数字产业大厦`,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 财务种子按 subjectId 分组，挂到对应基础信息记录的 finances 子表（去除关联字段，仅保留年度指标）
mockCreditBasics.forEach((basic) => {
  basic.finances = financeSeed
    .filter((f) => f.subjectId === basic.id)
    // 剔除随「删除社保信息」废弃的关联字段，避免残留到基础信息 finances 子表
    .map(({ subjectId, subjectName, socialTaxCertFile, ...rest }) => ({ ...rest }))
})

mockCreditLicenses.push(
  ...Array.from({ length: 16 }, (_, index) => ({
    ...mockCreditLicenses[index % 10],
    id: index + 100,
    licenseName: [`建筑施工总承包资质`, `安全生产许可证`, `分支机构登记证`, `营业执照`][index % 4],
    licenseNo: `JS-${String(index + 100).padStart(6, '0')}`,
    validStart: `202${index % 5}-01-01`,
    validEnd: `${2026 + (index % 4)}-12-31`,
    licenseFile: `资质证照-${index + 100}.pdf`,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 业务编号补齐（XY-年月-流水-校验位）
stampBizCode(mockCreditBasics, 'credit')

// 创建人 ID：种子只记了上传人姓名，按用户档案对齐（到期待办派给创建人；种子负责人留空）
alignPersonIdsByName(mockCreditLicenses, [['creatorId', 'uploader']])

// 证照类型字典项的引用数 = 用到该类型或其下级类型的证照条数
registerDictItemUsageCounter(
  LICENSE_TYPE_DICT,
  (item) => {
    const codes = getLicenseTypeSelfAndDescendantCodes(item.itemCode)
    return mockCreditLicenses.filter((l) => codes.has(l.licenseType)).length
  },
  '条证照'
)

// 到期待办扫描读取证照原始数据（函数体内取值，模块顶层不访问）；主体名称按编号实时取
bindLicenseExpirySource(() =>
  mockCreditLicenses.map((l) => ({ ...l, subjectName: subjectNameOf(l.subjectId) }))
)

/** 负责人姓名按 ownerId 实时取档案（人员改名后跟随）；档案查不到时用保存时的姓名兜底 */
function ownerNameOf(l) {
  return l.ownerId ? getUserNameByIdMock(l.ownerId) || l.ownerName || '' : ''
}

/** 证照对外形态：类型编码派生显示名称，审计日志与列表都显示名称而非编码 */
function withLicenseTypeName(l) {
  return { ...l, licenseTypeName: getLicenseTypePathName(l.licenseType) }
}

/**
 * 校验证照类型编码：必须是证照类型字典里的启用项
 * 编辑时类型未变则放行，避免类型被停用后旧证照连其他字段都改不了
 */
function assertLicenseType(code, unchangedFrom) {
  if (!code) throw new Error('请选择证照类型')
  if (code === unchangedFrom) return
  const item = getLicenseTypeItem(code)
  if (!item) throw new Error('证照类型不存在，请重新选择')
  if (item.status !== 1) throw new Error(`证照类型「${item.itemName}」已停用，请重新选择`)
}

// 证照必填项（与表单编排同口径；证照类型由 assertLicenseType 单独校验）
const LICENSE_REQUIRED = [
  ['licenseName', '请输入证照名称'],
  ['licenseNo', '请输入证照编号'],
  ['issuer', '请输入发证机关'],
  ['subjectId', '请选择归属主体'],
  ['issueDate', '请选择发证日期'],
  ['validStart', '请选择有效期起始'],
  ['validEnd', '请选择有效期截止'],
  ['licenseFile', '请上传证照扫描件']
]

/** 证照必填校验（校验合并后的完整记录），归属主体必须是存在的投标主体，有效期截止不早于起始 */
function assertLicenseFields(l) {
  LICENSE_REQUIRED.forEach(([key, msg]) => {
    if (l[key] === null || l[key] === undefined || String(l[key]).trim() === '')
      throw new Error(msg)
  })
  if (!mockCreditBasics.some((b) => b.id === Number(l.subjectId)))
    throw new Error('归属主体不存在，请重新选择')
  // 只比日期部分（YYYY-MM-DD 可直接按字符串比较）；截止早于起始会让状态直接判为「已过期」
  if (String(l.validEnd).slice(0, 10) < String(l.validStart).slice(0, 10))
    throw new Error('有效期截止不能早于有效期起始')
}

/**
 * 解析证照负责人：为空存 null（只派创建人）；非空须为启用人员，姓名按档案取，不采信前端回传的姓名
 * @param ownerId 提交的负责人编号
 */
function resolveLicenseOwner(ownerId) {
  if (ownerId === null || ownerId === undefined || ownerId === '') return { id: null, name: '' }
  assertOwnerIdFormat(ownerId)
  return { id: Number(ownerId), name: assertActiveUser(ownerId, '负责人') }
}

/**
 * 负责人编号格式校验：只认正整数（number 或纯数字串）
 * Number(true)、Number([12])、'0x0C' 之类都会被转成看似合法的编号，新增、编辑共用同一口径
 * @param ownerId 非空的负责人编号
 */
function assertOwnerIdFormat(ownerId) {
  const valid =
    (typeof ownerId === 'number' && Number.isInteger(ownerId) && ownerId > 0) ||
    (typeof ownerId === 'string' && /^[1-9]\d*$/.test(ownerId))
  if (!valid) throw new Error('负责人编号格式不正确')
}

/**
 * 编辑时处理负责人：没变就从补丁里去掉（沿用原值，原负责人已停用也保留）；
 * 换人时校验新负责人已启用，并按档案补上姓名，审计日志记「负责人：旧 → 新」
 * @param patch 编辑补丁（就地修改）
 * @param current 改动前的证照
 */
function applyLicenseOwnerPatch(patch, current) {
  const empty = (v) => v === null || v === undefined || v === ''
  // 先校验格式再比较：否则 true、'0x01' 会被 Number() 判成「没变」而绕过校验
  if (!empty(patch.ownerId)) assertOwnerIdFormat(patch.ownerId)
  const unchanged = empty(patch.ownerId)
    ? empty(current.ownerId)
    : Number(patch.ownerId) === Number(current.ownerId)
  if (unchanged) {
    delete patch.ownerId
    return
  }
  const owner = resolveLicenseOwner(patch.ownerId)
  patch.ownerId = owner.id
  patch.ownerName = owner.name
}

/** 审计用快照：证照类型记名称，日志里不出现编码；负责人记「姓名（工号）」 */
function licenseAuditView(l) {
  // 只转换已有的键：编辑 diff 只遍历提交的键，凭空补出 licenseType 会多记一条「改为空」
  let view = 'licenseType' in l ? { ...l, licenseType: getLicenseTypePathName(l.licenseType) } : l
  // 负责人带工号：两人同名时换负责人，日志也能看出换了人（认人按档案编号，不按姓名）
  if ('ownerName' in view && view.ownerId) {
    const code = getUserCodeByIdMock(view.ownerId)
    if (code) view = { ...view, ownerName: `${view.ownerName}（${code}）` }
  }
  return view
}

let nextBasicId = 105
let nextLicenseId = 116

// 通用分页
function paginate(list, params = {}) {
  const { page = 1, pageSize = 20 } = params || {}
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 投标主体下拉选项（= 企业基础信息列表） */
export function getSubjectOptionsMock() {
  return mockCreditBasics.map((b) => ({ id: b.id, name: b.companyName }))
}

/** 归属主体名称：按编号实时取投标主体名称（主体改名后跟随，主体不存在为空） */
function subjectNameOf(subjectId) {
  return mockCreditBasics.find((b) => b.id === Number(subjectId))?.companyName || ''
}

/** 文本搜索统一口径：去首尾空格、忽略大小写 */
function textHit(value, keyword) {
  const kw = String(keyword ?? '')
    .trim()
    .toLowerCase()
  return (
    !kw ||
    String(value ?? '')
      .toLowerCase()
      .includes(kw)
  )
}

/** 统一社会信用代码查重口径：去掉全部空白并转大写（小写 x 与大写 X 视为同一代码） */
const normalizeCreditCode = (code) =>
  String(code ?? '')
    .replace(/\s+/g, '')
    .toUpperCase()

/** 分支机构子表校验（与页面同口径）：公司名称、所属省份必填 */
function assertBranches(branches) {
  if (branches === undefined) return
  if (!Array.isArray(branches)) throw new Error('分支机构数据格式不正确')
  const invalid = branches.some(
    (b) => !String(b?.companyName ?? '').trim() || !String(b?.province ?? '').trim()
  )
  if (invalid) throw new Error('请完善分支机构的公司名称与所属省份')
}

// 投标主体必填与长度（与表单编排 credit_basic 同口径）：[键, 必填提示, 最小长度, 最大长度, 长度提示]
const BASIC_RULES = [
  // 公司名称沿用表单通用提示，长度不足与超长分两条提示
  ['companyName', '请填写公司名称', 2, 100, ['至少2个字符', '至多100个字符']],
  ['creditCode', '请输入统一社会信用代码', 18, 18, '统一社会信用代码须为 18 位'],
  ['legalPerson', '请输入法定代表人', 0, 50, '法定代表人不能超过 50 个字'],
  ['registerAddress', '请输入注册地址', 0, 200, '注册地址不能超过 200 个字'],
  ['businessScope', '请输入经营范围', 0, 2000, '经营范围不能超过 2000 个字'],
  ['licenseFile', '请上传营业执照', 0, 0, '']
]

/** 投标主体必填与长度校验（校验合并后的完整记录）；信用代码按查重同一口径去空白后计位数 */
function assertBasicFields(b) {
  BASIC_RULES.forEach(([key, requiredMsg, min, max, lengthMsg]) => {
    const text =
      key === 'creditCode' ? normalizeCreditCode(b?.[key]) : String(b?.[key] ?? '').trim()
    if (!text) throw new Error(requiredMsg)
    if (!max) return
    // 长度提示可为单条，或 [不足提示, 超长提示] 两条
    const [shortMsg, longMsg] = Array.isArray(lengthMsg) ? lengthMsg : [lengthMsg, lengthMsg]
    if (text.length < min) throw new Error(shortMsg)
    if (text.length > max) throw new Error(longMsg)
  })
}

// ==================== 企业基础信息 ====================
export function getBasicListMock(params = {}) {
  let list = [...mockCreditBasics]
  // 关键词同时匹配信用档案编号与企业名称（页面为单一搜索框，不额外拆分筛选项；去首尾空格、忽略大小写）
  const kw = params?.companyName
  if (String(kw ?? '').trim())
    list = list.filter((b) => matchBizCode(b.code, kw) || textHit(b.companyName, kw))
  return paginate(list, params)
}
export function addBasicMock(data) {
  assertBasicFields(data)
  assertBranches(data?.branches)
  const code = normalizeCreditCode(data?.creditCode)
  if (code && mockCreditBasics.some((b) => normalizeCreditCode(b.creditCode) === code))
    throw new Error('该统一社会信用代码已存在')
  const basicId = nextBasicId++
  const createdAt = now()
  const item = {
    ...data,
    id: basicId,
    code: nextBizCode('credit', basicId, createdAt),
    createTime: createdAt,
    updateTime: createdAt
  }
  mockCreditBasics.push(item)
  recordAudit({
    entityType: CREDIT_ENTITY.basic,
    entityId: item.id,
    entityName: item.companyName,
    action: 'create',
    summary: `新增企业基础信息「${item.companyName}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: item
  })
  return item
}
export function updateBasicMock(id, data) {
  const i = mockCreditBasics.findIndex((b) => b.id === id)
  if (i === -1) throw new Error('企业基础信息不存在')
  // 必填按合并后的记录校验：未提交的字段沿用原值
  assertBasicFields({ ...mockCreditBasics[i], ...data })
  assertBranches(data?.branches)
  // 编辑同样查重（排除自身），与新增同一归一口径；未提交该字段时不查
  const code = normalizeCreditCode(data?.creditCode)
  if (
    code &&
    mockCreditBasics.some((b) => b.id !== id && normalizeCreditCode(b.creditCode) === code)
  )
    throw new Error('该统一社会信用代码已存在')
  const before = { ...mockCreditBasics[i] }
  mockCreditBasics[i] = { ...mockCreditBasics[i], ...data, updateTime: now() }
  recordUpdate(CREDIT_ENTITY.basic, id, mockCreditBasics[i].companyName, before, data)
  return mockCreditBasics[i]
}
/** 删除企业基础信息（投标主体）：已被资质证照引用时禁止删除 */
export function deleteBasicMock(id) {
  const i = mockCreditBasics.findIndex((b) => b.id === id)
  if (i === -1) throw new Error('企业基础信息不存在')
  const refCount = mockCreditLicenses.filter((l) => Number(l.subjectId) === Number(id)).length
  if (refCount) throw new Error(`该投标主体已被 ${refCount} 条资质证照引用，不能删除`)
  const removed = mockCreditBasics[i]
  mockCreditBasics.splice(i, 1)
  recordAudit({
    entityType: CREDIT_ENTITY.basic,
    entityId: id,
    entityName: removed.companyName,
    action: 'delete',
    summary: `删除企业基础信息「${removed.companyName}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: removed
  })
  return true
}

// ==================== 资质证照（状态按有效期自动判定）====================
function calcLicenseStatus(validEnd) {
  if (!validEnd) return '有效'
  // 仅两态，只比日期不看时分：截止日当天仍有效，次日起为「已过期」。
  // 不能用 new Date('YYYY-MM-DD') 比 Date.now()——它按 UTC 零点解析，北京时间截止日当天 8 点后就判成过期
  return String(validEnd).slice(0, 10) < todayDate() ? '已过期' : '有效'
}
export function getLicenseListMock(params = {}) {
  // 证照状态不落库，读取时按有效期截止自动判定
  let list = mockCreditLicenses.map((l) => ({
    ...l,
    // 归属主体名称按编号实时取，主体改名后跟随
    subjectName: subjectNameOf(l.subjectId),
    // 历史种子无最后更新人时回退为上传人，避免详情页展示为空
    updater: l.updater || l.uploader,
    licenseStatus: calcLicenseStatus(l.validEnd)
  }))
  if (params?.subjectId) list = list.filter((l) => l.subjectId === Number(params.subjectId))
  // 证照类型按编码匹配：选一级大类匹配其下全部细类，选到细类只匹配自身
  if (params?.licenseType) {
    const codes = getLicenseTypeSelfAndDescendantCodes(String(params.licenseType))
    list = list.filter((l) => codes.has(l.licenseType))
  }
  // 归属主体编号只对当页记录派生：subjectId 指向投标主体（本模块 mockCreditBasics，
  // 下拉同源 getSubjectOptionsMock），按它反查信用档案编号。
  // 曾误查合同主体档案——两表 id 不同号段（合同主体为 7 位外部主键），永远查不到致整列空白。
  // 非快照：编号由纯函数派生且生成后不可改，反查恒等于现值
  const paged = paginate(list, params)
  paged.list = paged.list.map((l) => ({
    ...withLicenseTypeName(l),
    subjectCode: mockCreditBasics.find((b) => b.id === Number(l.subjectId))?.code || '',
    ownerName: ownerNameOf(l),
    // 下载权限按当前用户借阅状态读取时派生（借阅状态/期限随时变化，不落种子）；预览不受限
    canDownload: canAccessLicense(l.id)
  }))
  return paged
}
/** 各投标主体证照统计：遍历全部主体（无证照计 0），状态口径与列表同一个 calcLicenseStatus */
export function getLicenseSubjectStatsMock() {
  return mockCreditBasics.map((b) => {
    const own = mockCreditLicenses.filter((l) => Number(l.subjectId) === b.id)
    return {
      subjectId: b.id,
      subjectName: b.companyName,
      total: own.length,
      expired: own.filter((l) => calcLicenseStatus(l.validEnd) === '已过期').length
    }
  })
}
/**
 * 新增证照：创建人取前端传入的当前登录人（到期待办派给他），缺省落超级管理员
 * 派生字段（licenseTypeName/licenseStatus/canDownload 等）不落库
 */
export function addLicenseMock(data) {
  const {
    licenseTypeName,
    licenseStatus,
    subjectCode,
    canDownload,
    creatorId,
    creatorName,
    ownerName,
    ...rest
  } = data || {}
  assertLicenseType(rest.licenseType)
  assertLicenseFields(rest)
  const owner = resolveLicenseOwner(rest.ownerId)
  const actor = loginUser()
  const item = {
    ...rest,
    // 主体名称由服务端按编号取，不采用前端传来的名称
    subjectName: subjectNameOf(rest.subjectId),
    id: nextLicenseId++,
    creatorId: actor.id,
    uploader: actor.name,
    ownerId: owner.id,
    ownerName: owner.name,
    updater: actor.name,
    createTime: now(),
    updateTime: now()
  }
  mockCreditLicenses.push(item)
  recordAudit({
    entityType: CREDIT_ENTITY.license,
    entityId: item.id,
    entityName: item.licenseName,
    action: 'create',
    summary: `新增资质证照「${item.licenseName}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: licenseAuditView(item)
  })
  // 新证照可能已在提醒窗口内，立即扫描
  scanLicenseExpiryMock()
  return withLicenseTypeName(item)
}
/** 编辑证照：创建人不随编辑改变；截止日或类型变了导致待办过期就关闭，仍在窗口内会按新截止日派 */
export function updateLicenseMock(id, data) {
  const i = mockCreditLicenses.findIndex((l) => l.id === id)
  if (i === -1) throw new Error('证照不存在')
  const {
    id: _id,
    licenseTypeName,
    licenseStatus,
    subjectCode,
    canDownload,
    creatorId,
    creatorName,
    uploader,
    ownerName,
    ...patch
  } = data || {}
  const current = mockCreditLicenses[i]
  if ('licenseType' in patch) assertLicenseType(patch.licenseType, current.licenseType)
  if ('ownerId' in patch) applyLicenseOwnerPatch(patch, current)
  // 必填按合并后的记录校验：未提交的字段沿用原值
  assertLicenseFields({ ...current, ...patch })
  // 主体名称由服务端按编号取，不采用前端传来的名称
  if ('subjectId' in patch) patch.subjectName = subjectNameOf(patch.subjectId)
  else delete patch.subjectName
  const before = { ...current }
  // 最后更新人取登录人
  mockCreditLicenses[i] = { ...current, ...patch, updater: loginUser().name, updateTime: now() }
  recordUpdate(
    CREDIT_ENTITY.license,
    id,
    mockCreditLicenses[i].licenseName,
    // 改动前的主体名称也按编号实时取：主体改名后记录里存的是旧名，
    // 否则没改归属主体保存也会记一条「归属主体：旧名 → 新名」伪改动
    licenseAuditView({ ...before, subjectName: subjectNameOf(before.subjectId) }),
    licenseAuditView(patch)
  )
  // 仍在窗口内才保留当前创建人、负责人同截止日的待办（换了负责人时旧负责人的待办随之关闭）；
  // 改了类型落到窗口外（或类型不提醒）全部关闭
  const saved = mockCreditLicenses[i]
  closeLicenseExpiryRemindersMock(id, isLicenseInExpiryWindow(saved) ? saved : undefined)
  scanLicenseExpiryMock()
  return withLicenseTypeName(mockCreditLicenses[i])
}
export function deleteLicenseMock(id) {
  const i = mockCreditLicenses.findIndex((l) => l.id === id)
  if (i === -1) throw new Error('证照不存在')
  const removed = mockCreditLicenses[i]
  mockCreditLicenses.splice(i, 1)
  recordAudit({
    entityType: CREDIT_ENTITY.license,
    entityId: id,
    entityName: removed.licenseName,
    action: 'delete',
    summary: `删除资质证照「${removed.licenseName}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: licenseAuditView(removed)
  })
  // 证照没了，未处理的到期待办一并关闭
  closeLicenseExpiryRemindersMock(id)
  // 待审批的借阅申请一并作废：审批通过后已无文件可下载，审批中心不能再处理
  voidPendingLicenseBorrowsMock(id)
  return true
}
/** 证照详情（工作台到期待办「查看详情」用），口径与列表行一致 */
export function getLicenseDetailMock(id) {
  const l = mockCreditLicenses.find((x) => x.id === Number(id))
  if (!l) throw new Error('证照不存在')
  return {
    ...withLicenseTypeName(l),
    subjectName: subjectNameOf(l.subjectId),
    updater: l.updater || l.uploader,
    licenseStatus: calcLicenseStatus(l.validEnd),
    subjectCode: mockCreditBasics.find((b) => b.id === Number(l.subjectId))?.code || '',
    ownerName: ownerNameOf(l),
    canDownload: canAccessLicense(l.id)
  }
}

// ==================== 操作日志基线登记 ====================
// 企业基础信息无创建人字段，落「超级管理员」（资信档案由管理员统一建档）
registerAuditBaseline('creditBasic', {
  records: () => mockCreditBasics,
  id: (c) => c.id,
  name: (c) => c.companyName,
  time: (c) => c.createTime,
  fallbackOperator: '超级管理员',
  summary: (c, name) => `新增企业基础信息「${name}」`
})

registerAuditBaseline('creditLicense', {
  // 新增快照里的证照类型显示名称（存的是编码）
  records: () => mockCreditLicenses.map(licenseAuditView),
  id: (l) => l.id,
  name: (l) => l.licenseName,
  operator: (l) => l.uploader,
  time: (l) => l.createTime,
  summary: (l, name) => `新增资质证照「${name}」`
})
