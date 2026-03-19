import React from 'react';
import { colors } from '../styles/colors';

interface RuleRowProps {
  id: string;
  category: string;
  delayDays: number;
  isActive: boolean;
  onToggle: (id: string, active: boolean) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function RuleRow({ id, category, delayDays, isActive, onToggle, onEdit, onDelete }: RuleRowProps) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      padding: '0.75rem 1rem',
      borderBottom: `1px solid ${colors.borderLight}`,
      gap: '1rem',
    }}>
      <span style={{
        background: colors.panelBg,
        padding: '0.25rem 0.75rem',
        borderRadius: 6,
        fontSize: '0.8rem',
        fontWeight: 600,
        color: colors.textDark,
        textTransform: 'capitalize',
      }}>
        {category}
      </span>
      <span style={{ fontSize: '0.875rem', color: colors.textMid }}>
        {delayDays} days
      </span>
      <div style={{ flex: 1 }} />
      <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
        <input
          type="checkbox"
          checked={isActive}
          onChange={() => onToggle(id, !isActive)}
          style={{ accentColor: colors.accent }}
        />
        <span style={{ fontSize: '0.8rem', color: isActive ? colors.accent : colors.textSubtle }}>
          {isActive ? 'Active' : 'Paused'}
        </span>
      </label>
      <button onClick={() => onEdit(id)} style={{
        background: 'transparent',
        border: 'none',
        fontSize: '0.8rem',
        fontWeight: 600,
        color: colors.textMid,
        cursor: 'pointer',
      }}>
        Edit
      </button>
      <button onClick={() => onDelete(id)} style={{
        background: 'transparent',
        border: 'none',
        fontSize: '0.875rem',
        color: colors.error,
        cursor: 'pointer',
      }}>
        ✕
      </button>
    </div>
  );
}
