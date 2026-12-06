/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ToolType = 'trowel' | 'watering_can' | 'seeds' | 'fertilizer';
export type CropType = 'lettuce' | 'herb' | 'tomato' | 'strawberry';
export type PlotState = 'dry' | 'plowed' | 'watered' | 'growing' | 'ready';
export type PlotKind = 'bed' | 'hydroponic';
export type ControlMode = 'auto' | 'touch' | 'desktop';
export type QualityLevel = 'low' | 'medium' | 'high';
export type Language = 'es' | 'en';
export type CloudSyncStatus = 'guest' | 'syncing' | 'synced' | 'offline' | 'error';

export interface CropDefinition {
  id: CropType;
  name: string;
  shortName: string;
  icon: string;
  packPrice: number; // price for 5 seeds
  sellPrice: number;
  growthDurationSec: number; // base time when watered
  description: string;
}

export const CROPS: Record<CropType, CropDefinition> = {
  herb: {
    id: 'herb',
    name: 'Hierbas',
    shortName: 'Hierbas',
    icon: '🌿',
    packPrice: 60,
    sellPrice: 120,
    growthDurationSec: 7.5,
    description: 'Crecimiento muy rápido, ideal para empezar',
  },
  lettuce: {
    id: 'lettuce',
    name: 'Lechuga',
    shortName: 'Lechuga',
    icon: '🥬',
    packPrice: 80,
    sellPrice: 145,
    growthDurationSec: 9.5,
    description: 'Fresca y ligera, buena rentabilidad',
  },
  tomato: {
    id: 'tomato',
    name: 'Tomate',
    shortName: 'Tomate',
    icon: '🍅',
    packPrice: 140,
    sellPrice: 225,
    growthDurationSec: 13.0,
    description: 'Clásico urbano de gran demanda',
  },
  strawberry: {
    id: 'strawberry',
    name: 'Fresa',
    shortName: 'Fresa',
    icon: '🍓',
    packPrice: 200,
    sellPrice: 320,
    growthDurationSec: 16.5,
    description: 'Cultivo gourmet de alto valor',
  },
};

export const CROP_ORDER: CropType[] = ['lettuce', 'herb', 'tomato', 'strawberry'];

export interface SeedInventory {
  lettuce: number;
  herb: number;
  tomato: number;
  strawberry: number;
}

export interface GameUpgrades {
  waterCapacityLevel: number; // +75 max water per level (0..4)
  basketCapacityLevel: number; // +6 basket capacity per level (0..4)
  fertilizerLevel: number; // 0..3 (+25% / +45% / +65% bonus harvest value when fertilized)
  harvestBonusLevel: number; // 0..3 (+10% / +20% / +30% sell value on every harvest)
  fastWatering: boolean; // faster growth boost when watering + less water used
  autoIrrigation: boolean; // automatic drip irrigation in greenhouse
  doubleFertilizer: boolean; // kept in sync with fertilizerLevel >= 1 for backward compatibility
  extraHydroUnlocked: boolean; // unlocks upper 2 hydroponic pipes
  extraBedsUnlocked: boolean; // unlocks 2 extra wooden beds
}

export interface LocalOrder {
  id: number;
  client: string;
  cropType: CropType;
  required: number;
  delivered: number;
  bonusMoney: number;
  bonusGoal: number;
  tier?: 'local' | 'vip';
  scaledDay?: number;
}

export interface FloatingNotice {
  id: number;
  text: string;
  tone: 'money' | 'order' | 'upgrade' | 'warn' | 'info';
}

export interface PlotSaveData {
  id: number;
  kind: PlotKind;
  state: PlotState;
  cropType: CropType;
  growth: number;
  watered: boolean;
  bonusYield: boolean;
  unlocked: boolean;
}

export interface DayStats {
  dayNumber: number;
  dayTime: number; // 0 (golden sunset) to 1 (night)
  harvestedToday: number;
  earnedToday: number;
  plantedToday: number;
  ordersCompletedToday: number;
  totalHarvested?: number;
  totalEarned?: number;
  totalOrdersCompleted?: number;
}

export interface GameSettings {
  cameraSensitivity: number; // 0.2 to 3.0
  invertY: boolean;
  pointerLockMode: boolean; // optional FPS pointer lock on click (off = drag-to-look for mouse/touchpad)
  controlMode: ControlMode;
  touchControlScale: number; // 0.7 to 1.3
  graphicsQuality: QualityLevel;
  fov: number; // 60 to 95
  brightness: number; // 0.6 to 2.0
  muted: boolean;
  sfxVolume: number; // 0 to 1
}

export interface HarvestedItem {
  cropType: CropType;
  value: number;
}

export interface SavedProgress {
  money: number;
  goalCount: number;
  waterLevel: number;
  maxWater: number;
  seeds: SeedInventory;
  fertilizerCount: number;
  harvestedBasket: HarvestedItem[];
  basketPacked: boolean;
  selectedCrop: CropType;
  upgrades: GameUpgrades;
  orders: LocalOrder[];
  nextOrderId: number;
  dayStats: DayStats;
  plots: PlotSaveData[];
  playerPos: { x: number; z: number };
  playerYaw: number;
  playerPitch: number;
  tutorialStep: number;
}

