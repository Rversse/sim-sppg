import {
  createElement,
  Suspense,
  type ComponentType,
  type ReactElement
} from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/app/AppLayout'
import { lazyPages } from '@/app/lazy-pages'
import { ProtectedRoute } from '@/features/auth/protected-route'
import { RoleRoute } from '@/features/auth/role-route'

const {
  LoginPage,
  UnauthorizedPage,
  DashboardPage,
  KitchenPage,
  DisbursementAccountsPage,
  VehiclePage,
  SupplierPage,
  BankPage,
  ReportsPage,
  SalaryCalculationPage,
  MakerImportPage,
  MakerPencairanPage,
  RealImportPage,
  KpmReportPage,
  DefaultRoute
} = lazyPages
const pageFallback = createElement(
  'div',
  {
    className: 'app-page-loading',
    role: 'status',
    'aria-live': 'polite',
    'aria-label': 'Memuat halaman'
  },
  createElement('div', { className: 'app-page-loading-bar' }),
  createElement('div', {
    className: 'app-page-loading-bar app-page-loading-bar--short'
  }),
  createElement('div', { className: 'app-page-loading-card-grid' })
)
function pageElement(Component: ComponentType): ReactElement {
  return createElement(
    Suspense,
    { fallback: pageFallback },
    createElement(Component)
  )
}

export const router = createBrowserRouter(
  [
    { path: '/login', element: pageElement(LoginPage) },
    { path: '/unauthorized', element: pageElement(UnauthorizedPage) },
    {
      element: <ProtectedRoute />,
      children: [
        {
          path: '/',
          element: <AppLayout />,
          children: [
            { index: true, element: pageElement(DefaultRoute) },
            {
              element: <RoleRoute permission="dashboard.view" />,
              children: [
                { path: 'dashboard', element: pageElement(DashboardPage) }
              ]
            },
            {
              element: <RoleRoute permission="kitchen.view" />,
              children: [
                { path: 'master/kitchen', element: pageElement(KitchenPage) }
              ]
            },
            {
              element: <RoleRoute permission="disbursement-accounts.view" />,
              children: [
                { path: 'master/disbursement-accounts', element: pageElement(DisbursementAccountsPage) }
              ]
            },
            {
              element: <RoleRoute permission="vehicle.view" />,
              children: [
                { path: 'master/vehicle', element: pageElement(VehiclePage) }
              ]
            },
            {
              element: <RoleRoute permission="supplier.view" />,
              children: [
                { path: 'master/supplier', element: pageElement(SupplierPage) }
              ]
            },
            {
              element: <RoleRoute permission="bank.view" />,
              children: [{ path: 'bank', element: pageElement(BankPage) }]
            },
            {
              element: <RoleRoute permission="reports.view" />,
              children: [{ path: 'reports', element: pageElement(ReportsPage) }]
            },
            {
              element: <RoleRoute permission="salary-calculation.view" />,
              children: [{ path: 'salary-calculation', element: pageElement(SalaryCalculationPage) }]
            },
            {
              element: <RoleRoute permission="maker-import.view" />,
              children: [{ path: 'maker-import', element: pageElement(MakerImportPage) }]
            },
            {
              element: <RoleRoute permission="maker-pencairan.view" />,
              children: [{ path: 'maker-pencairan/*', element: pageElement(MakerPencairanPage) }]
            },
            {
              element: <RoleRoute permission="real-import.view" />,
              children: [{ path: 'real-import', element: pageElement(RealImportPage) }]
            },
            {
              element: <RoleRoute permission="kpm-history.view" />,
              children: [{ path: 'kpm-history', element: <Navigate to="/kpm-report" replace /> }]
            },
            {
              element: <RoleRoute permission="kpm-history.view" />,
              children: [{ path: 'kpm-report', element: pageElement(KpmReportPage) }]
            },
          ]
        }
      ]
    },
    { path: '*', element: <Navigate to="/" replace /> }
  ],
  { basename: '/sim-sppg/' }
)
