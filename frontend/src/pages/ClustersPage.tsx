import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { colors } from '../styles/colors';
import { apiFetch } from '../api/client';
import SearchBar from '../components/SearchBar';
import ClusterCard from '../components/ClusterCard';
import PhotoGrid from '../components/PhotoGrid';
import ConfirmModal from '../components/ConfirmModal';

interface Cluster {
  cluster_id: string;
  type: string;
  label: string;
  photo_count: number;
  thumbnail_ids: string[];
}

interface PhotoDetail {
  id: string;
  path: string;
  thumbnail_url: string;
}

interface SearchResult {
  id: string;
  path: string;
  thumbnail_url: string;
  score: number;
}

export default function ClustersPage() {
  const queryClient = useQueryClient();
  const [activeCluster, setActiveCluster] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<SearchResult[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const { data: clustersData } = useQuery({
    queryKey: ['clusters'],
    queryFn: () => apiFetch<{ clusters: Cluster[] }>('/api/clusters'),
  });

  const { data: clusterDetail } = useQuery({
    queryKey: ['clusterDetail', activeCluster],
    queryFn: () => apiFetch<{ cluster_id: string; label: string; type: string; photos: PhotoDetail[] }>(
      `/api/clusters/${activeCluster}`
    ),
    enabled: !!activeCluster,
  });

  const searchMutation = useMutation({
    mutationFn: (query: string) => apiFetch<{ results: SearchResult[]; reasoning: string }>(
      '/api/search',
      { method: 'POST', body: JSON.stringify({ query }) }
    ),
    onSuccess: (data) => setSearchResults(data.results),
  });

  const deleteMutation = useMutation({
    mutationFn: (ids: string[]) => apiFetch('/api/photos', {
      method: 'DELETE',
      body: JSON.stringify({ ids, reason: 'manual' }),
    }),
    onSuccess: () => {
      setSelectedIds(new Set());
      setShowDeleteConfirm(false);
      queryClient.invalidateQueries({ queryKey: ['clusters'] });
      if (activeCluster) queryClient.invalidateQueries({ queryKey: ['clusterDetail', activeCluster] });
    },
  });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Cluster detail overlay
  if (activeCluster && clusterDetail) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button onClick={() => { setActiveCluster(null); setSelectedIds(new Set()); }} style={{
            background: 'transparent',
            border: `1px solid ${colors.borderDefault}`,
            borderRadius: 8,
            padding: '0.4rem 0.75rem',
            fontSize: '0.875rem',
            fontWeight: 600,
            color: colors.textMid,
            cursor: 'pointer',
          }}>
            ← Back
          </button>
          <span style={{ fontSize: '1.4rem', fontWeight: 700, color: colors.textDark }}>
            {clusterDetail.label}
          </span>
        </div>
        <div style={{
          background: colors.card,
          border: `1.5px solid ${colors.borderDefault}`,
          borderRadius: 12,
          padding: '1.5rem',
          flex: 1,
          overflowY: 'auto',
        }}>
          <PhotoGrid
            photos={clusterDetail.photos}
            selectedIds={selectedIds}
            onToggle={toggleSelect}
          />
        </div>
        {selectedIds.size > 0 && (
          <button onClick={() => setShowDeleteConfirm(true)} style={{
            background: colors.accent,
            color: '#ffffff',
            border: 'none',
            borderRadius: 8,
            padding: '0.5rem 1.25rem',
            fontSize: '0.95rem',
            fontWeight: 600,
            alignSelf: 'flex-start',
          }}>
            Delete selected ({selectedIds.size})
          </button>
        )}
        {showDeleteConfirm && (
          <ConfirmModal
            title="Delete selected photos?"
            body={`This will move ${selectedIds.size} photo(s) to the trash.`}
            onConfirm={() => deleteMutation.mutate(Array.from(selectedIds))}
            onCancel={() => setShowDeleteConfirm(false)}
          />
        )}
      </div>
    );
  }

  // Main clusters view
  const clusters = clustersData?.clusters || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '1rem' }}>
      <div>
        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: colors.textDark }}>Clusters</div>
        <div style={{ fontSize: '0.9rem', color: colors.textSubtle }}>
          Photos grouped by face or semantic meaning. Search with a prompt or browse by cluster.
        </div>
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
        <SearchBar
          placeholder="e.g. beach photos with kids smiling…"
          onSearch={(q) => searchMutation.mutate(q)}
          onClear={() => setSearchResults(null)}
          hasResults={!!searchResults}
        />

        {searchResults ? (
          <PhotoGrid
            photos={searchResults.map((r) => ({ id: r.id, path: r.path, thumbnail_url: r.thumbnail_url }))}
            selectedIds={selectedIds}
            onToggle={toggleSelect}
          />
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: '1rem',
          }}>
            {clusters.map((cluster) => (
              <ClusterCard
                key={cluster.cluster_id}
                label={cluster.label}
                photoCount={cluster.photo_count}
                thumbnailIds={cluster.thumbnail_ids}
                onClick={() => setActiveCluster(cluster.cluster_id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
