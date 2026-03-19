import React from 'react';
import { colors } from '../styles/colors';

interface StatCardProps {
  value: string | number;
  label: string;
}

export default function StatCard({ value, label }: StatCardProps) {
  return (
    <div style={{
      flex: 1,
      background: colors.inputBg,
      border: `1px solid ${colors.borderLight}`,
      borderRadius: 8,
      padding: '1rem',
    }}>
      <div style={{ fontSize: '1.5rem', fontWeight: 700, color: colors.textDark }}>
        {value}
      </div>
      <div style={{ fontSize: '0.8rem', color: colors.textSubtle, marginTop: '0.25rem' }}>
        {label}
      </div>
    </div>
  );
}
