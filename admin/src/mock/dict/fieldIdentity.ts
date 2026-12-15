/**
 * 已核实引用同一业务字段的种子定义。每组首项为主定义。
 * 用定义 ID 定位别名，避免把其他页面复用的 name、code、status 等键误纳入。
 */
const sharedDefinitions = [
  // 客户档案、客户选择及档案名称回显
  [
    103, 118, 122, 321, 1156, 382, 992, 1124, 84005, 84218, 84253, 84267, 84291, 84402, 84420,
    84438, 84452, 84473, 84053, 84589
  ],
  [
    114, 2306, 81101, 81102, 81103, 383, 84001, 84006, 84054, 84220, 84269, 84295, 84377, 84403,
    84421, 84439, 84522, 84543, 84564, 84576, 84590
  ],
  [113, 2307, 84280], // 客户经理
  [116, 384, 84293], // 上级客户
  [1205, 1515],
  [1206, 1516],
  [1207, 1517],
  [1208, 1518],
  [1209, 1519],
  [1210, 1520],
  [1211, 1521], // 交付参数带出客户非国企信息
  // 合同档案及归档、客户经营单元的合同回显
  [1230, 990, 84240, 84308, 84446, 84500, 84506, 84470],
  [1154, 991, 1231, 84073, 84241, 84307, 84447, 84501, 84472],
  [1262, 1236, 84243, 84449, 84504],
  [84450, 84995, 84996], // 归档状态（合同列表、客户详情关联合同、经营单元合同明细）
  [331, 2218, 2215, 1003], // 关联合同
  // 立项分配列表读取商机记录
  [121, 1123, 84052, 84229, 84401, 84419, 84437],
  [123, 1125, 2301, 84537, 84559, 84571, 84585, 84592],
  [124, 1126, 2302, 84538, 84560, 84572, 84586, 84593],
  [125, 1127],
  [127, 1134],
  [128, 1133, 84409, 84427],
  [1148, 1138],
  [1149, 1131, 84231, 84407, 84425, 84443],
  [82006, 1132, 84408, 84426],
  [1169, 2707, 84080, 84087, 84103], // 标书材料分类及其名称回显
  [131, 143, 102, 84272], // 客户关键人类别
  [340, 84108, 84164],
  [364, 84175],
  [346, 84172],
  [365, 84176], // 投标主体与分支机构各有自己的名称和地址
  [141, 150],
  [1219, 1229], // 关键人状态、经营单元状态
  [82391],
  [2305],
  [2308], // 客户、关键人、经营单元各自的审批状态
  // 客户关键人：列表列与关键人信息
  // 首项是组的主定义，决定字典页字段行的类型与主 id；沿用登记前的主定义（rel_keyperson 130–138），保证输出不变
  [130, 142], // name
  [132, 144], // department
  [133, 145], // title
  [134, 146], // phone
  [135, 147], // attitude
  [136, 148], // personality
  [137, 151], // hobby
  [138, 149], // birthday
  // 客户经营单元：列表列与基本信息
  [1212, 1221, 84507], // name
  [1213, 1223], // unitType
  [1215, 1224], // managerName
  [1217, 1225], // managerPhone
  // 合同起拟交付信息：两种交付模板
  [1053, 1079], // businessType
  [1057, 1083], // customerTaxRate
  [1058, 1084], // taxStandard
  [1059, 1085], // taxStandardOther
  [1060, 1086], // invoiceContent
  [1062, 1088], // mgmtFeeStandard
  [1063, 1090], // otherSettle
  [1064, 1092], // allowAdvance
  [1065, 1093], // maxAdvanceAmount
  [1067, 1095], // advancePeriod
  [1068, 1096], // advanceInterest
  [1071, 1091], // disabilityFund
  [1603, 1500], // disabilityFundRule
  [1073, 1101], // safetyAgreementMode
  [1074, 1102], // safetyHandling
  [1075, 1103], // safetyBearing
  [1076, 1104], // disputeAgreementMode
  [1078, 1106], // disputeBearing
  [1608, 1501], // tortAgreementMode
  [1609, 1502], // tortHandling
  [1610, 1503], // tortBearing
  [1611, 1504], // riskFundAccrue
  [1612, 1505], // riskFundMode
  [1613, 1506], // riskFundStandard
  [1614, 1507], // hasReserve
  [1615, 1508], // reserveBase
  [1616, 1509], // reserveRatio
  [1617, 1510], // contractChanges
  [1618, 1511], // legalOpinion
  [1619, 1512], // legalOpinionFile
  [1620, 1513], // legalExemptReason
  // 合同档案归档：归档记录与发起归档
  [993, 1004, 84475], // archivistName
  [995, 1005, 84476], // paperCount
  [1265, 1266, 84471], // archiveType
  [997, 84608, 84477], // archiveNo
  [998, 84609], // location
  [999, 84610], // remark
  [84604, 84611], // copyFlag
  [84605, 84612], // copyReason
  [84606, 84607], // attachments
  [1002, 84613], // archiveTime
  // 标书材料：材料信息与材料详情
  [1168, 2240, 84079, 84086, 84102], // materialName
  // 一码一名拆分第 0 批：补定义与跨位置同名字段新登记的组（首项为主定义）
  [84051, 84228, 84400, 84418, 84436], // opportunityCode
  [1130, 84233, 84406, 84424], // stage
  [84234, 84520, 84541, 84562, 84574, 84588], // clueCode
  [84237, 84527, 84547, 84568, 84581, 84596], // clueSource
  [1159, 84242, 84456, 84503], // contractAmount
  [2022, 84002, 84060, 84199, 84215, 84244], // biddingCode
  [320, 84003, 84245], // biddingProjectName
  [84020, 84222, 84247], // biddingOwnerName
  [323, 84016, 84156, 84248], // bidDeadline
  [84012, 84249], // bidResult
  [84055, 84252, 84266, 84292, 84405, 84423, 84442, 84453, 84474], // customerCode
  [84256, 84286], // visitCode
  [1184, 84257, 84287], // visitDate
  [84259, 84290], // visibility
  [386, 84260, 84296], // keyContact
  [1185, 84261, 84299], // visitMethod
  [389, 84262, 84300], // communication
  [101, 84255, 84268], // customerStatus
  [106, 84271], // taxNumber
  // industryLine：客户 108、商机 129、投标 330、立项分配 1129 为同一业务字段，跨页合并为一行；
  // 费用 2204 是只读 text（取关联项目行业线），仅同名，不入组，保留自己的字典行
  [108, 129, 330, 1129, 84019, 84035, 84254, 84273], // industryLine
  [107, 84274], // customerType
  [115, 84275], // customerSource
  [900, 84276, 84335], // departmentName
  [901, 84277, 84336], // departmentCode
  [84410, 84430, 84440], // opportunityOwnerName
  [1147, 84414, 84432], // nextFollowTime
  [1144, 84417], // voidReason
  [1153, 84448, 84502], // contractType
  [1155, 84451], // renewFlag
  [1160, 84457], // grossProfit
  [1161, 84460], // renewMode
  // deliveryCategory：合同 1163 与客户经营单元 1239 同为 select，按同一业务字段合并为一行
  [1163, 1239, 84309, 84461, 84508], // deliveryCategory
  [1164, 84462], // archiveOriginal
  [1263, 84463], // archiveScan
  [1248, 84466], // contractHandlerName
  [84007, 84219], // createType
  [1199, 84009, 84221], // bidType
  [1202, 84011], // originalContractCode
  [325, 84013], // projectType
  [326, 84014], // biddingRegion
  [327, 84015], // marketOwner
  [324, 84017, 84196], // openTime
  [328, 84018, 84157], // announceTime
  [84521, 84542, 84563, 84575], // customerUnitName
  [84531, 84550, 84577, 84597], // clueOwnerName
  [1136, 84026, 84059, 84198, 84216], // biddingName
  [2734, 84524, 84544], // customerUnitCode
  [119, 84525, 84545, 84566, 84579, 84591], // regionPath
  [120, 84526, 84546, 84567, 84580, 84595], // detail
  [2735, 84528, 84548], // sourceRef
  [2736, 84529, 84549], // validStatus
  [2303, 84539, 84561, 84573, 84587, 84594], // contactAddress
  [1237, 84306, 84505], // deliveryProjectName
  [1240, 84509], // deliveryProjectAmount
  [1242, 84511], // serviceHeadcount
  [1244, 84311, 84513], // deliveryProjectStatus
  [84314, 84322], // visitTodoContent
  [84315, 84323], // assignee
  [84316, 84324], // dueDate
  [84317, 84325], // visitTodoStatus
  [390, 84318, 84326], // feedback
  [355, 84094, 84115, 84185], // licenseName
  [356, 84095, 84117, 84187], // licenseNo
  [978, 84118, 84189, 84389], // subjectName
  [2709, 84082, 84147], // fileSize
  [84310, 84510] // managerName
] as const

const primaryByDefinition = new Map<number, number>()
for (const [primaryId, ...aliases] of sharedDefinitions) {
  primaryByDefinition.set(primaryId, primaryId)
  for (const id of aliases) primaryByDefinition.set(id, primaryId)
}

export function primaryDefinitionFor(id: number) {
  return primaryByDefinition.get(id)
}
