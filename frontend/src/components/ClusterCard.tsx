import React from 'react';
import { colors } from '../styles/colors';
import { API_BASE } from '../api/client';

interface ClusterCardProps {
  label: string;
  photoCount: number;
  thumbnailIds: string[];
  onClick: () => void;
}

export default function ClusterCard({ label, photoCount, thumbnailIds, onClick }: ClusterCardProps) {
  return (
    <div
      onClick={onClick}
      style={{
        background: colors.card,
        border: `1.5px solid ${colors.borderDefault}`,
        borderRadius: 12,
        overflow: 'hidden',
        cursor: 'pointer',
      }}
    >
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gridTemplateRows: '1fr 1fr',
        aspectRatio: '1',
        overflow: 'hidden',
      }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ background: colors.inputBg, overflow: 'hidden' }}>
            {thumbnailIds[i] && (
              <img
                src={`${API_BASE}/thumbnails/${thumbnailIds[i]}`}
                alt=""
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            )}
          </div>
        ))}
      </div>
      <div style={{ padding: '0.75rem' }}>
        <div style={{ fontWeight: 600, color: colors.textDark, fontSize: '0.875rem' }}>
          {label}
        </div>
        <div style={{ fontSize: '0.8rem', color: colors.textSubtle }}>
          {photoCount} photos
        </div>
      </div>
    </div>
  );
}
