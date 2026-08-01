export type EditorTab = 'filters' | 'text' | 'audio' | 'viral'

interface SidebarProps {
  active: EditorTab
  onChange: (tab: EditorTab) => void
  disabled?: boolean
}

const TABS: { id: EditorTab; label: string; icon: string }[] = [
  { id: 'filters', label: 'Filters', icon: '◐' },
  { id: 'text', label: 'Text', icon: 'T' },
  { id: 'audio', label: 'Audio', icon: '♪' },
  { id: 'viral', label: 'Effects', icon: '✨' },
]

export function Sidebar({ active, onChange, disabled }: SidebarProps) {
  return (
    <nav className="sidebar">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={active === tab.id ? 'sidebar-tab active' : 'sidebar-tab'}
          onClick={() => onChange(tab.id)}
          disabled={disabled}
        >
          <span className="sidebar-icon">{tab.icon}</span>
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  )
}
