import React from 'react';
import { colors } from '../styles/colors';

interface CarbonPanelProps {
  carbonGrams: number;
}

export default function CarbonPanel({ carbonGrams }: CarbonPanelProps) {
  return (
    <div style={{
      background: colors.card,
      border: `1.5px solid ${colors.borderDefault}`,
      borderRadius: 12,
      padding: '1.5rem',
    }}>
      <div style={{ fontSize: '0.8rem', color: colors.textSubtle, marginBottom: '0.5rem' }}>
        Estimated carbon footprint reduction
      </div>
      <div style={{ fontSize: '1.5rem', fontWeight: 700, color: colors.accent }}>
        {carbonGrams} g CO₂
      </div>
      <div style={{ fontSize: '0.75rem', color: colors.textSubtle, marginTop: '0.25rem' }}>
        Based on average data center energy usage (0.007 g CO₂/MB)
      </div>
    </div>
  );
}
