/**
 * 全国省市行政区划数据（省 → 市两级）
 * 用于按地域分配等场景的级联选择，支持选到省或省下的市。
 * value 采用行政区名称，与后端存储口径保持一致。
 */
export interface RegionNode {
  value: string
  label: string
  children?: RegionNode[]
  // 兼容 ElCascader 的 CascaderOption 索引签名
  [key: string]: unknown
}

export const CHINA_REGIONS: RegionNode[] = [
  { value: '北京市', label: '北京市' },
  { value: '天津市', label: '天津市' },
  { value: '上海市', label: '上海市' },
  { value: '重庆市', label: '重庆市' },
  {
    value: '河北省',
    label: '河北省',
    children: [
      '石家庄市',
      '唐山市',
      '秦皇岛市',
      '邯郸市',
      '邢台市',
      '保定市',
      '张家口市',
      '承德市',
      '沧州市',
      '廊坊市',
      '衡水市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '山西省',
    label: '山西省',
    children: [
      '太原市',
      '大同市',
      '阳泉市',
      '长治市',
      '晋城市',
      '朔州市',
      '晋中市',
      '运城市',
      '忻州市',
      '临汾市',
      '吕梁市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '内蒙古自治区',
    label: '内蒙古自治区',
    children: [
      '呼和浩特市',
      '包头市',
      '乌海市',
      '赤峰市',
      '通辽市',
      '鄂尔多斯市',
      '呼伦贝尔市',
      '巴彦淖尔市',
      '乌兰察布市',
      '兴安盟',
      '锡林郭勒盟',
      '阿拉善盟'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '辽宁省',
    label: '辽宁省',
    children: [
      '沈阳市',
      '大连市',
      '鞍山市',
      '抚顺市',
      '本溪市',
      '丹东市',
      '锦州市',
      '营口市',
      '阜新市',
      '辽阳市',
      '盘锦市',
      '铁岭市',
      '朝阳市',
      '葫芦岛市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '吉林省',
    label: '吉林省',
    children: [
      '长春市',
      '吉林市',
      '四平市',
      '辽源市',
      '通化市',
      '白山市',
      '松原市',
      '白城市',
      '延边朝鲜族自治州'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '黑龙江省',
    label: '黑龙江省',
    children: [
      '哈尔滨市',
      '齐齐哈尔市',
      '鸡西市',
      '鹤岗市',
      '双鸭山市',
      '大庆市',
      '伊春市',
      '佳木斯市',
      '七台河市',
      '牡丹江市',
      '黑河市',
      '绥化市',
      '大兴安岭地区'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '江苏省',
    label: '江苏省',
    children: [
      '南京市',
      '无锡市',
      '徐州市',
      '常州市',
      '苏州市',
      '南通市',
      '连云港市',
      '淮安市',
      '盐城市',
      '扬州市',
      '镇江市',
      '泰州市',
      '宿迁市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '浙江省',
    label: '浙江省',
    children: [
      '杭州市',
      '宁波市',
      '温州市',
      '嘉兴市',
      '湖州市',
      '绍兴市',
      '金华市',
      '衢州市',
      '舟山市',
      '台州市',
      '丽水市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '安徽省',
    label: '安徽省',
    children: [
      '合肥市',
      '芜湖市',
      '蚌埠市',
      '淮南市',
      '马鞍山市',
      '淮北市',
      '铜陵市',
      '安庆市',
      '黄山市',
      '滁州市',
      '阜阳市',
      '宿州市',
      '六安市',
      '亳州市',
      '池州市',
      '宣城市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '福建省',
    label: '福建省',
    children: [
      '福州市',
      '厦门市',
      '莆田市',
      '三明市',
      '泉州市',
      '漳州市',
      '南平市',
      '龙岩市',
      '宁德市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '江西省',
    label: '江西省',
    children: [
      '南昌市',
      '景德镇市',
      '萍乡市',
      '九江市',
      '新余市',
      '鹰潭市',
      '赣州市',
      '吉安市',
      '宜春市',
      '抚州市',
      '上饶市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '山东省',
    label: '山东省',
    children: [
      '济南市',
      '青岛市',
      '淄博市',
      '枣庄市',
      '东营市',
      '烟台市',
      '潍坊市',
      '济宁市',
      '泰安市',
      '威海市',
      '日照市',
      '临沂市',
      '德州市',
      '聊城市',
      '滨州市',
      '菏泽市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '河南省',
    label: '河南省',
    children: [
      '郑州市',
      '开封市',
      '洛阳市',
      '平顶山市',
      '安阳市',
      '鹤壁市',
      '新乡市',
      '焦作市',
      '濮阳市',
      '许昌市',
      '漯河市',
      '三门峡市',
      '南阳市',
      '商丘市',
      '信阳市',
      '周口市',
      '驻马店市',
      '济源市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '湖北省',
    label: '湖北省',
    children: [
      '武汉市',
      '黄石市',
      '十堰市',
      '宜昌市',
      '襄阳市',
      '鄂州市',
      '荆门市',
      '孝感市',
      '荆州市',
      '黄冈市',
      '咸宁市',
      '随州市',
      '恩施土家族苗族自治州',
      '仙桃市',
      '潜江市',
      '天门市',
      '神农架林区'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '湖南省',
    label: '湖南省',
    children: [
      '长沙市',
      '株洲市',
      '湘潭市',
      '衡阳市',
      '邵阳市',
      '岳阳市',
      '常德市',
      '张家界市',
      '益阳市',
      '郴州市',
      '永州市',
      '怀化市',
      '娄底市',
      '湘西土家族苗族自治州'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '广东省',
    label: '广东省',
    children: [
      '广州市',
      '韶关市',
      '深圳市',
      '珠海市',
      '汕头市',
      '佛山市',
      '江门市',
      '湛江市',
      '茂名市',
      '肇庆市',
      '惠州市',
      '梅州市',
      '汕尾市',
      '河源市',
      '阳江市',
      '清远市',
      '东莞市',
      '中山市',
      '潮州市',
      '揭阳市',
      '云浮市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '广西壮族自治区',
    label: '广西壮族自治区',
    children: [
      '南宁市',
      '柳州市',
      '桂林市',
      '梧州市',
      '北海市',
      '防城港市',
      '钦州市',
      '贵港市',
      '玉林市',
      '百色市',
      '贺州市',
      '河池市',
      '来宾市',
      '崇左市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '海南省',
    label: '海南省',
    children: [
      '海口市',
      '三亚市',
      '三沙市',
      '儋州市',
      '五指山市',
      '琼海市',
      '文昌市',
      '万宁市',
      '东方市',
      '定安县',
      '屯昌县',
      '澄迈县',
      '临高县',
      '白沙黎族自治县',
      '昌江黎族自治县',
      '乐东黎族自治县',
      '陵水黎族自治县',
      '保亭黎族苗族自治县',
      '琼中黎族苗族自治县'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '四川省',
    label: '四川省',
    children: [
      '成都市',
      '自贡市',
      '攀枝花市',
      '泸州市',
      '德阳市',
      '绵阳市',
      '广元市',
      '遂宁市',
      '内江市',
      '乐山市',
      '南充市',
      '眉山市',
      '宜宾市',
      '广安市',
      '达州市',
      '雅安市',
      '巴中市',
      '资阳市',
      '阿坝藏族羌族自治州',
      '甘孜藏族自治州',
      '凉山彝族自治州'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '贵州省',
    label: '贵州省',
    children: [
      '贵阳市',
      '六盘水市',
      '遵义市',
      '安顺市',
      '毕节市',
      '铜仁市',
      '黔西南布依族苗族自治州',
      '黔东南苗族侗族自治州',
      '黔南布依族苗族自治州'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '云南省',
    label: '云南省',
    children: [
      '昆明市',
      '曲靖市',
      '玉溪市',
      '保山市',
      '昭通市',
      '丽江市',
      '普洱市',
      '临沧市',
      '楚雄彝族自治州',
      '红河哈尼族彝族自治州',
      '文山壮族苗族自治州',
      '西双版纳傣族自治州',
      '大理白族自治州',
      '德宏傣族景颇族自治州',
      '怒江傈僳族自治州',
      '迪庆藏族自治州'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '西藏自治区',
    label: '西藏自治区',
    children: ['拉萨市', '日喀则市', '昌都市', '林芝市', '山南市', '那曲市', '阿里地区'].map(
      (c) => ({ value: c, label: c })
    )
  },
  {
    value: '陕西省',
    label: '陕西省',
    children: [
      '西安市',
      '铜川市',
      '宝鸡市',
      '咸阳市',
      '渭南市',
      '延安市',
      '汉中市',
      '榆林市',
      '安康市',
      '商洛市'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '甘肃省',
    label: '甘肃省',
    children: [
      '兰州市',
      '嘉峪关市',
      '金昌市',
      '白银市',
      '天水市',
      '武威市',
      '张掖市',
      '平凉市',
      '酒泉市',
      '庆阳市',
      '定西市',
      '陇南市',
      '临夏回族自治州',
      '甘南藏族自治州'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '青海省',
    label: '青海省',
    children: [
      '西宁市',
      '海东市',
      '海北藏族自治州',
      '黄南藏族自治州',
      '海南藏族自治州',
      '果洛藏族自治州',
      '玉树藏族自治州',
      '海西蒙古族藏族自治州'
    ].map((c) => ({ value: c, label: c }))
  },
  {
    value: '宁夏回族自治区',
    label: '宁夏回族自治区',
    children: ['银川市', '石嘴山市', '吴忠市', '固原市', '中卫市'].map((c) => ({
      value: c,
      label: c
    }))
  },
  {
    value: '新疆维吾尔自治区',
    label: '新疆维吾尔自治区',
    children: [
      '乌鲁木齐市',
      '克拉玛依市',
      '吐鲁番市',
      '哈密市',
      '昌吉回族自治州',
      '博尔塔拉蒙古自治州',
      '巴音郭楞蒙古自治州',
      '阿克苏地区',
      '克孜勒苏柯尔克孜自治州',
      '喀什地区',
      '和田地区',
      '伊犁哈萨克自治州',
      '塔城地区',
      '阿勒泰地区',
      '石河子市',
      '阿拉尔市',
      '图木舒克市',
      '五家渠市',
      '北屯市',
      '铁门关市',
      '双河市',
      '可克达拉市',
      '昆玉市',
      '胡杨河市'
    ].map((c) => ({ value: c, label: c }))
  },
  { value: '台湾省', label: '台湾省' },
  { value: '香港特别行政区', label: '香港特别行政区' },
  { value: '澳门特别行政区', label: '澳门特别行政区' }
]

/**
 * 将级联选择的路径转为可读文本，如 ['广东省','广州市'] → '广东省 / 广州市'
 * @param path 省市路径数组
 */
export function formatRegionPath(path: string[]): string {
  return (path || []).filter(Boolean).join(' / ')
}

/**
 * 地区显示文本：省市数组显示为「省/市」，旧数据中的文本原样显示，空值显示「-」
 * @param value 省市数组或旧地区文本
 */
export function formatRegionText(value: unknown): string {
  if (Array.isArray(value)) return value.filter(Boolean).join('/') || '-'
  return typeof value === 'string' && value.trim() ? value : '-'
}

/**
 * 校验省市路径：须为 1-2 级，省存在于省市数据，市属于该省
 * @param path 省市路径数组
 * @returns 合法返回空串，否则返回错误原因（不含字段名前缀）
 */
export function regionPathError(path: unknown): string {
  if (!Array.isArray(path) || path.length === 0) return ''
  if (path.length > 2) return '层级超过两级'
  const province = CHINA_REGIONS.find((p) => p.value === path[0])
  if (!province) return `省份「${path[0]}」不存在`
  if (path.length === 2 && !(province.children || []).some((c) => c.value === path[1])) {
    return `「${path[1]}」不属于${province.value}`
  }
  return ''
}

/**
 * 把存量地区文本解析为省市路径（如「江苏省南京市」「江苏省/南京市」「北京市朝阳区」）
 * 按省市数据逐级前缀匹配：只保留省、市两级，区县等更细的部分丢弃（直辖市只保留省级）；
 * 省份对不上时返回空数组，宁可留空也不存错地区
 * @param value 地区文本或省市数组
 */
export function parseRegionPath(value: unknown): string[] {
  if (Array.isArray(value)) {
    const arr = value.map(String).filter(Boolean)
    if (!regionPathError(arr)) return arr
    // 市不合法但省合法时退回只保留省，保证「只选省命中全省」不漏掉这条记录
    return CHINA_REGIONS.some((p) => p.value === arr[0]) ? [arr[0]] : []
  }
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) return []
  // 有分隔符时逐段匹配；无分隔符时整串按名称前缀匹配
  const parts = text.split(/[\s/、,，-]+/).filter(Boolean)
  const province = CHINA_REGIONS.find((p) => parts[0].startsWith(p.value))
  if (!province) return []
  const rest = parts.length > 1 ? parts[1] : parts[0].slice(province.value.length)
  const city = (province.children || []).find((c) => rest.startsWith(c.value))
  return city ? [province.value, city.value] : [province.value]
}

/**
 * 省市筛选匹配：筛选路径是记录地区路径的前缀即命中
 * 只选省时命中该省下全部记录（含未细化到市的），选到市时精确到市；未选（空）视为不限
 * 筛选值兼容数组与「省/市」文本（GET 参数序列化后可能变成字符串）
 * @param target 记录的地区（省市数组或存量地区文本，按 parseRegionPath 解析）
 * @param filter 筛选条件的省市路径
 */
export function matchRegionPath(target: unknown, filter: unknown): boolean {
  const want = Array.isArray(filter)
    ? filter.map(String).filter(Boolean)
    : typeof filter === 'string'
      ? filter
          .split('/')
          .map((s) => s.trim())
          .filter(Boolean)
      : []
  if (!want.length) return true
  const have = parseRegionPath(target)
  return want.every((v, i) => have[i] === v)
}
