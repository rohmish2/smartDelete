import React from 'react';
import { colors } from '../styles/colors';
import { useAppStore, Page } from '../store';

const navItems: { label: string; page: Page }[] = [
  { label: 'Scanner', page: 'scanner' },
  { label: 'Duplicates', page: 'duplicates' },
  { label: 'Clusters', page: 'clusters' },
  { label: 'Auto-Delete', page: 'auto-delete' },
  { label: 'Analytics', page: 'analytics' },
];

export default function Sidebar() {
  const activePage = useAppStore((s) => s.activePage);
  const setActivePage = useAppStore((s) => s.setActivePage);

  return (
    <aside style={{
      width: 155,
      flexShrink: 0,
      background: colors.sidebar,
      display: 'flex',
      flexDirection: 'column',
      gap: '0.6rem',
      padding: '0.75rem 0.6rem',
    }}>
      {navItems.map((item) => {
        const isActive = activePage === item.page;
        return (
          <button
            key={item.page}
            onClick={() => setActivePage(item.page)}
            style={{
              background: isActive ? colors.accent : '#ffffff',
              color: isActive ? '#ffffff' : '#000000',
              borderRadius: 8,
              fontSize: '0.875rem',
              fontFamily: "'Share', system-ui, sans-serif",
              textAlign: 'left',
              padding: '0.5rem 0.75rem',
              width: '100%',
              border: 'none',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => {
              if (!isActive) e.currentTarget.style.background = colors.panelBg;
            }}
            onMouseLeave={(e) => {
              if (!isActive) e.currentTarget.style.background = '#ffffff';
            }}
          >
            {item.label}
          </button>
        );
      })}
    </aside>
  );
}
