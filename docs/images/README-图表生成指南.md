# 详细设计说明书图表生成指南

## 📊 图表概览

详细设计说明书共需要 **25 个图表**：
- **类图**：7 个
- **时序图**：17 个
- **ER图**：1 个

## 🚀 快速生成方法

### 方式1：使用生成脚本（推荐）

**步骤：**
```bash
cd /f/Crm/docs/images
bash generate-all-diagrams.sh
```

这会创建一个图表清单文件，包含所有需要生成的图表信息。

### 方式2：逐个使用 diagram-generator 技能

**在 Claude Code 中运行：**

```bash
# 示例：生成权限管理类图
/diagram-generator 类图 权限管理模块 RoleController RoleService RoleRepository MenuController MenuService MenuRepository 输出文件 images/lld-permission-class.png
```

**所有图表的生成命令参考：**

#### 类图（7个）

```bash
# 1. 权限管理
/diagram-generator 类图 权限管理模块 RoleController RoleService RoleRepository MenuController MenuService MenuRepository 输出文件 images/lld-permission-class.png

# 2. 客户管理
/diagram-generator 类图 客户管理模块 CustomerController CustomerService CustomerRepository VisitController VisitService VisitRepository 输出文件 images/lld-customer-class.png

# 3. 商机管理
/diagram-generator 类图 商机管理模块 OpportunityController OpportunityService OpportunityCrawlerController OpportunityCrawlerService OpportunitySeaPoolController OpportunityAssignService 输出文件 images/lld-opportunity-class.png

# 4. 招投标管理
/diagram-generator 类图 招投标管理模块 BiddingController BiddingService BiddingDocumentController BiddingDocumentService BiddingMaterialController BiddingMaterialService BiddingCostController BiddingCostService BiddingResultController BiddingResultService 输出文件 images/lld-bidding-class.png

# 5. 合同管理
/diagram-generator 类图 合同管理模块 ContractController ContractService OcrService 输出文件 images/lld-contract-class.png

# 6. 爬虫服务
/diagram-generator 类图 爬虫服务模块 CrawlerConfigService CrawlerExecutionService DataCleaningService CrawlerLogService 输出文件 images/lld-crawler-class.png

# 7. 任务调度
/diagram-generator 类图 任务调度模块 SchedulerTaskService TaskExecutor ContractReminder OpportunityGenerator OpportunityOverdueChecker VisitReminder 输出文件 images/lld-scheduler-class.png
```

#### 时序图（17个）

参考 `diagrams-to-generate.txt` 文件中的详细描述。

#### ER图（1个）

```bash
/diagram-generator ER图 CRM数据库物理模型 包含20张表及其关系 输出文件 images/lld-physical-er.png
```

### 方式3：手动使用 draw.io 绘制

1. 打开 https://app.diagrams.net/
2. 参考详细设计说明书中的描述绘制图表
3. 导出为 PNG 格式
4. 保存到 `docs/images/` 目录

## 📋 图表清单

完整的图表清单保存在：
```
docs/images/diagrams-to-generate.txt
```

## 🔍 检查进度

随时运行以下命令查看生成进度：
```bash
bash docs/images/check-progress.sh
```

## 📝 图表位置

- **源文件（XML）**：`docs/images/src/`
- **输出文件（PNG）**：`docs/images/`

## 💡 注意事项

1. **文档已完整**：即使没有图表，详细设计说明书的文字内容也已经可以指导开发
2. **图表是辅助**：图表主要用于快速理解，核心设计信息都在文字描述中
3. **分批生成**：可以根据需要优先生成最重要的图表（如类图和核心时序图）
4. **手动绘制**：如果自动生成遇到问题，可以手动绘制关键图表

## 🎯 优先级建议

如果无法一次生成所有图表，建议优先生成：

**P0（必须）：**
- ER图（1个）- 理解数据结构
- 核心类图（3个）- 商机、招投标、合同

**P1（重要）：**
- 核心时序图（5个）- 商机审核、招投标立项、合同审批、爬虫抓取、任务调度

**P2（建议）：**
- 其他类图和时序图

---

**生成日期：** 2026-07-06  
**对应文档：** 20260706-CRM平台-详细设计说明书-V1.1.md
