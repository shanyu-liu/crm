/**
 * 业务模块路由（二级页，自带返回栏）
 * 详情页按 id 重新挂载：同一路由切换记录（如上下级客户互跳）时不残留上一条的数据与状态
 */
import Keyed from './Keyed'
import ClueDetail from '@/pages/clue/ClueDetail'
import ClueForm from '@/pages/clue/ClueForm'
import ClueConvert from '@/pages/clue/ClueConvert'
import OpportunityDetail from '@/pages/opportunity/OpportunityDetail'
import OpportunityForm from '@/pages/opportunity/OpportunityForm'
import CustomerDetail from '@/pages/customer/CustomerDetail'
import CustomerForm from '@/pages/customer/CustomerForm'
import VisitDetail from '@/pages/visit/VisitDetail'
import VisitForm from '@/pages/visit/VisitForm'
import GlobalSearch from '@/pages/search/GlobalSearch'
import ListSearch from '@/pages/search/ListSearch'
import TaskList from '@/pages/workbench/TaskList'


// 列表入口已收进底部页签（/leads、/customers），这里只放详情、表单、搜索等二级页
export const moduleRoutes = [
  // 全局搜索 / 写跟进选对象
  { path: '/search', element: <GlobalSearch /> },
  // 列表页搜索（线索 / 商机 / 客户 / 拜访 / 公海 / 分配共用）
  { path: '/list-search', element: <ListSearch /> },
  // 工作台提醒完整列表
  { path: '/tasks', element: <TaskList /> },
  // 客户拜访
  { path: '/visit/new', element: <VisitForm /> },
  { path: '/visit/:id', element: <Keyed Component={VisitDetail} /> },
  { path: '/visit/:id/edit', element: <Keyed Component={VisitForm} /> },
  // 客户档案
  { path: '/customer/new', element: <CustomerForm /> },
  { path: '/customer/:id', element: <Keyed Component={CustomerDetail} /> },
  { path: '/customer/:id/edit', element: <Keyed Component={CustomerForm} /> },
  // 商机
  { path: '/opportunity/new', element: <OpportunityForm /> },
  { path: '/opportunity/:id', element: <Keyed Component={OpportunityDetail} /> },
  { path: '/opportunity/:id/edit', element: <Keyed Component={OpportunityForm} /> },
  // 线索
  { path: '/clue/new', element: <ClueForm /> },
  { path: '/clue/:id', element: <Keyed Component={ClueDetail} /> },
  { path: '/clue/:id/edit', element: <Keyed Component={ClueForm} /> },
  { path: '/clue/:id/convert', element: <Keyed Component={ClueConvert} /> }
]
