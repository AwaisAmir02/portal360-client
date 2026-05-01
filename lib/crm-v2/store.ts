import { create } from "zustand";

type CrmV2ViewMode = "table" | "card" | "grid" | "kanban" | "hierarchy";

type CrmV2State = {
  viewMode: CrmV2ViewMode;
  selectedEntityId: string | null;
  setViewMode: (mode: CrmV2ViewMode) => void;
  setSelectedEntityId: (id: string | null) => void;
};

export const useCrmV2Store = create<CrmV2State>((set) => ({
  viewMode: "table",
  selectedEntityId: null,
  setViewMode: (viewMode) => set({ viewMode }),
  setSelectedEntityId: (selectedEntityId) => set({ selectedEntityId }),
}));
