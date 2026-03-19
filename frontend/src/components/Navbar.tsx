import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { colors } from '../styles/colors';
import { apiFetch } from '../api/client';

export default function Navbar() {
  const { data } = useQuery({
    queryKey: ['scanStatus'],
    queryFn: () => apiFetch<{ status: string; photos_found: number }>('/api/scan/status'),
    refetchInterval: 3000,
  });

  const statusText = data?.status === 'scanning'
    ? `Scanning… ${data.photos_found} found`
    : data?.status === 'complete'
    ? `Complete — ${data.photos_found} photos`
    : 'Idle';

  return (
    <nav style={{
      height: 56,
      flexShrink: 0,
      background: colors.headerFooter,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 1.5rem',
    }}>
      <span style={{
        color: colors.title,
        textTransform: 'uppercase',
        fontSize: '1.6rem',
        fontWeight: 700,
        letterSpacing: '0.25em',
      }}>
        SMARTDELETE
      </span>
      <span style={{
        background: '#ffffff',
        color: '#0f172a',
        borderRadius: 6,
        fontSize: '0.95rem',
        fontWeight: 600,
        padding: '0.4rem 1rem',
      }}>
        {statusText}
      </span>
    </nav>
  );
}
