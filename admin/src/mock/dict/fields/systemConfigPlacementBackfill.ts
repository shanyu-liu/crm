/**
 * 一码一名拆分 · 补定义（system_config）：以下位置此前没有本位置定义，只能按编码降级借用别处定义。
 * 现补上本位置定义，属性复制自原借用定义（列表列只复制 fieldType/status），页面渲染与数据键不变。
 * 必须排在聚合表末尾（见 dictionary.ts 注释），不改变任何既有位置的降级命中。
 */
import { loc } from '../placementCatalog'
import { backfillDef as bf } from './placementBackfillDef'

const sysDictDictItemList = loc('system_config', 'sys_dict', 'dict_item_list')
const sysCrawlerCrawlerList = loc('system_config', 'sys_crawler', 'crawler_list')
const sysContractSubjectSubjectList = loc('system_config', 'sys_contract_subject', 'subject_list')

export const systemConfigPlacementBackfillFields = [
  bf(84366, sysDictDictItemList, 'id', 'ID', 'text'),
  bf(84367, sysDictDictItemList, 'orderNum', '排序', 'number'),
  bf(84368, sysDictDictItemList, 'itemCode', '字典项编码', 'text'),
  bf(84369, sysDictDictItemList, 'itemName', '字典项名称', 'text'),
  bf(84370, sysDictDictItemList, 'parentItemName', '上级字典项', 'text'),
  bf(84371, sysDictDictItemList, 'dictItemStatus', '状态', 'select', { dataKey: 'status' }),
  bf(84372, sysDictDictItemList, 'referenced', '是否被引用', 'select'),
  bf(84373, sysDictDictItemList, 'createTime', '创建时间', 'datetime'),
  bf(84374, sysDictDictItemList, 'updateTime', '更新时间', 'datetime'),
  bf(84375, sysCrawlerCrawlerList, 'crawlerCode', '平台编号', 'input', { dataKey: 'code' }),
  bf(84376, sysCrawlerCrawlerList, 'crawlerCustomerUnit', '客户单位', 'text', { dataKey: 'name' }),
  bf(84377, sysCrawlerCrawlerList, 'customerGrade', '客户等级', 'select'),
  bf(84378, sysCrawlerCrawlerList, 'url', '平台URL', 'text'),
  bf(84379, sysCrawlerCrawlerList, 'keywords', '抓取关键词', 'text'),
  bf(84380, sysCrawlerCrawlerList, 'frequency', '抓取频率', 'select'),
  bf(84381, sysCrawlerCrawlerList, 'crawlTimes', '抓取时间', 'text'),
  bf(84382, sysCrawlerCrawlerList, 'account', '登录账号', 'text'),
  bf(84383, sysCrawlerCrawlerList, 'password', '登录密码', 'text'),
  bf(84384, sysCrawlerCrawlerList, 'crawlerStatus', '状态', 'select', { dataKey: 'status' }),
  bf(84385, sysCrawlerCrawlerList, 'clueCount', '线索数', 'text'),
  bf(84386, sysCrawlerCrawlerList, 'createTime', '创建时间', 'datetime'),
  bf(84387, sysCrawlerCrawlerList, 'updateTime', '更新时间', 'datetime'),
  bf(84388, sysContractSubjectSubjectList, 'contractSubjectCode', '合同主体编号', 'input', {
    dataKey: 'code'
  }),
  bf(84389, sysContractSubjectSubjectList, 'subjectName', '合同主体', 'text'),
  bf(84390, sysContractSubjectSubjectList, 'registerPlace', '注册地', 'text'),
  bf(84391, sysContractSubjectSubjectList, 'dataCode', '数据项代码', 'text'),
  bf(84392, sysContractSubjectSubjectList, 'subjectStatus', '启用状态', 'select', {
    dataKey: 'status'
  }),
  bf(84393, sysContractSubjectSubjectList, 'financeCode', '财务编码', 'text'),
  bf(84394, sysContractSubjectSubjectList, 'subjectRemark', '备注', 'textarea', {
    dataKey: 'remark'
  }),
  bf(84395, sysContractSubjectSubjectList, 'extAttr', '扩展属性', 'text'),
  bf(84396, sysContractSubjectSubjectList, 'creatorName', '创建人', 'text'),
  bf(84397, sysContractSubjectSubjectList, 'createTime', '创建时间', 'datetime'),
  bf(84398, sysContractSubjectSubjectList, 'updaterName', '修改人', 'text'),
  bf(84399, sysContractSubjectSubjectList, 'updateTime', '更新时间', 'datetime')
]
