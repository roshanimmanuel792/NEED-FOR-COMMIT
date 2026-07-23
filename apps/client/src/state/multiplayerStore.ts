import { create } from "zustand";
import type { VehicleState } from "@nfc/types";

export interface RemoteDriver {
  playerId: string;
  displayName: string;
  state: VehicleState | null;
}

interface MultiplayerStore {
  connected: boolean;
  reconnecting: boolean;
  worldId: string | null;
  hostPlayerId: string | null;
  localPlayerId: string | null;
  remotes: Record<string, RemoteDriver>;
  setConnected: (connected: boolean) => void;
  setReconnecting: (reconnecting: boolean) => void;
  setSession: (input: {
    worldId: string;
    hostPlayerId: string;
    localPlayerId: string;
    players: Array<{ playerId: string; displayName: string }>;
  }) => void;
  upsertRemote: (playerId: string, displayName: string) => void;
  updateRemoteVehicle: (playerId: string, state: VehicleState) => void;
  removeRemote: (playerId: string) => void;
  reset: () => void;
}

export const useMultiplayerStore = create<MultiplayerStore>((set) => ({
  connected: false,
  reconnecting: false,
  worldId: null,
  hostPlayerId: null,
  localPlayerId: null,
  remotes: {},
  setConnected: (connected) => set({ connected }),
  setReconnecting: (reconnecting) => set({ reconnecting }),
  setSession: ({ worldId, hostPlayerId, localPlayerId, players }) =>
    set({
      worldId,
      hostPlayerId,
      localPlayerId,
      remotes: Object.fromEntries(
        players
          .filter((p) => p.playerId !== localPlayerId)
          .map((p) => [
            p.playerId,
            { playerId: p.playerId, displayName: p.displayName, state: null },
          ]),
      ),
    }),
  upsertRemote: (playerId, displayName) =>
    set((s) => ({
      remotes: {
        ...s.remotes,
        [playerId]: {
          playerId,
          displayName,
          state: s.remotes[playerId]?.state ?? null,
        },
      },
    })),
  updateRemoteVehicle: (playerId, state) =>
    set((s) => {
      const existing = s.remotes[playerId];
      return {
        remotes: {
          ...s.remotes,
          [playerId]: {
            playerId,
            displayName: existing?.displayName ?? "Driver",
            state,
          },
        },
      };
    }),
  removeRemote: (playerId) =>
    set((s) => {
      const next = { ...s.remotes };
      delete next[playerId];
      return { remotes: next };
    }),
  reset: () =>
    set({
      connected: false,
      reconnecting: false,
      worldId: null,
      hostPlayerId: null,
      localPlayerId: null,
      remotes: {},
    }),
}));
