import React, { useState } from 'react';
import { colors } from '../styles/colors';
import { apiFetch } from '../api/client';

interface ApiKeySetupProps {
  onComplete: () => void;
}

export default function ApiKeySetup({ onComplete }: ApiKeySetupProps) {
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return;

    setLoading(true);
    setError('');

    try {
      await apiFetch('/api/key/set', {
        method: 'POST',
        body: JSON.stringify({ key: key.trim() }),
      });
      onComplete();
    } catch (err: any) {
      setError(err.message || 'Failed to validate API key.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      overflow: 'hidden',
    }}>
      {/* Navbar */}
      <nav style={{
        height: 56,
        flexShrink: 0,
        background: colors.headerFooter,
        display: 'flex',
        alignItems: 'center',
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
      </nav>

      {/* Content */}
      <div style={{
        flex: 1,
        background: colors.contentBg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
      }}>
        <div style={{
          background: colors.card,
          border: `1.5px solid ${colors.borderDefault}`,
          borderRadius: 12,
          padding: '2.5rem',
          maxWidth: 520,
          width: '100%',
        }}>
          <h1 style={{
            fontSize: '1.4rem',
            fontWeight: 700,
            color: colors.textDark,
            marginBottom: '0.5rem',
          }}>
            Welcome to SmartDelete
          </h1>
          <p style={{
            fontSize: '0.9rem',
            color: colors.textSubtle,
            marginBottom: '1.5rem',
            lineHeight: 1.6,
          }}>
            To enable AI-powered semantic search, enter your Anthropic API key.
            The key is stored locally on your machine and never shared.
          </p>

          <form onSubmit={handleSubmit}>
            <label style={{
              display: 'block',
              fontSize: '0.8rem',
              fontWeight: 600,
              color: colors.textMid,
              marginBottom: '0.4rem',
            }}>
              Anthropic API Key
            </label>
            <input
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="sk-ant-api03-..."
              style={{
                width: '100%',
                padding: '0.6rem 0.75rem',
                borderRadius: 8,
                border: `1.5px solid ${error ? colors.error : colors.borderDefault}`,
                fontSize: '0.875rem',
                fontFamily: 'monospace',
                outline: 'none',
                marginBottom: '0.5rem',
                boxSizing: 'border-box',
              }}
            />

            {error && (
              <p style={{
                fontSize: '0.8rem',
                color: colors.error,
                marginBottom: '0.75rem',
              }}>
                {error}
              </p>
            )}

            <p style={{
              fontSize: '0.75rem',
              color: colors.textPlaceholder,
              marginBottom: '1.25rem',
            }}>
              Get your key from{' '}
              <span style={{ color: colors.accent, fontWeight: 600 }}>console.anthropic.com</span>
            </p>

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                type="submit"
                disabled={loading || !key.trim()}
                style={{
                  background: colors.accent,
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '0.6rem 1.5rem',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  opacity: (loading || !key.trim()) ? 0.6 : 1,
                  cursor: loading ? 'wait' : 'pointer',
                }}
              >
                {loading ? 'Validating...' : 'Save & Continue'}
              </button>
              <button
                type="button"
                onClick={onComplete}
                style={{
                  background: 'transparent',
                  border: `1px solid ${colors.borderDefault}`,
                  borderRadius: 8,
                  padding: '0.6rem 1.5rem',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  color: colors.textMid,
                  cursor: 'pointer',
                }}
              >
                Skip for now
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Footer */}
      <footer style={{
        height: 36,
        flexShrink: 0,
        background: colors.headerFooter,
      }} />
    </div>
  );
}
