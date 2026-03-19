import React, { useState, useEffect } from 'react';
import { colors } from './styles/colors';
import { useAppStore } from './store';
import { apiFetch } from './api/client';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import ApiKeySetup from './components/ApiKeySetup';
import ScannerPage from './pages/ScannerPage';
import DuplicatesPage from './pages/DuplicatesPage';
import ClustersPage from './pages/ClustersPage';
import AutoDeletePage from './pages/AutoDeletePage';
import AnalyticsPage from './pages/AnalyticsPage';

const pageComponents = {
  scanner: ScannerPage,
  duplicates: DuplicatesPage,
  clusters: ClustersPage,
  'auto-delete': AutoDeletePage,
  analytics: AnalyticsPage,
};

type KeyState = 'loading' | 'needs_key' | 'ready';

export default function App() {
  const activePage = useAppStore((s) => s.activePage);
  const PageComponent = pageComponents[activePage];
  const [keyState, setKeyState] = useState<KeyState>('loading');

  useEffect(() => {
    checkApiKey();
  }, []);

  const checkApiKey = async () => {
    try {
      const res = await apiFetch<{ configured: boolean; valid: boolean }>('/api/key/status');
      if (res.configured && res.valid) {
        setKeyState('ready');
      } else {
        setKeyState('needs_key');
      }
    } catch {
      // Backend not ready yet, retry
      setTimeout(checkApiKey, 2000);
    }
  };

  if (keyState === 'loading') {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        overflow: 'hidden',
      }}>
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
        <div style={{
          flex: 1,
          background: colors.contentBg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <span style={{ color: colors.textSubtle, fontSize: '0.95rem' }}>
            Connecting to backend...
          </span>
        </div>
        <footer style={{ height: 36, flexShrink: 0, background: colors.headerFooter }} />
      </div>
    );
  }

  if (keyState === 'needs_key') {
    return <ApiKeySetup onComplete={() => setKeyState('ready')} />;
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      overflow: 'hidden',
    }}>
      <Navbar />
      <div style={{
        display: 'flex',
        flexDirection: 'row',
        flex: 1,
        overflow: 'hidden',
      }}>
        <Sidebar />
        <main style={{
          flex: 1,
          overflowY: 'auto',
          padding: '1.5rem',
          background: colors.contentBg,
        }}>
          <PageComponent />
        </main>
      </div>
      <footer style={{
        height: 36,
        flexShrink: 0,
        background: colors.headerFooter,
      }} />
    </div>
  );
}