export interface ReticleTarget {
  kind: 'plot' | 'water' | 'counter' | 'shop' | 'packing';
  id?: number;
  statusLabel: string;
  actionLabel: string;
  selectedLabel?: string;
  badgeIcon?: string;
  canAct: boolean;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const DEFAULT_SETTINGS: GameSettings = {
  cameraSensitivity: 1.0,
  invertY: false,
  pointerLockMode: false,
  controlMode: 'auto',
  touchControlScale: 1.0,
  graphicsQuality: 'high',
  fov: 68,
  brightness: 1.25,
  muted: false,
  sfxVolume: 0.8,
};

export const DEFAULT_SEEDS: SeedInventory = {
  lettuce: 6,
  herb: 6,
  tomato: 5,
  strawberry: 2,
};

export const MAX_WATER_CAPACITY_LEVEL = 4;
export const MAX_BASKET_CAPACITY_LEVEL = 4;
export const MAX_FERTILIZER_LEVEL = 3;
export const MAX_HARVEST_BONUS_LEVEL = 3;

export const DEFAULT_UPGRADES: GameUpgrades = {
  waterCapacityLevel: 0,
  basketCapacityLevel: 0,
  fertilizerLevel: 0,
  harvestBonusLevel: 0,
  fastWatering: false,
  autoIrrigation: false,
  doubleFertilizer: false,
  extraHydroUnlocked: false,
  extraBedsUnlocked: false,
};

export function normalizeUpgrades(raw?: Partial<GameUpgrades> | null): GameUpgrades {
  const merged = { ...DEFAULT_UPGRADES, ...(raw || {}) };
  const fertLvl = Math.min(
    MAX_FERTILIZER_LEVEL,
    Math.max(0, Math.max(Number(merged.fertilizerLevel || 0), merged.doubleFertilizer ? 1 : 0)),
  );
  return {
    waterCapacityLevel: Math.min(
      MAX_WATER_CAPACITY_LEVEL,
      Math.max(0, Number(merged.waterCapacityLevel || 0)),
    ),
    basketCapacityLevel: Math.min(
      MAX_BASKET_CAPACITY_LEVEL,
      Math.max(0, Number(merged.basketCapacityLevel || 0)),
    ),
    fertilizerLevel: fertLvl,
    harvestBonusLevel: Math.min(
      MAX_HARVEST_BONUS_LEVEL,
      Math.max(0, Number(merged.harvestBonusLevel || 0)),
    ),
    fastWatering: Boolean(merged.fastWatering),
    autoIrrigation: Boolean(merged.autoIrrigation),
    doubleFertilizer: fertLvl >= 1,
    extraHydroUnlocked: Boolean(merged.extraHydroUnlocked),
    extraBedsUnlocked: Boolean(merged.extraBedsUnlocked),
  };
}

export function getWaterXLPrice(level: number): number {
  return 800 + Math.max(0, level) * 250;
}

export function getBasketXLPrice(level: number): number {
  return 650 + Math.max(0, level) * 200;
}

export function getFertilizerUpgradePrice(level: number): number {
  return 1200 + Math.max(0, level) * 450;
}

export function getHarvestBonusPrice(level: number): number {
  return 900 + Math.max(0, level) * 400;
}

export function getEffectiveWaterCapacity(upgrades: GameUpgrades): number {
  return 100 + Math.max(0, upgrades.waterCapacityLevel || 0) * 75;
}

export function getEffectiveBasketCapacity(upgrades: GameUpgrades): number {
  return 6 + Math.max(0, upgrades.basketCapacityLevel || 0) * 6;
}

export function getFertilizerBonusPct(upgrades: GameUpgrades): number {
  const lvl = Math.min(
    MAX_FERTILIZER_LEVEL,
    Math.max(0, Math.max(upgrades.fertilizerLevel || 0, upgrades.doubleFertilizer ? 1 : 0)),
  );
  return [0, 25, 45, 65][lvl] ?? 0;
}

export function getHarvestBonusPct(upgrades: GameUpgrades): number {
  const lvl = Math.min(MAX_HARVEST_BONUS_LEVEL, Math.max(0, upgrades.harvestBonusLevel || 0));
  return lvl * 10;
}

export function getUpgradeProgressSummary(upgrades: GameUpgrades): {
  unlocked: number;
  total: number;
} {
  const unlocked =
    Math.min(MAX_WATER_CAPACITY_LEVEL, Math.max(0, upgrades.waterCapacityLevel || 0)) +
    Math.min(MAX_BASKET_CAPACITY_LEVEL, Math.max(0, upgrades.basketCapacityLevel || 0)) +
    Math.min(MAX_FERTILIZER_LEVEL, Math.max(0, upgrades.fertilizerLevel || 0)) +
    Math.min(MAX_HARVEST_BONUS_LEVEL, Math.max(0, upgrades.harvestBonusLevel || 0)) +
    (upgrades.fastWatering ? 1 : 0) +
    (upgrades.autoIrrigation ? 1 : 0) +
    (upgrades.extraHydroUnlocked ? 1 : 0) +
    (upgrades.extraBedsUnlocked ? 1 : 0);
  const total =
    MAX_WATER_CAPACITY_LEVEL +
    MAX_BASKET_CAPACITY_LEVEL +
    MAX_FERTILIZER_LEVEL +
    MAX_HARVEST_BONUS_LEVEL +
    4;
  return { unlocked, total };
}

export const SETTINGS_STORAGE_KEY = 'urban_sprout_settings_v1';
export const SAVE_STORAGE_KEY = 'urban_sprout_save_v3';
export const LANGUAGE_STORAGE_KEY = 'urban_sprout_lang_v1';
