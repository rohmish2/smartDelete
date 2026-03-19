import React from 'react';
import { colors } from '../styles/colors';
import { API_BASE } from '../api/client';

interface Photo {
  id: string;
  path: string;
  thumbnail_url: string;
}

interface PhotoGridProps {
  photos: Photo[];
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
}

export default function PhotoGrid({ photos, selectedIds, onToggle }: PhotoGridProps) {
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(4, 1fr)',
      gap: '0.75rem',
    }}>
      {photos.map((photo) => {
        const selected = selectedIds.has(photo.id);
        return (
          <div
            key={photo.id}
            onClick={() => onToggle(photo.id)}
            style={{
              position: 'relative',
              borderRadius: 8,
              overflow: 'hidden',
              border: selected ? `2px solid ${colors.accent}` : `1px solid ${colors.borderLight}`,
              cursor: 'pointer',
              aspectRatio: '1',
            }}
          >
            <img
              src={`${API_BASE}${photo.thumbnail_url}`}
              alt={photo.path}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
            {selected && (
              <div style={{
                position: 'absolute',
                top: 6,
                right: 6,
                width: 20,
                height: 20,
                borderRadius: 4,
                background: colors.accent,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: '0.75rem',
                fontWeight: 700,
              }}>
                ✓
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
