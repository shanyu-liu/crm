# CRM平台详细设计说明书 - 项目说明

## 📄 文档信息

**文档名称：** CRM平台详细设计说明书  
**文档版本：** V1.1  
**文档路径：** `docs/02-架构与设计/20260706-CRM平台-详细设计说明书-V1.1.md`  
**完成日期：** 2026-07-06  
**文档状态：** ✅ 已完成（P0问题已修复）

---

## 📊 文档概览

### 文档结构

```
一、文档信息
二、引言
    2.1 编写目的
    2.2 设计依据
    2.3 全局约定
三、模块详细设计
    3.1 权限管理详细设计
    3.2 客户管理详细设计
    3.3 商机管理详细设计
    3.4 招投标管理详细设计
    3.5 合同管理详细设计
    3.6 爬虫服务详细设计
    3.7 任务调度详细设计
四、数据库物理设计
    4.1 数据表汇总
    4.2 核心表详细设计
    4.3 数据表关系图
五、API详细设计
    5.1 接口汇总
    5.2 核心接口设计
    5.3 接口规范总结
六、安全设计
七、可追溯矩阵
```

### 文档统计

| 指标 | 数据 |
|------|------|
| 总字数 | 约 35,000 字 |
| 章节数 | 7 章 |
| 模块数 | 7 个 |
| 数据表 | 20 张 |
| 核心接口 | 9 个（详细设计） |
| 图表数 | 25 个（7类图 + 17时序图 + 1ER图） |

---

## ✅ 版本历史

### V1.1（2026-07-06）- 当前版本

**修复内容：**
1. ✅ 补全必备字段（created_by、updated_by）
2. ✅ 统一数据类型（INT → BIGINT）
3. ✅ 统一枚举字段（VARCHAR → TINYINT）
4. ✅ 优化索引设计（移除低区分度复合索引）
5. ✅ 统一响应格式（分页结构）
6. ✅ 修正表数量描述（20张表）
7. ✅ 补充命名规范说明（数据库 snake_case，API camelCase）
8. ✅ 字段长度优化（crawler_keywords 扩展至 500）

**审查结果：** 通过设计审查，所有 P0 级问题已修复

### V1.0（2026-07-03）

**初始内容：**
- 基于《CRM平台概要设计说明书V1.0》编制
- 基于《CRM平台SRS需求规格说明书V1.1》编制
- 包含7个模块的详细设计
- 包含数据库、API、安全设计和可追溯矩阵

---

## 🎯 使用指南

### 开发人员

**查看文档：**
```bash
cd F:/Crm/docs/02-架构与设计
# 使用 Markdown 编辑器打开
code 20260706-CRM平台-详细设计说明书-V1.1.md
```

**实现建议：**
1. 先阅读"二、引言"了解全局约定
2. 按模块阅读"三、模块详细设计"
3. 参考"四、数据库物理设计"创建数据表
4. 参考"五、API详细设计"实现接口
5. 实施"六、安全设计"的安全措施

### 项目经理

**追溯需求：**
- 查看"七、可追溯矩阵"确认设计覆盖所有需求
- 每个设计元素都可追溯到 HLD 或 SRS

**质量检查：**
- 所有核心表包含必备字段（id, created_at, updated_at, created_by, updated_by）
- 所有接口遵循统一响应格式
- 所有状态机定义完整

### 测试人员

**测试用例设计：**
- 参考"七、可追溯矩阵"的测试用例映射
- 每个测试用例对应一个设计元素
- 重点测试异常处理场景

---

## 📈 图表说明

### 图表位置

所有图表保存在 `docs/images/` 目录：
- **源文件（XML）**：`docs/images/src/`
- **渲染文件（PNG）**：`docs/images/`

### 图表清单

**类图（7个）：**
- lld-permission-class.png - 权限管理
- lld-customer-class.png - 客户管理
- lld-opportunity-class.png - 商机管理
- lld-bidding-class.png - 招投标管理
- lld-contract-class.png - 合同管理
- lld-crawler-class.png - 爬虫服务
- lld-scheduler-class.png - 任务调度

**时序图（17个）：**
- 权限与客户：permission-assign, customer-create, visit-execute
- 商机管理：opportunity-audit, opportunity-assign, opportunity-follow
- 招投标：bidding-create, bidding-ocr, bidding-material, bidding-cost, bidding-result
- 合同管理：contract-create, contract-approval, contract-renew, contract-expiry
- 支撑服务：crawler-execute, scheduler-execute

**ER图（1个）：**
- lld-physical-er.png - 数据库物理模型

### 图表生成状态

查看生成进度：
```bash
cat docs/images/TODO-diagrams.md
```

如需重新生成某个图表，使用 diagram-generator 技能。

---

## 🔧 技术规范

### 数据库规范

- **命名**：表名 snake_case 复数，字段名 snake_case
- **主键**：BIGINT AUTO_INCREMENT
- **必备字段**：id, created_at, updated_at, created_by, updated_by
- **外键索引**：所有外键字段必须建索引
- **枚举字段**：使用 TINYINT，不使用 VARCHAR

### API规范

- **命名**：响应字段使用 camelCase
- **路径**：RESTful 风格，资源复数形式
- **响应格式**：统一使用 ApiResponse<T> 或 PageResponse<T>
- **错误码**：按模块分段（权限 10001-10099，客户 20001-20099，商机 30001-30099，等）
- **鉴权**：所有接口需标注权限码

### 代码规范

- **字段映射**：数据库 snake_case → API camelCase，由 ORM 自动映射
- **事务控制**：写操作涉及多表时必须使用事务
- **异常处理**：业务异常返回统一错误码和消息

---

## 📚 相关文档

| 文档 | 路径 | 用途 |
|------|------|------|
| SRS需求规格说明书 | `docs/01-需求与规划/20260701-CRM平台-SRS需求规格说明书-V1.1.md` | 需求来源 |
| 概要设计说明书 | `docs/02-架构与设计/20260703-CRM平台-概要设计说明书-V1.0.md` | 架构来源 |
| 数据库规范 | `.claude/agentpm-knowledge/phase3-development/database.md` | 数据库设计规范 |
| 后端规范 | `.claude/agentpm-knowledge/phase3-development/backend.md` | 后端开发规范 |
| 安全规范 | `.claude/agentpm-knowledge/conventions/security.md` | 安全设计规范 |

---

## 🚀 下一步工作

### 立即可用

当前版本（V1.1）已修复所有 P0 级问题，**可直接作为编码实现的依据**。

### 可选优化（开发阶段）

1. **补充完整 DDL**：补充其余 17 张表的完整 DDL
2. **补充接口清单**：补充其余 51 个接口的详细设计
3. **优化接口路径**：部分接口路径可优化为更符合 RESTful 风格

### 持续改进

根据实际开发反馈，持续迭代优化设计文档。

---

## 📞 联系方式

**技术支持：** 查阅相关规范文档  
**问题反馈：** 在开发过程中发现设计问题时，及时更新文档

---

**文档生成工具：** lld-design 技能  
**生成时间：** 2026-07-06  
**审查状态：** ✅ 已通过设计审查（P0问题已修复）
