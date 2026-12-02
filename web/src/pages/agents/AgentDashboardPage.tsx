import type { User } from '@supabase/supabase-js'
import { Button } from '../../shared/ui/button'
import { AccountLayout } from '../account/AccountLayout'
import { useAgentDashboard } from '../../modules/agents/hooks/useAgentDashboard'
import { AgentGrowthPanel } from '../../modules/agents/components/AgentGrowthPanel'
import { useSEO } from '../../shared/hooks/useSEO'

const isAgentGrowthPanelEnabled = import.meta.env.VITE_PHASE3_UI_ENABLED === 'true'

export type AgentDashboardPageProps = {
  user: User
  onNavigateAccount?: () => void
  onNavigateFavorites?: () => void
  onNavigateMyProperties?: () => void
  onNavigateMyServices?: () => void
  onNavigateMyMaterials?: () => void
  onNavigateAgentDashboard?: () => void
  onEditProperty?: (propertyId: string) => void
  onSelectProperty?: (propertyId: string) => void
}

export function AgentDashboardPage({
  user,
  onNavigateAccount,
  onNavigateFavorites,
  onNavigateMyProperties,
  onNavigateMyServices,
  onNavigateMyMaterials,
  onNavigateAgentDashboard,
}: AgentDashboardPageProps) {
  useSEO({
    title: 'Panel de Agente | Cubitat',
    description: 'Comparte tu enlace para invitar nuevos usuarios a Cubitat.',
  })

  const dashboard = useAgentDashboard(user.id)

  if (!dashboard.loading && dashboard.loadError) {
    return (
      <div role="alert" className="mx-auto max-w-xl p-8 text-center">
        <p>No se pudo cargar el panel de agente.</p>
        <Button className="mt-4" onClick={dashboard.retry}>Reintentar</Button>
      </div>
    )
  }

  if (dashboard.refreshError && dashboard.isVerifiedAgent && isAgentGrowthPanelEnabled) {
    return (
      <AccountLayout
        active="agent-dashboard"
        userRole={dashboard.userRole || 'agent'}
        onNavigateAccount={onNavigateAccount || (() => {})}
        onNavigateFavorites={onNavigateFavorites || (() => {})}
        onNavigateMyProperties={onNavigateMyProperties || (() => {})}
        onNavigateMyServices={onNavigateMyServices}
        onNavigateMyMaterials={onNavigateMyMaterials}
        onNavigateAgentDashboard={onNavigateAgentDashboard || (() => {})}
      >
        <section role="status" className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-6">
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">No se pudo confirmar el acceso con el servidor. Mostramos tus últimos datos guardados; puedes volver a intentarlo.</p>
          <Button variant="outline" onClick={dashboard.retry}>Reintentar verificación</Button>
          <AgentGrowthPanel key={user.id} userId={user.id} />
        </section>
      </AccountLayout>
    )
  }

  if (!dashboard.loading && !dashboard.isVerifiedAgent) {
    return (
      <div role="alert" className="mx-auto max-w-xl p-8 text-center">
        <p>Para acceder al Panel de Agente necesitas el rol de agente o administrador y tener la verificación KYC aprobada.</p>
        <Button className="mt-4" onClick={onNavigateAccount}>Revisar mi cuenta</Button>
      </div>
    )
  }

  return (
    <AccountLayout
      active="agent-dashboard"
      userRole={dashboard.userRole || 'agent'}
      onNavigateAccount={onNavigateAccount || (() => {})}
      onNavigateFavorites={onNavigateFavorites || (() => {})}
      onNavigateMyProperties={onNavigateMyProperties || (() => {})}
      onNavigateMyServices={onNavigateMyServices}
      onNavigateMyMaterials={onNavigateMyMaterials}
      onNavigateAgentDashboard={onNavigateAgentDashboard || (() => {})}
    >
      {dashboard.loading ? <div role="status" className="mx-auto mt-8 max-w-5xl rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-600">Comprobando el acceso al Panel de Agente…</div> : null}
      {!dashboard.loading && dashboard.isVerifiedAgent && isAgentGrowthPanelEnabled ? <AgentGrowthPanel key={user.id} userId={user.id} /> : null}
    </AccountLayout>
  )
}
