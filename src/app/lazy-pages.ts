import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

type PageModule<T extends ComponentType = ComponentType> = Record<string, T>
function lazyNamed<T extends ComponentType>(
  loader: () => Promise<PageModule<T>>,
  exportName: string
): LazyExoticComponent<T> {
  return lazy(async () => {
    const module = await loader()
    const component = module[exportName]
    if (!component)
      throw new Error(`Page export "${exportName}" tidak ditemukan.`)
    return { default: component }
  })
}

const pageLoaders = {
  '/dashboard': () => import('@/pages/DashboardPage'),
  '/master/kitchen': () => import('@/pages/KitchenPage'),
  '/master/disbursement-accounts': () => import('@/pages/DisbursementAccountsPage'),
  '/master/vehicle': () => import('@/pages/VehiclePage'),
  '/master/supplier': () => import('@/pages/SupplierPage'),
  '/bank': () => import('@/pages/BankPage'),
  '/reports': () => import('@/pages/ReportsPage'),
  '/salary-calculation': () => import('@/pages/SalaryCalculationPage'),
  '/maker-import': () => import('@/pages/MakerImportPage'),
  '/maker-pencairan': () => import('@/pages/MakerPencairanPage'),
  '/real-import': () => import('@/pages/RealImportPage'),
  '/kpm-report': () => import('@/pages/KpmReportPage')
} as const

type AppRoutePath = keyof typeof pageLoaders

const preloadedPages = new Set<AppRoutePath>()

export function preloadPage(path: string) {
  const route = path as AppRoutePath
  const loader = pageLoaders[route]

  if (!loader || preloadedPages.has(route)) return

  preloadedPages.add(route)

  void loader().catch(() => {
    preloadedPages.delete(route)
  })
}

export const lazyPages = {
  LoginPage: lazyNamed(() => import('@/pages/LoginPage'), 'LoginPage'),
  UnauthorizedPage: lazyNamed(
    () => import('@/pages/UnauthorizedPage'),
    'UnauthorizedPage'
  ),
  DashboardPage: lazyNamed(
    () => import('@/pages/DashboardPage'),
    'DashboardPage'
  ),
  KitchenPage: lazyNamed(() => import('@/pages/KitchenPage'), 'KitchenPage'),
  DisbursementAccountsPage: lazyNamed(() => import('@/pages/DisbursementAccountsPage'), 'DisbursementAccountsPage'),
  VehiclePage: lazyNamed(() => import('@/pages/VehiclePage'), 'VehiclePage'),
  SupplierPage: lazyNamed(() => import('@/pages/SupplierPage'), 'SupplierPage'),
  BankPage: lazyNamed(() => import('@/pages/BankPage'), 'BankPage'),
  ReportsPage: lazyNamed(() => import('@/pages/ReportsPage'), 'ReportsPage'),
  SalaryCalculationPage: lazyNamed(() => import('@/pages/SalaryCalculationPage'), 'SalaryCalculationPage'),
  MakerImportPage: lazyNamed(() => import('@/pages/MakerImportPage'), 'MakerImportPage'),
  MakerPencairanPage: lazyNamed(() => import('@/pages/MakerPencairanPage'), 'MakerPencairanPage'),
  RealImportPage: lazyNamed(() => import('@/pages/RealImportPage'), 'RealImportPage'),
  KpmReportPage: lazyNamed(() => import('@/pages/KpmReportPage'), 'KpmReportPage'),
  DefaultRoute: lazyNamed(() => import('@/pages/DefaultRoute'), 'DefaultRoute')
} as const
