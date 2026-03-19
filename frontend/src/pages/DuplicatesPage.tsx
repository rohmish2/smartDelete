import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { colors } from '../styles/colors';
import { apiFetch } from '../api/client';
import DuplicateGroupCard from '../components/DuplicateGroupCard';
import ConfirmModal from '../components/ConfirmModal';

interface PhotoInfo {
  id: string;
  path: string;
  filename: string;
  size_bytes: number;
  thumbnail_url: string;
  quality_score: number;
  is_best: boolean;
}

interface DuplicateGroup {
  group_id: string;
  photos: PhotoInfo[];
}

export default function DuplicatesPage() {
  const queryClient = useQueryClient();
  const [pendingResolve, setPendingResolve] = useState<{ groupId: string; keepId: string; deleteIds: string[] } | null>(null);
  const [skippedGroups, setSkippedGroups] = useState<Set<string>>(new Set());

  const { data } = useQuery({
    queryKey: ['duplicates'],
    queryFn: () => apiFetch<{ groups: DuplicateGroup[] }>('/api/duplicates'),
  });

  const resolve = useMutation({
    mutationFn: ({ groupId, keepId, deleteIds }: { groupId: string; keepId: string; deleteIds: string[] }) =>
      apiFetch(`/api/duplicates/${groupId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ keep_id: keepId, delete_ids: deleteIds }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['duplicates'] });
      setPendingResolve(null);
    },
  });

  const groups = (data?.groups || []).filter((g) => !skippedGroups.has(g.group_id));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '1rem' }}>
      <div>
        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: colors.textDark }}>Duplicates</div>
        <div style={{ fontSize: '0.9rem', color: colors.textSubtle }}>
          Review near-duplicate photos. The best version is pre-selected — approve or skip each group.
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
        {groups.length === 0 ? (
          <div style={{ color: colors.textPlaceholder, fontSize: '0.875rem' }}>
            No duplicates found. Run a scan first.
          </div>
        ) : (
          groups.map((group, i) => (
            <DuplicateGroupCard
              key={group.group_id}
              groupIndex={i + 1}
              photos={group.photos}
              onResolve={(keepId, deleteIds) =>
                setPendingResolve({ groupId: group.group_id, keepId, deleteIds })
              }
              onSkip={() => setSkippedGroups((prev) => new Set(prev).add(group.group_id))}
            />
          ))
        )}
      </div>

      {pendingResolve && (
        <ConfirmModal
          title="Delete duplicates?"
          body={`This will move ${pendingResolve.deleteIds.length} photo(s) to the trash, keeping the best version.`}
          onConfirm={() => resolve.mutate(pendingResolve)}
          onCancel={() => setPendingResolve(null)}
        />
      )}
    </div>
  );
}
