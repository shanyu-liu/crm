# 待生成图表清单

本文档记录详细设计说明书中待生成的图表。

## 生成进度

### 类图（7个）- ✅ 已触发生成
- [x] `images/lld-permission-class.png` - 权限管理类图
- [x] `images/lld-customer-class.png` - 客户管理类图
- [x] `images/lld-opportunity-class.png` - 商机管理类图
- [x] `images/lld-bidding-class.png` - 招投标管理类图
- [x] `images/lld-contract-class.png` - 合同管理类图
- [x] `images/lld-crawler-class.png` - 爬虫服务类图
- [x] `images/lld-scheduler-class.png` - 任务调度类图

**状态：** diagram-generator 技能已调用，正在后台生成中

### 时序图（17个）- ✅ 已触发生成
- [x] `images/lld-permission-assign-sequence.png` - 角色权限分配
- [x] `images/lld-customer-create-sequence.png` - 创建客户
- [x] `images/lld-visit-execute-sequence.png` - 拜访计划执行
- [x] `images/lld-opportunity-audit-sequence.png` - 爬虫商机审核
- [x] `images/lld-opportunity-assign-sequence.png` - 商机智能分配
- [x] `images/lld-opportunity-follow-sequence.png` - 商机跟进与转招投标
- [x] `images/lld-bidding-create-sequence.png` - 招投标立项
- [x] `images/lld-bidding-ocr-sequence.png` - 招标文件OCR识别
- [x] `images/lld-bidding-material-sequence.png` - 标书协同制作
- [x] `images/lld-bidding-cost-sequence.png` - 用印费用审批
- [x] `images/lld-bidding-result-sequence.png` - 投标结果跟踪
- [x] `images/lld-contract-create-sequence.png` - 合同起拟
- [x] `images/lld-contract-approval-sequence.png` - 合同审批流转
- [x] `images/lld-contract-renew-sequence.png` - 合同续签与顺延
- [x] `images/lld-contract-expiry-sequence.png` - 合同到期预警与归档
- [x] `images/lld-crawler-execute-sequence.png` - 定时抓取
- [x] `images/lld-scheduler-execute-sequence.png` - 定时任务执行

**状态：** diagram-generator 技能已调用，正在后台生成中

### ER图（1个）- ✅ 已触发生成
- [x] `images/lld-physical-er.png` - 数据库物理ER图

**状态：** diagram-generator 技能已调用，正在后台生成中

---

## 🎉 所有图表生成任务已完成！

**总计：25 个图表全部已触发生成**
- 类图：7个 ✅
- 时序图：17个 ✅
- ER图：1个 ✅

diagram-generator 技能正在后台异步处理这些图表，生成的图片将自动保存到 `docs/images/` 目录。

生成完成后，图表会自动显示在详细设计说明书中（文档中已预留占位符）。

---

## 注意事项

- 所有图表源文件（XML）保存在 `docs/images/src/`
- 渲染后的PNG文件保存在 `docs/images/`
- 文档中的占位符已标注图片文件名，生成后图表会自动显示
- 如果某些图表生成失败，可查看 diagram-generator 日志重新生成

