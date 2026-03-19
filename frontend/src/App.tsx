import React from 'react';
import { colors } from './styles/colors';
import { useAppStore } from './store';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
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

export default function App() {
  const activePage = useAppStore((s) => s.activePage);
  const PageComponent = pageComponents[activePage];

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
