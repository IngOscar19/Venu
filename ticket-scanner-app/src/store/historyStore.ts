import { create } from 'zustand';
import type { ScanHistoryItem, ValidationResult } from '../types';

interface HistoryState {
  items: ScanHistoryItem[];
  addScan: (result: ValidationResult) => void;
  clearHistory: () => void;
}

export const useHistoryStore = create<HistoryState>((set) => ({
  items: [],

  addScan: (result) =>
    set((state) => {
      const newItem: ScanHistoryItem = {
        ...result,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      };
      return {
        items: [newItem, ...state.items].slice(0, 200),
      };
    }),

  clearHistory: () => set({ items: [] }),
}));
