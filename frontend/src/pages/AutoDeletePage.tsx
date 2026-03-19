import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { colors } from '../styles/colors';
import { apiFetch } from '../api/client';
import RuleRow from '../components/RuleRow';
import ConfirmModal from '../components/ConfirmModal';

interface Rule {
  id: string;
  category: string;
  delay_days: number;
  is_active: boolean;
  created_at: string;
}

interface PendingPhoto {
  id: string;
  path: string;
  filename: string;
  size_bytes: number;
  thumbnail_url: string;
  rule_category: string;
}

const CATEGORIES = ['Screenshot', 'Receipt', 'Clothing', 'Low-quality', 'Custom'];

export default function AutoDeletePage() {
  const queryClient = useQueryClient();
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState('screenshot');
  const [newDays, setNewDays] = useState(30);
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [pendingSelected, setPendingSelected] = useState<Set<string>>(new Set());

  const { data: rulesData } = useQuery({
    queryKey: ['rules'],
    queryFn: () => apiFetch<{ rules: Rule[] }>('/api/rules'),
  });

  const { data: pendingData } = useQuery({
    queryKey: ['pending'],
    queryFn: () => apiFetch<{ count: number; photos: PendingPhoto[] }>('/api/pending-deletions'),
  });

  const createRule = useMutation({
    mutationFn: () => apiFetch('/api/rules', {
      method: 'POST',
      body: JSON.stringify({ category: newCategory, delay_days: newDays }),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] });
      setShowAddForm(false);
      setNewCategory('screenshot');
      setNewDays(30);
    },
  });

  const updateRule = useMutation({
    mutationFn: ({ id, ...body }: { id: string; delay_days?: number; is_active?: boolean }) =>
      apiFetch(`/api/rules/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['rules'] }),
  });

  const deleteRule = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/rules/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['rules'] }),
  });

  const confirmDeletions = useMutation({
    mutationFn: (ids: string[]) => apiFetch('/api/pending-deletions/confirm', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending'] });
      setShowPendingModal(false);
      setPendingSelected(new Set());
    },
  });

  const rules = rulesData?.rules || [];
  const pendingCount = pendingData?.count || 0;
  const pendingPhotos = pendingData?.photos || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '1rem' }}>
      <div>
        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: colors.textDark }}>Auto-Delete Rules</div>
        <div style={{ fontSize: '0.9rem', color: colors.textSubtle }}>
          Photos matching these rules will be queued for deletion after the specified period.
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
        {/* Pending banner */}
        {pendingCount > 0 && (
          <div style={{
            background: '#fffbeb',
            border: `1px solid ${colors.warning}`,
            borderRadius: 8,
            padding: '0.75rem 1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
            <span style={{ fontSize: '0.875rem', color: colors.warning, fontWeight: 600 }}>
              ⚠ {pendingCount} photos ready for deletion — review before confirming
            </span>
            <button onClick={() => {
              setPendingSelected(new Set(pendingPhotos.map((p) => p.id)));
              setShowPendingModal(true);
            }} style={{
              background: colors.warning,
              color: '#ffffff',
              border: 'none',
              borderRadius: 6,
              padding: '0.3rem 0.75rem',
              fontSize: '0.8rem',
              fontWeight: 600,
            }}>
              Review
            </button>
          </div>
        )}

        {/* Rule list */}
        {rules.length === 0 ? (
          <div style={{ color: colors.textPlaceholder, fontSize: '0.875rem' }}>
            No rules configured.
          </div>
        ) : (
          rules.map((rule) => (
            <RuleRow
              key={rule.id}
              id={rule.id}
              category={rule.category}
              delayDays={rule.delay_days}
              isActive={rule.is_active}
              onToggle={(id, active) => updateRule.mutate({ id, is_active: active })}
              onEdit={(id) => {/* Could open inline edit */}}
              onDelete={(id) => deleteRule.mutate(id)}
            />
          ))
        )}

        {/* Add rule */}
        {!showAddForm ? (
          <button onClick={() => setShowAddForm(true)} style={{
            background: 'transparent',
            border: `1px dashed ${colors.borderDefault}`,
            borderRadius: 8,
            padding: '0.5rem 1rem',
            fontSize: '0.875rem',
            fontWeight: 600,
            color: colors.textMid,
            cursor: 'pointer',
            textAlign: 'left',
          }}>
            + Add Rule
          </button>
        ) : (
          <div style={{
            display: 'flex',
            gap: '0.75rem',
            alignItems: 'center',
            padding: '0.75rem 0',
            borderTop: `1px solid ${colors.borderLight}`,
          }}>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              style={{
                padding: '0.5rem',
                borderRadius: 8,
                border: `1.5px solid ${colors.borderDefault}`,
                fontSize: '0.875rem',
                fontFamily: "'Share', system-ui, sans-serif",
              }}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c.toLowerCase()}>{c}</option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={newDays}
              onChange={(e) => setNewDays(parseInt(e.target.value) || 1)}
              style={{
                width: 80,
                padding: '0.5rem',
                borderRadius: 8,
                border: `1.5px solid ${colors.borderDefault}`,
                fontSize: '0.875rem',
                fontFamily: "'Share', system-ui, sans-serif",
              }}
            />
            <span style={{ fontSize: '0.8rem', color: colors.textSubtle }}>days</span>
            <button onClick={() => createRule.mutate()} style={{
              background: colors.accent,
              color: '#ffffff',
              border: 'none',
              borderRadius: 8,
              padding: '0.5rem 1rem',
              fontSize: '0.9rem',
              fontWeight: 600,
            }}>
              Save Rule
            </button>
            <button onClick={() => setShowAddForm(false)} style={{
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
          </div>
        )}
      </div>

      {/* Pending deletions modal */}
      {showPendingModal && (
        <ConfirmModal
          title="Review pending deletions"
          body={
            <div>
              <div style={{ marginBottom: '0.75rem' }}>{pendingPhotos.length} photos queued for deletion:</div>
              <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                {pendingPhotos.map((p) => (
                  <label key={p.id} style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.3rem 0',
                    fontSize: '0.8rem',
                  }}>
                    <input
                      type="checkbox"
                      checked={pendingSelected.has(p.id)}
                      onChange={() => {
                        setPendingSelected((prev) => {
                          const next = new Set(prev);
                          if (next.has(p.id)) next.delete(p.id);
                          else next.add(p.id);
                          return next;
                        });
                      }}
                    />
                    {p.filename} ({p.rule_category})
                  </label>
                ))}
              </div>
            </div>
          }
          onConfirm={() => confirmDeletions.mutate(Array.from(pendingSelected))}
          onCancel={() => setShowPendingModal(false)}
        />
      )}
    </div>
  );
}
