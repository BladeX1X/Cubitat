import type { AdminSection } from '../../modules/admin/core/types'

export type AdminNavigationGroup = {
  label: string
  sections: ReadonlyArray<{ id: AdminSection; label: string }>
}

type AdminSectionNavigationProps = {
  groups: ReadonlyArray<AdminNavigationGroup>
  activeSection: AdminSection
  onSelect: (section: AdminSection) => void
}

export function AdminSectionNavigation({ groups, activeSection, onSelect }: AdminSectionNavigationProps) {
  const activeGroup = groups.find((group) => group.sections.some(({ id }) => id === activeSection)) ?? groups[0]
  if (!activeGroup) return null

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm sm:p-4">
      <nav aria-label="Grupos de moderación" className="flex flex-wrap gap-2 border-b border-neutral-100 pb-3">
        {groups.map((group) => (
          <button
            key={group.label}
            type="button"
            aria-pressed={activeGroup.label === group.label}
            onClick={() => onSelect(group.sections[0].id)}
            className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
              activeGroup.label === group.label
                ? 'bg-[#035f53] text-white'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            {group.label}
          </button>
        ))}
      </nav>
      <nav aria-label={`Secciones de ${activeGroup.label}`} className="flex flex-wrap gap-2 pt-3">
        {activeGroup.sections.map((section) => (
          <button
            key={section.id}
            type="button"
            aria-current={activeSection === section.id ? 'page' : undefined}
            onClick={() => onSelect(section.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
              activeSection === section.id
                ? 'bg-emerald-50 text-[#035f53] ring-1 ring-emerald-200'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
            }`}
          >
            {section.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
