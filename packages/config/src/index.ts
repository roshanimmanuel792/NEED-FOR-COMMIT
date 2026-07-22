/** Gameplay tuning — data-driven values per docs/DESIGN_PRINCIPLES.md Principle 29 */

export const gameplayConfig = {
  /** Placeholder XP thresholds — balancing TBD per docs/GAMEPLAY.md */
  developerLevelThresholds: [
    0, 100, 250, 500, 1000, 2000, 3500, 5500, 8000, 12000, 18000, 25000, 35000,
    50000, 70000, 100000,
  ] as const,

  /** District unlock levels (placeholders from docs/GAMEPLAY.md) */
  districtUnlockLevels: {
    starter_town: 1,
    downtown: 1,
    harbor: 8,
    industrial: 10,
    mountains: 35,
    airport: 20,
    ai_district: 40,
  } as const,

  construction: {
    /** Construction cycles run on a schedule — not instantly */
    cycleIntervalMinutes: 60,
    minPointsPerCycle: 1,
    /** Cap BP spent per cycle so growth feels paced */
    maxPointsPerCycle: 15,
    maxBuildingLevel: 5,
    maxRoadLevel: 3,
    projectCosts: {
      building_upgrade: 10,
      road_upgrade: 12,
      district_unlock: 40,
    },
  },

  starterWorld: {
    buildings: [
      "garage",
      "starter_home",
      "town_center",
      "fuel_station",
      "coffee_shop",
      "workshop",
    ] as const,
  },

  vehicles: {
    starterClass: "sedan" as const,
    arcadeHandling: true,
  },

  networking: {
    simulationTickRate: 20,
    networkUpdateRate: 15,
    interestRadius: 250,
  },

  performance: {
    targetFps: 60,
    worldLoadTargetMs: 2000,
    apiLatencyTargetMs: 100,
  },
} as const;

export type GameplayConfig = typeof gameplayConfig;
