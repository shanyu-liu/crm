#!/bin/bash

# 详细设计说明书图表批量生成脚本
# 用途：快速生成所有25个图表
# 使用：在新的 Claude 会话中运行此脚本

PROJECT_ROOT="/f/Crm"
IMAGES_DIR="$PROJECT_ROOT/docs/images"
SRC_DIR="$IMAGES_DIR/src"

# 创建必要的目录
mkdir -p "$IMAGES_DIR"
mkdir -p "$SRC_DIR"

echo "=========================================="
echo "详细设计说明书 - 图表批量生成"
echo "=========================================="
echo "开始时间: $(date '+%Y-%m-%d %H:%M:%S')"
echo ""

# 记录需要生成的图表信息
cat > "$IMAGES_DIR/diagrams-to-generate.txt" << 'EOF'
# 详细设计说明书需要生成的图表清单
# 格式：类型|文件名|描述|关键内容

# 类图（7个）
类图|lld-permission-class.png|权限管理类图|RoleController,RoleService,RoleRepository,MenuController,MenuService,MenuRepository
类图|lld-customer-class.png|客户管理类图|CustomerController,CustomerService,CustomerRepository,VisitController,VisitService,VisitRepository
类图|lld-opportunity-class.png|商机管理类图|OpportunityController,OpportunityService,OpportunityCrawlerController,OpportunityCrawlerService,OpportunitySeaPoolController,OpportunityAssignService
类图|lld-bidding-class.png|招投标管理类图|BiddingController,BiddingService,BiddingDocumentController,BiddingDocumentService,BiddingMaterialController,BiddingMaterialService,BiddingCostController,BiddingCostService,BiddingResultController,BiddingResultService
类图|lld-contract-class.png|合同管理类图|ContractController,ContractService,OcrService
类图|lld-crawler-class.png|爬虫服务类图|CrawlerConfigService,CrawlerExecutionService,DataCleaningService,CrawlerLogService
类图|lld-scheduler-class.png|任务调度类图|SchedulerTaskService,TaskExecutor,ContractReminder,OpportunityGenerator,OpportunityOverdueChecker,VisitReminder

# 时序图（17个）
时序图|lld-permission-assign-sequence.png|角色权限分配流程|用户提交权限分配->验证角色存在性->开启事务->删除旧权限->批量插入新关联->提交事务->清除缓存
时序图|lld-customer-create-sequence.png|创建客户流程|用户提交创建请求->校验参数->检查信用代码唯一性->校验层级深度->加密敏感数据->插入客户记录
时序图|lld-visit-execute-sequence.png|拜访计划执行流程|创建拜访计划->检查时间冲突->验证权限->保存计划->实际拜访后更新->填写内容和结果->上传照片->更新状态
时序图|lld-opportunity-audit-sequence.png|爬虫商机审核流程|查询待审核商机->查看详情->标记有效->更新审核状态->更新stage为待跟进->触发自动分配->更新owner_id->发送通知
时序图|lld-opportunity-assign-sequence.png|商机智能分配流程|触发分配事件->读取分配规则->判断规则类型->轮流分配选择人员->按地域匹配->更新owner_id->发送通知
时序图|lld-opportunity-follow-sequence.png|商机跟进与转招投标流程|添加跟进记录->保存内容->更新阶段->更新下次跟进时间->提交成本测算->审批流程->转招投标->校验成本测算->创建招投标项目
时序图|lld-bidding-create-sequence.png|招投标立项流程|选择立项方式->商机转化读取信息->获取客户需求->独立新建填写信息->检测相似项目->创建项目->更新商机状态
时序图|lld-bidding-ocr-sequence.png|招标文件OCR识别流程|上传文件->保存文件->插入文件记录->OCR识别->提取关键信息->计算置信度->字段标色->返回结果
时序图|lld-bidding-material-sequence.png|标书协同制作流程|选择上传或复用->查询历史材料->复制文件->上传新材料->插入材料记录->拆分章节->创建任务->上传章节->锁定终稿
时序图|lld-bidding-cost-sequence.png|用印费用审批流程|填写费用申请->选择成本结转->创建费用记录->创建审批流程->部门经理审批->财务审批->总经理审批->更新状态->自动结转成本
时序图|lld-bidding-result-sequence.png|投标结果跟踪流程|项目开标->登记结果->填写中标信息->记录竞对信息->未中标填写归因->记录复盘->中标转合同->创建合同->更新项目状态
时序图|lld-contract-create-sequence.png|合同起拟流程|选择起拟方式->无合同手动填写->有合同上传文件->OCR识别->返回识别结果->批量导入Excel->校验数据->保存草稿
时序图|lld-contract-approval-sequence.png|合同审批流转流程|提交审批->校验状态->判断是否需要法务->更新状态为审批中->创建审批记录->通知审批人->审批通过流转->全部通过更新为已生效
时序图|lld-contract-renew-sequence.png|合同续签与顺延流程|选择续签方式->有合同续签填写信息->创建新合同->设置parent_contract_id->带入信息->提交审批->无合同顺延更新end_date->记录日志
时序图|lld-contract-expiry-sequence.png|合同到期预警与归档流程|定时扫描已生效合同->计算到期天数->差值小于预警天数->生成待办提醒->通知负责人->到期当天生成商机->创建续约商机->进入公海池->归档超期预警
时序图|lld-crawler-execute-sequence.png|定时抓取流程|定时触发->读取平台配置->模拟登录->解析列表页->字段映射清洗->去重检测->客户匹配->插入商机->记录日志->失败重试
时序图|lld-scheduler-execute-sequence.png|定时任务执行流程|按频率唤起任务->读取任务配置->调用业务逻辑类->合同到期提醒扫描->计算到期天数->生成待办->合同到期生成商机->创建商机->记录执行日志->失败重试

# ER图（1个）
ER图|lld-physical-er.png|数据库物理ER图|customers,opportunities,biddings,contracts及其关系
EOF

echo "✅ 图表清单已生成: $IMAGES_DIR/diagrams-to-generate.txt"
echo ""
echo "=========================================="
echo "使用说明"
echo "=========================================="
echo ""
echo "此脚本已创建图表生成清单。要生成图表，请："
echo ""
echo "方式1：使用 diagram-generator 技能（推荐）"
echo "----------------------------------------------"
echo "在 Claude Code 中运行 /diagram-generator 技能，"
echo "参考清单文件中的描述逐个生成图表。"
echo ""
echo "方式2：使用 Claude 对话生成"
echo "----------------------------------------------"
echo "1. 打开新的 Claude 会话"
echo "2. 说明要生成详细设计说明书的图表"
echo "3. 提供清单文件路径: $IMAGES_DIR/diagrams-to-generate.txt"
echo "4. Claude 会根据清单逐个生成图表"
echo ""
echo "方式3：手动使用 draw.io"
echo "----------------------------------------------"
echo "根据详细设计说明书中的描述，"
echo "使用 draw.io 手动绘制图表。"
echo ""
echo "=========================================="
echo "检查进度"
echo "=========================================="
echo ""
echo "随时运行此命令查看生成进度:"
echo "bash $IMAGES_DIR/check-progress.sh"
echo ""
echo "=========================================="

exit 0
