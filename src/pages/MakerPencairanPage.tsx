// Maker-Pencairan is rendered inside the SIM-SPPG application route.
// Keep its feature styles scoped to the Maker UI; the host app owns the document baseline.
import '../../maker-pencairan/src/styles/theme.css'
import '../../maker-pencairan/src/styles/components.css'
import '../../maker-pencairan/src/styles/forms.css'
import '../../maker-pencairan/src/styles/responsive.css'
import '../../maker-pencairan/src/styles/features/workspace.css'
import '../../maker-pencairan/src/styles/features/authentication.css'
import '../../maker-pencairan/src/styles/interaction-contract.css'
import '../../maker-pencairan/src/styles/typography.css'
import '../../maker-pencairan/src/styles/enterprise-modules.css'

import AuthApp from '../../maker-pencairan/src/AuthApp'
import { useAuth } from '@/features/auth/use-auth'

export function MakerPencairanPage() {
  const { session } = useAuth()
  return <AuthApp embedded centralAccessToken={session?.access_token} />
}
