import { create } from "zustand";

type CrmViewMode = "table" | "card" | "grid" | "kanban" | "hierarchy" | "grouped";

type CrmState = {
  viewMode: CrmViewMode;
  selectedEntityId: string | null;
  setViewMode: (mode: CrmViewMode) => void;
  setSelectedEntityId: (id: string | null) => void;
};

export const useCrmStore = create<CrmState>((set) => ({
  viewMode: "grouped",
  selectedEntityId: null,
  setViewMode: (viewMode) => set({ viewMode }),
  setSelectedEntityId: (selectedEntityId) => set({ selectedEntityId }),
}));
