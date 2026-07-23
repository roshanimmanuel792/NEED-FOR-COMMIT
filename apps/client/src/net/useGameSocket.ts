import { useEffect, useRef } from "react";
import {
  parseServerMessage,
  type ClientMessage,
} from "@nfc/networking";
import type { VehicleState } from "@nfc/types";
import { authTokenForWs, getWsUrl } from "../api/multiplayer";
import { useMultiplayerStore } from "../state/multiplayerStore";

export function useGameSocket(options: {
  enabled: boolean;
  worldId: string | null;
  onHostDisconnected?: () => void;
  onWorldUpdated?: (worldId: string, version: number) => void;
  onConstructionCompleted?: (projectType: string, targetEntity: string) => void;
  onDistrictUnlocked?: (district: string) => void;
}) {
  const socketRef = useRef<WebSocket | null>(null);
  const seqRef = useRef(0);
  const worldIdRef = useRef(options.worldId);
  const onHostDisconnectedRef = useRef(options.onHostDisconnected);
  const onWorldUpdatedRef = useRef(options.onWorldUpdated);
  const onConstructionCompletedRef = useRef(options.onConstructionCompleted);
  const onDistrictUnlockedRef = useRef(options.onDistrictUnlocked);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  worldIdRef.current = options.worldId;
  onHostDisconnectedRef.current = options.onHostDisconnected;
  onWorldUpdatedRef.current = options.onWorldUpdated;
  onConstructionCompletedRef.current = options.onConstructionCompleted;
  onDistrictUnlockedRef.current = options.onDistrictUnlocked;

  const setConnected = useMultiplayerStore((s) => s.setConnected);
  const setReconnecting = useMultiplayerStore((s) => s.setReconnecting);
  const setSession = useMultiplayerStore((s) => s.setSession);
  const upsertRemote = useMultiplayerStore((s) => s.upsertRemote);
  const updateRemoteVehicle = useMultiplayerStore((s) => s.updateRemoteVehicle);
  const removeRemote = useMultiplayerStore((s) => s.removeRemote);
  const reset = useMultiplayerStore((s) => s.reset);

  useEffect(() => {
    if (!options.enabled || !options.worldId) return;

    // Cancel a pending Strict Mode teardown so the old socket can be
    // superseded by this one before the server sees a host leave.
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    let cancelled = false;
    let attempts = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    function connect() {
      if (cancelled) return;

      let localId = "";
      const ws = new WebSocket(getWsUrl());
      socketRef.current = ws;

      ws.onopen = () => {
        if (cancelled || socketRef.current !== ws) return;
        attempts = 0;
        setReconnecting(false);
        ws.send(
          JSON.stringify({
            type: "Authenticate",
            token: authTokenForWs(),
          } satisfies ClientMessage),
        );
      };

      ws.onmessage = (event) => {
        if (cancelled || socketRef.current !== ws) return;
        const msg = parseServerMessage(String(event.data));
        if (!msg) return;

        switch (msg.type) {
          case "Authenticated": {
            localId = msg.playerId;
            useMultiplayerStore.setState({ localPlayerId: msg.playerId });
            const worldId = worldIdRef.current;
            if (worldId) {
              ws.send(
                JSON.stringify({
                  type: "JoinWorld",
                  worldId,
                } satisfies ClientMessage),
              );
            }
            break;
          }
          case "WorldSnapshot":
            setConnected(true);
            setSession({
              worldId: msg.worldId,
              hostPlayerId: msg.hostPlayerId,
              localPlayerId: localId || msg.hostPlayerId,
              players: msg.players,
            });
            break;
          case "PlayerJoined":
            if (msg.playerId !== useMultiplayerStore.getState().localPlayerId) {
              upsertRemote(msg.playerId, msg.displayName);
            }
            break;
          case "PlayerLeft":
            removeRemote(msg.playerId);
            break;
          case "VehiclePosition":
            if (msg.playerId !== useMultiplayerStore.getState().localPlayerId) {
              updateRemoteVehicle(msg.playerId, msg.state);
            }
            break;
          case "HostDisconnected":
            onHostDisconnectedRef.current?.();
            break;
          case "WorldUpdated":
            onWorldUpdatedRef.current?.(msg.worldId, msg.version);
            break;
          case "ConstructionCompleted":
            onConstructionCompletedRef.current?.(msg.projectType, msg.targetEntity);
            break;
          case "DistrictUnlocked":
            onDistrictUnlockedRef.current?.(msg.district);
            break;
          case "Error":
            console.warn("[ws]", msg.code, msg.message);
            break;
          default:
            break;
        }
      };

      ws.onclose = () => {
        // Only react if this socket is still the active one. React Strict Mode
        // remounts the effect; the old socket's close must not wipe the new ref.
        if (socketRef.current !== ws) return;
        socketRef.current = null;
        setConnected(false);

        // Unexpected drop while still enabled → reconnect with backoff
        if (!cancelled) {
          attempts += 1;
          if (attempts <= 6) {
            setReconnecting(true);
            const delay = Math.min(1000 * 2 ** (attempts - 1), 15000);
            reconnectTimer = setTimeout(connect, delay);
          } else {
            setReconnecting(false);
          }
        }
      };
    }

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      const ws = socketRef.current;
      if (ws) {
        socketRef.current = null;
        // Delay close so a Strict Mode remount can JoinWorld first; the server
        // then ignores this stale connection via connectionId.
        closeTimerRef.current = setTimeout(() => {
          try {
            ws.close();
          } catch {
            // ignore
          }
          closeTimerRef.current = null;
        }, 250);
      }
      reset();
    };
  }, [options.enabled, options.worldId]);

  function sendVehicle(state: VehicleState) {
    const ws = socketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    seqRef.current += 1;
    ws.send(
      JSON.stringify({
        type: "MoveVehicle",
        state,
        seq: seqRef.current,
      } satisfies ClientMessage),
    );
  }

  return { sendVehicle };
}
