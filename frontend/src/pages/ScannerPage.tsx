import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { colors } from '../styles/colors';
import { apiFetch } from '../api/client';

export default function ScannerPage() {
  const [folderPath, setFolderPath] = useState('');
  const queryClient = useQueryClient();

  const { data: dirsData } = useQuery({
    queryKey: ['directories'],
    queryFn: () => apiFetch<{ directories: { id: string; path: string }[] }>('/api/scan/directories'),
  });

  const { data: statusData } = useQuery({
    queryKey: ['scanStatus'],
    queryFn: () => apiFetch<{ status: string; photos_found: number }>('/api/scan/status'),
    refetchInterval: 2000,
  });

  const addDir = useMutation({
    mutationFn: (path: string) => apiFetch('/api/scan/add-directory', {
      method: 'POST',
      body: JSON.stringify({ path }),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['directories'] });
      setFolderPath('');
    },
  });

  const removeDir = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/scan/directories/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['directories'] }),
  });

  const startScan = useMutation({
    mutationFn: () => apiFetch('/api/scan/start', { method: 'POST' }),
  });

  const isScanning = statusData?.status === 'scanning';
  const directories = dirsData?.directories || [];

  return (
    <div className="page" style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '1rem' }}>
      <div>
        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: colors.textDark }}>Scanner</div>
        <div style={{ fontSize: '0.9rem', color: colors.textSubtle }}>Add directories to scan for photos.</div>
      </div>
      <div style={{
        background: colors.card,
        border: `1.5px solid ${colors.borderDefault}`,
        borderRadius: 12,
        padding: '1.5rem',
        flex: 1,
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}>
        {/* Directory Input */}
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <input
            value={folderPath}
            onChange={(e) => setFolderPath(e.target.value)}
            placeholder="Paste or type a folder path…"
            onKeyDown={(e) => { if (e.key === 'Enter' && folderPath.trim()) addDir.mutate(folderPath.trim()); }}
            style={{
              flex: 1,
              padding: '0.5rem 0.75rem',
              borderRadius: 8,
              border: `1.5px solid ${colors.borderDefault}`,
              fontSize: '0.875rem',
              fontFamily: "'Share', system-ui, sans-serif",
              outline: 'none',
            }}
          />
          <button
            onClick={() => { if (folderPath.trim()) addDir.mutate(folderPath.trim()); }}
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
            Add Folder
          </button>
        </div>

        {/* Directory List */}
        <div>
          {directories.length === 0 ? (
            <div style={{ color: colors.textPlaceholder, fontSize: '0.875rem', padding: '0.5rem 0' }}>
              No directories added yet.
            </div>
          ) : (
            directories.map((dir) => (
              <div key={dir.id} style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.5rem 0',
                borderBottom: `1px solid ${colors.borderLight}`,
              }}>
                <span style={{
                  fontSize: '0.875rem',
                  color: colors.textDark,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  flex: 1,
                }}>
                  {dir.path}
                </span>
                <button
                  onClick={() => removeDir.mutate(dir.id)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: colors.textMid,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>

        {/* Scan Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button
            onClick={() => startScan.mutate()}
            disabled={isScanning || directories.length === 0}
            style={{
              background: isScanning ? colors.textSubtle : colors.accent,
              color: '#ffffff',
              border: 'none',
              borderRadius: 8,
              padding: '0.5rem 1.25rem',
              fontSize: '0.95rem',
              fontWeight: 600,
              opacity: (isScanning || directories.length === 0) ? 0.6 : 1,
            }}
          >
            Start Scan
          </button>
          {isScanning && (
            <span style={{ fontSize: '0.875rem', color: colors.textMid }}>
              Scanning… {statusData?.photos_found || 0} photos found
            </span>
          )}
          {statusData?.status === 'complete' && (
            <span style={{ fontSize: '0.875rem', color: colors.accent, fontWeight: 600 }}>
              Scan complete — {statusData.photos_found} photos indexed
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
