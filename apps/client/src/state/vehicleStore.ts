import { create } from "zustand";

interface VehicleStore {
  speed: number;
  setSpeed: (speed: number) => void;
}

export const useVehicleStore = create<VehicleStore>((set) => ({
  speed: 0,
  setSpeed: (speed) => set({ speed }),
}));
