import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { colors } from '../styles/colors';
import { apiFetch } from '../api/client';
import StatCard from '../components/StatCard';
import CarbonPanel from '../components/CarbonPanel';

interface Analytics {
  space_saved_bytes: number;
  photos_deleted: number;
  duplicates_removed: number;
  carbon_saved_grams: number;
}

interface HistoryPoint {
  date: string;
  space_freed_bytes: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function AnalyticsPage() {
  const { data: analytics } = useQuery({
    queryKey: ['analytics'],
    queryFn: () => apiFetch<Analytics>('/api/analytics'),
  });

  const { data: historyData } = useQuery({
    queryKey: ['analyticsHistory'],
    queryFn: () => apiFetch<{ history: HistoryPoint[] }>('/api/analytics/history'),
  });

  const history = (historyData?.history || []).map((h) => ({
    date: h.date,
    mb: +(h.space_freed_bytes / (1024 * 1024)).toFixed(2),
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '1rem' }}>
      <div>
        <div style={{ fontSize: '1.4rem', fontWeight: 700, color: colors.textDark }}>Analytics</div>
        <div style={{ fontSize: '0.9rem', color: colors.textSubtle }}>
          Storage savings and environmental impact of your cleanup activity.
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
        {/* Stat cards */}
        <div style={{ display: 'flex', gap: '1rem' }}>
          <StatCard
            value={analytics ? formatBytes(analytics.space_saved_bytes) : '0 KB'}
            label="Space freed"
          />
          <StatCard
            value={analytics?.photos_deleted ?? 0}
            label="Photos deleted"
          />
          <StatCard
            value={analytics?.duplicates_removed ?? 0}
            label="Duplicates removed"
          />
        </div>

        {/* Chart */}
        {history.length > 0 ? (
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke={colors.borderLight} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="mb"
                  stroke={colors.accent}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  name="MB freed"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div style={{ color: colors.textPlaceholder, fontSize: '0.875rem', padding: '2rem 0', textAlign: 'center' }}>
            Delete some photos to see trends here.
          </div>
        )}

        {/* Carbon panel */}
        <CarbonPanel carbonGrams={analytics?.carbon_saved_grams ?? 0} />
      </div>
    </div>
  );
}
