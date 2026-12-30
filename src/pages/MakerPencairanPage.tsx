import { lazy, Suspense } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import MakerWorkspace from '@/features/maker-pencairan/App'
import { useAuth } from '@/features/auth/use-auth'

import '@/features/maker-pencairan/styles/theme.css'
import '@/features/maker-pencairan/styles/components.css'
import '@/features/maker-pencairan/styles/forms.css'
import '@/features/maker-pencairan/styles/responsive.css'
import '@/features/maker-pencairan/styles/features/workspace.css'
import '@/features/maker-pencairan/styles/interaction-contract.css'
import '@/features/maker-pencairan/styles/typography.css'
import '@/features/maker-pencairan/styles/enterprise-modules.css'
import '@/features/maker-pencairan/styles/features/history.css'
import '@/features/maker-pencairan/styles/features/admin.css'
import '@/features/maker-pencairan/styles/features/date-range-picker.css'
import '@/features/maker-pencairan/styles/skeleton.css'

const AdminPanel = lazy(() => import('@/features/maker-pencairan/AdminPanel'))

type MakerView = 'workspace' | 'ops-real' | 'history' | 'admin'

export function MakerPencairanPage() {
  const { user, session } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedView = searchParams.get('view')
  const view: MakerView = requestedView === 'ops-real' || requestedView === 'history' || requestedView === 'admin'
    ? requestedView
    : 'workspace'
  const isAdmin = user?.role === 'admin'
  const token = session?.access_token

  if (!token || (user?.role !== 'admin' && user?.role !== 'accountant')) {
    return <Navigate to="/unauthorized" replace />
  }

  if (view === 'admin') {
    if (!isAdmin) return <Navigate to="/maker-pencairan?view=workspace" replace />
    return (
      <div className="mp-native-module mp-command-page-container mp-command-admin">
        <Suspense fallback={<div className="app-page-loading" role="status" aria-label="Memuat panel admin" />}>
          <AdminPanel token={token} />
        </Suspense>
      </div>
    )
  }

  return (
    <div className="mp-native-module mp-command-page-container mp-command-workspace">
      <MakerWorkspace
        fixedKitchen={!isAdmin}
        token={token}
        role={isAdmin ? 'admin' : 'accountant'}
        page={view}
        onNavigate={(nextView) => setSearchParams({ view: nextView })}
      />
    </div>
  )
}
