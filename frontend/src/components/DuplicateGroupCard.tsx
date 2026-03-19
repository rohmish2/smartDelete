import React from 'react';
import { colors } from '../styles/colors';
import { API_BASE } from '../api/client';

interface PhotoInfo {
  id: string;
  path: string;
  filename: string;
  size_bytes: number;
  thumbnail_url: string;
  quality_score: number;
  is_best: boolean;
}

interface DuplicateGroupCardProps {
  groupIndex: number;
  photos: PhotoInfo[];
  onResolve: (keepId: string, deleteIds: string[]) => void;
  onSkip: () => void;
}

export default function DuplicateGroupCard({ groupIndex, photos, onResolve, onSkip }: DuplicateGroupCardProps) {
  const best = photos.find((p) => p.is_best);

  return (
    <div style={{
      background: colors.card,
      border: `1.5px solid ${colors.borderDefault}`,
      borderRadius: 12,
      padding: '1rem',
    }}>
      <div style={{ fontWeight: 700, color: colors.textDark, marginBottom: '0.75rem' }}>
        Group {groupIndex} · {photos.length} photos
      </div>
      <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto', marginBottom: '0.75rem' }}>
        {photos.map((photo) => (
          <div key={photo.id} style={{ position: 'relative', flexShrink: 0 }}>
            <img
              src={`${API_BASE}${photo.thumbnail_url}`}
              alt={photo.filename}
              style={{
                width: 128,
                height: 128,
                objectFit: 'cover',
                borderRadius: 8,
                border: photo.is_best
                  ? `2px solid ${colors.accent}`
                  : `1px solid ${colors.borderLight}`,
              }}
            />
            {photo.is_best && (
              <span style={{
                position: 'absolute',
                top: 4,
                left: 4,
                background: colors.accent,
                color: '#fff',
                fontSize: '0.7rem',
                fontWeight: 700,
                padding: '2px 6px',
                borderRadius: 4,
              }}>
                Best
              </span>
            )}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '0.75rem' }}>
        <button
          onClick={() => {
            if (best) {
              onResolve(best.id, photos.filter((p) => !p.is_best).map((p) => p.id));
            }
          }}
          style={{
            background: colors.accent,
            color: '#ffffff',
            border: 'none',
            borderRadius: 8,
            padding: '0.5rem 1rem',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          Delete others & keep best
        </button>
        <button onClick={onSkip} style={{
          background: 'transparent',
          border: `1px solid ${colors.borderDefault}`,
          borderRadius: 8,
          padding: '0.5rem 1rem',
          fontSize: '0.9rem',
          fontWeight: 600,
          color: colors.textMid,
        }}>
          Skip group
        </button>
      </div>
    </div>
  );
}
