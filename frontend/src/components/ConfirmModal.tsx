import React from 'react';
import { colors } from '../styles/colors';

interface ConfirmModalProps {
  title: string;
  body: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({ title, body, onConfirm, onCancel }: ConfirmModalProps) {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
    }}>
      <div style={{
        background: colors.card,
        borderRadius: 12,
        padding: '1.5rem',
        maxWidth: 480,
        width: '90%',
        border: `1.5px solid ${colors.borderDefault}`,
      }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: colors.textDark, marginBottom: '0.75rem' }}>
          {title}
        </h3>
        <div style={{ fontSize: '0.875rem', color: colors.textMid, marginBottom: '1.25rem' }}>
          {body}
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
          <button onClick={onCancel} style={{
            background: 'transparent',
            border: `1px solid ${colors.borderDefault}`,
            borderRadius: 8,
            padding: '0.5rem 1rem',
            fontSize: '0.9rem',
            fontWeight: 600,
            color: colors.textMid,
          }}>
            Cancel
          </button>
          <button onClick={onConfirm} style={{
            background: colors.accent,
            color: '#ffffff',
            border: 'none',
            borderRadius: 8,
            padding: '0.5rem 1rem',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}>
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
