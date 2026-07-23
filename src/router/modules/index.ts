import { AppRouteRecord } from '@/types/router'
import { organizationTemplateRoutes } from './organization-template'
import { permissionTemplateRoutes } from './permission-template'
import { customerRoutes } from './customer'
import { opportunityRoutes } from './opportunity'
import { biddingRoutes } from './bidding'
import { contractRoutes } from './contract'
import { workbenchRoutes } from './workbench'
import { systemConfigRoutes } from './system-config'
export const routeModules: AppRouteRecord[] = [
  workbenchRoutes,
  opportunityRoutes,
  biddingRoutes,
  contractRoutes,
  customerRoutes,
  systemConfigRoutes,
  organizationTemplateRoutes,
  permissionTemplateRoutes
]
