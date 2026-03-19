import React, { useState } from 'react';
import { colors } from '../styles/colors';

interface SearchBarProps {
  placeholder?: string;
  onSearch: (query: string) => void;
  onClear?: () => void;
  hasResults?: boolean;
}

export default function SearchBar({ placeholder, onSearch, onClear, hasResults }: SearchBarProps) {
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) onSearch(query.trim());
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.75rem' }}>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder || 'Search…'}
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
      <button type="submit" style={{
        background: colors.accent,
        color: '#ffffff',
        border: 'none',
        borderRadius: 8,
        padding: '0.5rem 1rem',
        fontSize: '0.9rem',
        fontWeight: 600,
      }}>
        Search
      </button>
      {hasResults && onClear && (
        <button type="button" onClick={() => { setQuery(''); onClear(); }} style={{
          background: 'transparent',
          border: `1px solid ${colors.borderDefault}`,
          borderRadius: 8,
          padding: '0.5rem 1rem',
          fontSize: '0.9rem',
          fontWeight: 600,
          color: colors.textMid,
        }}>
          Clear search
        </button>
      )}
    </form>
  );
}
