/** Shared domain types — see docs/DATABASE.md, docs/PROGRESSION.md, docs/WORLD.md */

export type UUID = string;

export type DistrictType =
  | "starter_town"
  | "downtown"
  | "harbor"
  | "industrial"
  | "airport"
  | "mountains"
  | "ai_district";

export type ConstructionStatus = "queued" | "in_progress" | "completed";

export type VehicleClass =
  | "compact"
  | "sedan"
  | "sports"
  | "muscle"
  | "supercar"
  | "suv"
  | "pickup";

export interface Player {
  id: UUID;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeveloperProgress {
  playerId: UUID;
  developerLevel: number;
  developerXp: number;
  buildPoints: number;
  lifetimeSessions: number;
  totalProjects: number;
  updatedAt: string;
}

export interface World {
  id: UUID;
  playerId: UUID;
  worldSeed: number;
  currentVersion: number;
  createdAt: string;
}

export interface District {
  id: UUID;
  worldId: UUID;
  districtType: DistrictType;
  unlocked: boolean;
  unlockTime: string | null;
}

export interface Building {
  id: UUID;
  worldId: UUID;
  repositoryId: UUID | null;
  plotId: string;
  buildingLevel: number;
  constructionState: ConstructionStatus;
}

export interface Repository {
  id: UUID;
  playerId: UUID;
  githubRepositoryId: number;
  name: string;
  visibility: "public" | "private";
  createdAt: string;
}

export interface ConstructionProject {
  id: UUID;
  worldId: UUID;
  projectType: string;
  targetEntity: string;
  requiredPoints: number;
  currentPoints: number;
  status: ConstructionStatus;
}

export interface CodingSession {
  id: UUID;
  playerId: UUID;
  startTime: string;
  endTime: string;
  qualityScore: number;
  processedAt: string | null;
}

export interface VehicleState {
  position: [number, number, number];
  rotation: [number, number, number, number];
  velocity: [number, number, number];
  steering: number;
  brake: number;
  throttle: number;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;
