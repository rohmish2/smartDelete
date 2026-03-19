import { create } from 'zustand';

export type Page = 'scanner' | 'duplicates' | 'clusters' | 'auto-delete' | 'analytics';

interface AppState {
  activePage: Page;
  setActivePage: (page: Page) => void;
}

export const useAppStore = create<AppState>((set) => ({
  activePage: 'scanner',
  setActivePage: (page) => set({ activePage: page }),
}));
