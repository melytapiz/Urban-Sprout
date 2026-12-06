/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Settings,
  Volume2,
  VolumeX,
  HelpCircle,
  Leaf,
  ShoppingBag,
  Sun,
  Sunset,
  Moon,
  ClipboardList,
  Check,
  Cloud,
  CloudOff,
  RefreshCw,
  LogOut,
  X,
  Lightbulb,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  CloudSyncStatus,
  ColliderBox,
  CROP_ORDER,
  CROPS,
  CropType,
  DayStats,
  DEFAULT_SEEDS,
  DEFAULT_SETTINGS,
  DEFAULT_UPGRADES,
  FloatingNotice,
  GameSettings,
  GameUpgrades,
  getBasketXLPrice,
  getEffectiveBasketCapacity,
  getEffectiveWaterCapacity,
  getFertilizerBonusPct,
  getFertilizerUpgradePrice,
  getHarvestBonusPct,
  getHarvestBonusPrice,
  getWaterXLPrice,
  HarvestedItem,
  LANGUAGE_STORAGE_KEY,
  Language,
  LocalOrder,
  MAX_BASKET_CAPACITY_LEVEL,
  MAX_FERTILIZER_LEVEL,
  MAX_HARVEST_BONUS_LEVEL,
  MAX_WATER_CAPACITY_LEVEL,
  normalizeUpgrades,
  PlotKind,
  PlotSaveData,
  PlotState,
  ReticleTarget,
  SAVE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  SavedProgress,
  SeedInventory,
  ToolType,
} from './types/game';
import { soundFX } from './utils/sound';
import {
  auth,
  ensureUserProfile,
  loadCloudProgress,
  mapAuthError,
  registerEmail,
  resetPassword,
  saveCloudProgress,
  signInEmail,
  signInWithGoogle,
  signOutUser,
} from './utils/firebase';
import { CROP_I18N, DAY1_HINT_COPY, HUD_COPY, LOGIN_COPY, type ObjectiveKey } from './utils/i18n';
import {
  createAmbientMoteTexture,
  createBrushedMetalTexture,
  createCityFacadeTexture,
  createGlowHaloTexture,
  createHydroPipeTexture,
  createSoilDetailTextures,
  createSoilTexture,
  createStatusBadgeTexture,
  createSunbeamTexture,
  createSunsetSkyTexture,
  createWoodBumpTexture,
  createWoodTexture,
} from './utils/textures';
import {
  buildCropCluster,
  buildFirstPersonToolRig,
  buildHydroponicPipeTier,
  buildPackingTable,
  buildSalesCounter,
  buildWaterTankStation,
} from './utils/threeModels';
import { ParticleBurstManager } from './utils/particles';
import { LoginCover } from './components/LoginCover';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { TutorialModal } from './components/TutorialModal';
import { DaySummaryModal } from './components/DaySummaryModal';
import { OrdersModal } from './components/OrdersModal';

interface RuntimePlot {
  id: number;
  kind: PlotKind;
  x: number;
  y: number;
  z: number;
  state: PlotState;
  cropType: CropType;
  growth: number;
  watered: boolean;
  bonusYield: boolean;
  unlocked: boolean;
  group: THREE.Group;
  soilMesh?: THREE.Mesh;
  bedRimMesh?: THREE.Mesh;
  dripLineGroup?: THREE.Group;
  pipeMesh?: THREE.Mesh;
  statusRing?: THREE.Mesh;
  indicatorSprite?: THREE.Sprite;
  cropGroup?: THREE.Group | null;
  lastCropKey?: string;
  hitMesh: THREE.Mesh;
  collider?: ColliderBox;
}

function getCropVisualKey(plot: RuntimePlot): string {
  if (!plot.unlocked || (plot.state !== 'growing' && plot.state !== 'ready')) {
    return 'none';
  }
  if (plot.state === 'ready') {
    return `ready:${plot.cropType}:${plot.kind}`;
  }
  const stage =
    plot.growth < 28
      ? 0
      : plot.growth < 35
      ? 1
      : plot.growth < 40
      ? 2
      : plot.growth < 55
      ? 3
      : plot.growth < 62
      ? 4
      : 5;
  return `${plot.cropType}:${plot.kind}:${stage}:${Math.floor(plot.growth / 4)}`;
}

function calcHarvestSellValue(
  baseSell: number,
  bonusYield: boolean,
  upgrades: GameUpgrades,
): number {
  const harvestPct = getHarvestBonusPct(upgrades);
  const fertPct = bonusYield ? getFertilizerBonusPct(upgrades) : 0;
  return Math.round(baseSell * (1 + harvestPct / 100) * (1 + fertPct / 100));
}

const MAX_PITCH = (80 * Math.PI) / 180;
const PLAYER_RADIUS = 0.45;
const GOAL_TARGET = 10;
const DAY_DURATION_SEC = 110;

const CLIENT_NAMES = [
  'Café Azotea',
  'Bistró Sol',
  'Mercado Verde',
  'Panadería Luna',
  'Terraza Fresca',
  'Cocina Urbana',
];

const BED_POSITIONS = [
  { x: -2.35, z: -1.3, unlocked: true },
  { x: 2.35, z: -1.3, unlocked: true },
  { x: -2.35, z: -4.9, unlocked: true },
  { x: 2.35, z: -4.9, unlocked: true },
  { x: -2.35, z: -8.5, unlocked: true },
  { x: 2.35, z: -8.5, unlocked: true },
  { x: -2.35, z: -12.1, unlocked: false },
  { x: 2.35, z: -12.1, unlocked: false },
];

const HYDRO_HEIGHTS = [
  { y: 0.72, unlocked: true },
  { y: 1.48, unlocked: true },
  { y: 2.24, unlocked: false },
  { y: 3.0, unlocked: false },
];

const _centerNDC = new THREE.Vector2(0, 0);
const _pointerNDC = new THREE.Vector2(0, 0);
const _hoverNDC = new THREE.Vector2(0, 0);
const _moveVec = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _colorC = new THREE.Color();

const VIP_CLIENT_NAMES = [
  'Chef Mirador VIP',
  'Restaurante Ático',
  'Hotel Horizonte',
  'Boutique Orgánica',
];

function createOrder(id: number, dayNumber: number, preferredCrop?: CropType): LocalOrder {
  const isVip = id >= 3 && (dayNumber >= 2 ? id % 2 === 1 : id % 3 === 0);
  const vipPool: CropType[] = ['tomato', 'strawberry'];
  const cropType =
    preferredCrop ||
    (isVip
      ? vipPool[(id + dayNumber) % vipPool.length]
      : CROP_ORDER[(id + Math.floor(Math.random() * CROP_ORDER.length)) % CROP_ORDER.length]);

  const required = isVip
    ? Math.min(5, 2 + (dayNumber >= 2 ? 1 : 0) + (id % 2))
    : Math.min(4, 1 + ((id + dayNumber) % 2) + (dayNumber > 2 ? 1 : 0));

  const dayScale = 1 + Math.min(0.9, (dayNumber - 1) * 0.16);
  const tierMult = isVip ? 0.75 : 0.48;
  const baseSell = CROPS[cropType].sellPrice;
  const bonusMoney = Math.round(required * baseSell * tierMult * dayScale);
  const bonusGoal = isVip ? (required >= 4 ? 3 : 2) : required >= 3 ? 2 : 1;
  const client = isVip
    ? VIP_CLIENT_NAMES[id % VIP_CLIENT_NAMES.length]
    : CLIENT_NAMES[id % CLIENT_NAMES.length];

  return {
    id,
    client,
    cropType,
    required,
    delivered: 0,
    bonusMoney,
    bonusGoal,
    tier: isVip ? 'vip' : 'local',
    scaledDay: dayNumber,
  };
}

function createInitialOrders(): LocalOrder[] {
  return [
    createOrder(1, 1, 'lettuce'),
    createOrder(2, 1, 'herb'),
    createOrder(3, 1, 'tomato'),
  ];
}

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadSavedProgress(): SavedProgress | null {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedProgress;
  } catch {
    return null;
  }
}

function resolveCircleAABB(
  pos: THREE.Vector3,
  radius: number,
  box: ColliderBox,
): void {
  const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq < radius * radius) {
    if (distSq > 0.00001) {
      const dist = Math.sqrt(distSq);
      const overlap = radius - dist;
      pos.x += (dx / dist) * overlap;
      pos.z += (dz / dist) * overlap;
    } else {
      const penLeft = Math.abs(pos.x - box.minX);
      const penRight = Math.abs(box.maxX - pos.x);
      const penTop = Math.abs(pos.z - box.minZ);
      const penBottom = Math.abs(box.maxZ - pos.z);
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);
      if (minPen === penLeft) pos.x = box.minX - radius;
      else if (minPen === penRight) pos.x = box.maxX + radius;
      else if (minPen === penTop) pos.z = box.minZ - radius;
      else pos.z = box.maxZ + radius;
    }
  }
}

function loadSavedLanguage(): Language {
  try {
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return raw === 'en' ? 'en' : 'es';
  } catch {
    return 'es';
  }
}

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [language, setLanguage] = useState<Language>(() => loadSavedLanguage());
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => Boolean(loadSavedProgress()));
  const [gameStarted, setGameStarted] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>('guest');
  const [lastCloudSyncError, setLastCloudSyncError] = useState<string | null>(null);
  const [hudCloudOpen, setHudCloudOpen] = useState(false);

  const [money, setMoney] = useState(5500);
  const [goalCount, setGoalCount] = useState(0);
  const [harvestedBasket, setHarvestedBasket] = useState<HarvestedItem[]>([]);
  const [basketPacked, setBasketPacked] = useState(false);
  const [currentTool, setCurrentTool] = useState<ToolType>('trowel');
  const [selectedCrop, setSelectedCrop] = useState<CropType>('lettuce');
  const [objectiveKey, setObjectiveKey] = useState<ObjectiveKey>('prepare');
  const [waterLevel, setWaterLevel] = useState(100);
  const [maxWater, setMaxWater] = useState(100);
  const [seeds, setSeeds] = useState<SeedInventory>({ ...DEFAULT_SEEDS });
  const [fertilizerCount, setFertilizerCount] = useState(10);
  const [upgrades, setUpgrades] = useState<GameUpgrades>({ ...DEFAULT_UPGRADES });
  const [orders, setOrders] = useState<LocalOrder[]>(() => createInitialOrders());
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [day1HintStep, setDay1HintStep] = useState(0);
  const [hintDismissed, setHintDismissed] = useState(false);

  const [dayStats, setDayStats] = useState<DayStats>({
    dayNumber: 1,
    dayTime: 0,
    harvestedToday: 0,
    earnedToday: 0,
    plantedToday: 0,
    ordersCompletedToday: 0,
    totalHarvested: 0,
    totalEarned: 0,
    totalOrdersCompleted: 0,
  });

  const [reticleTarget, setReticleTarget] = useState<ReticleTarget | null>(null);
  const [notices, setNotices] = useState<FloatingNotice[]>([]);
  const [savedIndicator, setSavedIndicator] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [daySummaryOpen, setDaySummaryOpen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const joystickKnobRef = useRef<HTMLDivElement | null>(null);
  const useBtnPointerHandledRef = useRef(false);
  const noticeIdRef = useRef(1);
  const noticeTimersRef = useRef<Set<number>>(new Set());
  const savedBadgeTimerRef = useRef<number | null>(null);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const localSaveTimerRef = useRef<number | null>(null);
  const isSoftwareGlRef = useRef(false);
  const isMountedRef = useRef(true);
  const firebaseUserRef = useRef<User | null>(null);
  const languageRef = useRef<Language>(language);

  const hud = HUD_COPY[language];
  const objective = hud.objectives[objectiveKey];
  const totalSeeds = seeds.lettuce + seeds.herb + seeds.tomato + seeds.strawberry;
  const basketCount = harvestedBasket.length;
  const basketCapacity = getEffectiveBasketCapacity(upgrades);
  const harvestBonusPct = getHarvestBonusPct(upgrades);
  const basketValue = harvestedBasket.reduce((acc, item) => acc + item.value, 0);

  const showTouchControls =
    settings.controlMode === 'touch' ||
    (settings.controlMode === 'auto' && isTouchDevice);

  const isPaused =
    !gameStarted || settingsOpen || shopOpen || tutorialOpen || daySummaryOpen || ordersOpen || hudCloudOpen;

  const pushNotice = useCallback((text: string, tone: FloatingNotice['tone'] = 'info') => {
    if (!isMountedRef.current) return;
    const id = noticeIdRef.current++;
    setNotices((prev) => [...prev.slice(-2), { id, text, tone }]);
    const timerId = window.setTimeout(() => {
      noticeTimersRef.current.delete(timerId);
      if (isMountedRef.current) {
        setNotices((prev) => prev.filter((n) => n.id !== id));
      }
    }, 2500);
    noticeTimersRef.current.add(timerId);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const noticeTimers = noticeTimersRef.current;
    return () => {
      isMountedRef.current = false;
      if (savedBadgeTimerRef.current) {
        window.clearTimeout(savedBadgeTimerRef.current);
        savedBadgeTimerRef.current = null;
      }
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
        cloudSyncTimerRef.current = null;
      }
      if (localSaveTimerRef.current) {
        window.clearTimeout(localSaveTimerRef.current);
        localSaveTimerRef.current = null;
      }
      noticeTimers.forEach((tId) => window.clearTimeout(tId));
      noticeTimers.clear();
    };
  }, []);

  useEffect(() => {
    soundFX.enabled = !settings.muted;
    soundFX.volume = settings.sfxVolume;
  }, [settings.muted, settings.sfxVolume]);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const detect = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
      const fine = window.matchMedia?.('(pointer: fine)')?.matches ?? false;
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchDevice(
        coarse || (hasTouch && !fine) || window.innerWidth < 768,
      );
    };
    detect();
    const coarseMq = window.matchMedia?.('(pointer: coarse)');
    const fineMq = window.matchMedia?.('(pointer: fine)');
    window.addEventListener('resize', detect);
    coarseMq?.addEventListener?.('change', detect);
    fineMq?.addEventListener?.('change', detect);
    return () => {
      window.removeEventListener('resize', detect);
      coarseMq?.removeEventListener?.('change', detect);
      fineMq?.removeEventListener?.('change', detect);
    };
  }, []);

  // Mutable game refs accessed by Three.js loop
  const gameRef = useRef({
    isPaused: true,
    modalBlockingShop: false,
    modalBlockingOrders: false,
    gameStarted: false,
    showTouchControls: false,
    settings: DEFAULT_SETTINGS,
    money: 5500,
    goalCount: 0,
    harvestedBasket: [] as HarvestedItem[],
    basketPacked: false,
    basketCapacity: 6,
    currentTool: 'trowel' as ToolType,
    selectedCrop: 'lettuce' as CropType,
    waterLevel: 100,
    maxWater: 100,
    seeds: { ...DEFAULT_SEEDS } as SeedInventory,
    fertilizerCount: 10,
    upgrades: { ...DEFAULT_UPGRADES } as GameUpgrades,
    orders: createInitialOrders(),
    nextOrderId: 4,
    dayNumber: 1,
    dayTime: 0,
    nightNotified: false,
    harvestedToday: 0,
    earnedToday: 0,
    plantedToday: 0,
    ordersCompletedToday: 0,
    totalHarvested: 0,
    totalEarned: 0,
    totalOrdersCompleted: 0,
    tutorialStep: 0,
    plots: [] as RuntimePlot[],
    staticColliders: [] as ColliderBox[],
    interactables: [] as THREE.Object3D[],
    playerPos: new THREE.Vector3(0, 1.62, 5.4),
    playerYaw: 0,
    playerPitch: -0.05,
    renderYaw: 0,
    renderPitch: -0.05,
    keys: {
      w: false,
      s: false,
      a: false,
      d: false,
      arrowLeft: false,
      arrowRight: false,
      arrowUp: false,
      arrowDown: false,
    },
    touchMoveX: 0,
    touchMoveZ: 0,
    joystickTouchId: null as number | null,
    joystickOrigin: { x: 0, y: 0 },
    lookTouchId: null as number | null,
    lookLast: { x: 0, y: 0 },
    toolSwingTimer: 0,
    walkBobTimer: 0,
    autoIrrigateTimer: 0,
    lastReticleKey: '',
    lastDayUiSync: -1,
    camera: null as THREE.PerspectiveCamera | null,
    renderer: null as THREE.WebGLRenderer | null,
    scene: null as THREE.Scene | null,
    envTexture: null as THREE.Texture | null,
    skyMesh: null as THREE.Mesh | null,
    starsMat: null as THREE.PointsMaterial | null,
    lampMats: [] as THREE.MeshStandardMaterial[],
    lampHalos: [] as THREE.Sprite[],
    lampHaloMats: [] as THREE.SpriteMaterial[],
    lights: {
      hemi: null as THREE.HemisphereLight | null,
      sun: null as THREE.DirectionalLight | null,
      rim: null as THREE.DirectionalLight | null,
      lamps: [] as THREE.PointLight[],
    },
    toolRig: null as ReturnType<typeof buildFirstPersonToolRig> | null,
    particles: null as ParticleBurstManager | null,
    triggerActionFn: null as (() => void) | null,
    refreshPlotFn: null as ((plot: RuntimePlot) => void) | null,
    syncUnlocksFn: null as ((u: GameUpgrades) => void) | null,
  });

  // Sync React state into gameRef
  useEffect(() => {
    const g = gameRef.current;
    g.isPaused = isPaused;
    g.modalBlockingShop = settingsOpen || tutorialOpen || daySummaryOpen || ordersOpen || hudCloudOpen;
    g.modalBlockingOrders = settingsOpen || tutorialOpen || daySummaryOpen || shopOpen || hudCloudOpen;
    g.gameStarted = gameStarted;
    g.showTouchControls = showTouchControls;
    g.settings = settings;
    g.money = money;
    g.goalCount = goalCount;
    g.harvestedBasket = harvestedBasket;
    g.basketPacked = basketPacked;
    g.basketCapacity = basketCapacity;
    g.currentTool = currentTool;
    g.selectedCrop = selectedCrop;
    g.waterLevel = waterLevel;
    g.maxWater = maxWater;
    g.seeds = seeds;
    g.fertilizerCount = fertilizerCount;
    g.upgrades = upgrades;
    g.orders = orders;
    g.dayNumber = dayStats.dayNumber;
    g.harvestedToday = dayStats.harvestedToday;
    g.earnedToday = dayStats.earnedToday;
    g.plantedToday = dayStats.plantedToday;
    g.ordersCompletedToday = dayStats.ordersCompletedToday;
    g.totalHarvested = dayStats.totalHarvested ?? dayStats.harvestedToday;
    g.totalEarned = dayStats.totalEarned ?? dayStats.earnedToday;
    g.totalOrdersCompleted = dayStats.totalOrdersCompleted ?? dayStats.ordersCompletedToday;

    if (!settings.pointerLockMode && document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    if (isPaused) {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      if (g.renderer?.domElement) {
        g.renderer.domElement.style.cursor = 'default';
      }
      g.keys.w = false;
      g.keys.s = false;
      g.keys.a = false;
      g.keys.d = false;
      g.keys.arrowLeft = false;
      g.keys.arrowRight = false;
      g.keys.arrowUp = false;
      g.keys.arrowDown = false;
      g.touchMoveX = 0;
      g.touchMoveZ = 0;
      g.joystickTouchId = null;
      g.lookTouchId = null;
      if (joystickKnobRef.current) {
        joystickKnobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
      }
    }

    if (g.toolRig) {
      (Object.keys(g.toolRig.tools) as ToolType[]).forEach((k) => {
        g.toolRig!.tools[k].visible = k === currentTool;
      });
    }

    g.syncUnlocksFn?.(upgrades);
  }, [
    isPaused,
    gameStarted,
    showTouchControls,
    settings,
    money,
    goalCount,
    harvestedBasket,
    basketPacked,
    basketCapacity,
    currentTool,
    selectedCrop,
    waterLevel,
    maxWater,
    seeds,
    fertilizerCount,
    upgrades,
    orders,
    dayStats.dayNumber,
    dayStats.harvestedToday,
    dayStats.earnedToday,
    dayStats.plantedToday,
    dayStats.ordersCompletedToday,
    dayStats.totalHarvested,
    dayStats.totalEarned,
    dayStats.totalOrdersCompleted,
    settingsOpen,
    tutorialOpen,
    daySummaryOpen,
    ordersOpen,
    shopOpen,
    hudCloudOpen,
  ]);

  // Apply live graphics settings
  useEffect(() => {
    const g = gameRef.current;
    if (g.camera) {
      g.camera.fov = settings.fov;
      g.camera.updateProjectionMatrix();
    }
    if (g.renderer) {
      g.renderer.toneMappingExposure = 0.85 * settings.brightness;
      const enableShadows = !isSoftwareGlRef.current && settings.graphicsQuality === 'high';
      g.renderer.shadowMap.enabled = enableShadows;
      g.renderer.shadowMap.autoUpdate = enableShadows;
      if (enableShadows) g.renderer.shadowMap.needsUpdate = true;
      if (g.lights.sun) g.lights.sun.castShadow = enableShadows;
      const maxDpr = isSoftwareGlRef.current
        ? 1
        : settings.graphicsQuality === 'low'
        ? 1
        : settings.graphicsQuality === 'medium'
        ? 1.5
        : 2;
      g.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    }
    if (g.scene) {
      g.scene.environment = settings.graphicsQuality === 'low' ? null : g.envTexture;
    }
    g.plots.forEach((p) => g.refreshPlotFn?.(p));
  }, [settings.fov, settings.brightness, settings.graphicsQuality]);

  const buildProgressSnapshot = useCallback((): SavedProgress => {
    const g = gameRef.current;
    return {
      money: g.money,
      goalCount: g.goalCount,
      waterLevel: g.waterLevel,
      maxWater: g.maxWater,
      seeds: { ...g.seeds },
      fertilizerCount: g.fertilizerCount,
      harvestedBasket: [...g.harvestedBasket],
      basketPacked: g.basketPacked,
      selectedCrop: g.selectedCrop,
      upgrades: { ...g.upgrades },
      orders: [...g.orders],
      nextOrderId: g.nextOrderId,
      dayStats: {
        dayNumber: g.dayNumber,
        dayTime: g.dayTime,
        harvestedToday: g.harvestedToday,
        earnedToday: g.earnedToday,
        plantedToday: g.plantedToday,
        ordersCompletedToday: g.ordersCompletedToday,
        totalHarvested: g.totalHarvested,
        totalEarned: g.totalEarned,
        totalOrdersCompleted: g.totalOrdersCompleted,
      },
      plots: g.plots.map((p) => ({
        id: p.id,
        kind: p.kind,
        state: p.state,
        cropType: p.cropType,
        growth: p.growth,
        watered: p.watered,
        bonusYield: p.bonusYield,
        unlocked: p.unlocked,
      })),
      playerPos: { x: g.playerPos.x, z: g.playerPos.z },
      playerYaw: g.playerYaw,
      playerPitch: g.playerPitch,
      tutorialStep: g.tutorialStep,
    };
  }, []);

  const syncNowToCloud = useCallback(async () => {
    const activeUser = firebaseUserRef.current;
    if (!activeUser || !isMountedRef.current) return;
    setCloudStatus('syncing');
    setLastCloudSyncError(null);
    const snapshot = buildProgressSnapshot();
    try {
      await saveCloudProgress(
        activeUser.uid,
        activeUser.email || '',
        languageRef.current,
        snapshot,
      );
      if (!isMountedRef.current || firebaseUserRef.current?.uid !== activeUser.uid) return;
      setCloudStatus('synced');
    } catch (err) {
      if (!isMountedRef.current || firebaseUserRef.current?.uid !== activeUser.uid) return;
      setCloudStatus('error');
      setLastCloudSyncError(err instanceof Error ? err.message : String(err));
    }
  }, [buildProgressSnapshot]);

  const saveProgress = useCallback(
    (immediateCloud = false) => {
      if (!isMountedRef.current) return;
      const payload = buildProgressSnapshot();
      try {
        localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
        setHasSavedGame(true);
        setSavedIndicator(true);
        if (savedBadgeTimerRef.current) window.clearTimeout(savedBadgeTimerRef.current);
        savedBadgeTimerRef.current = window.setTimeout(() => {
          savedBadgeTimerRef.current = null;
          if (isMountedRef.current) setSavedIndicator(false);
        }, 2000);
      } catch {
        // Ignore storage errors
      }

      if (firebaseUserRef.current) {
        if (cloudSyncTimerRef.current) {
          window.clearTimeout(cloudSyncTimerRef.current);
          cloudSyncTimerRef.current = null;
        }
        if (immediateCloud) {
          void syncNowToCloud();
        } else {
          cloudSyncTimerRef.current = window.setTimeout(() => {
            cloudSyncTimerRef.current = null;
            void syncNowToCloud();
          }, 900);
        }
      }
    },
    [buildProgressSnapshot, syncNowToCloud],
  );

  // Schedule auto-save after state commits (or save immediately when refs are already synced)
  const scheduleAutoSave = useCallback(
    (immediate = false) => {
      if (localSaveTimerRef.current) {
        window.clearTimeout(localSaveTimerRef.current);
        localSaveTimerRef.current = null;
      }
      if (immediate) {
        saveProgress(true);
        return;
      }
      localSaveTimerRef.current = window.setTimeout(() => {
        localSaveTimerRef.current = null;
        saveProgress(false);
      }, 60);
    },
    [saveProgress],
  );

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      firebaseUserRef.current = user;
      setFirebaseUser(user);
      if (!user) {
        if (cloudSyncTimerRef.current) {
          window.clearTimeout(cloudSyncTimerRef.current);
          cloudSyncTimerRef.current = null;
        }
        setCloudStatus('guest');
        setLastCloudSyncError(null);
      } else {
        setCloudStatus('synced');
      }
    });
    return () => unsubscribe();
  }, []);

  const resetStateToDefaults = useCallback((clearLocalSave: boolean) => {
    const g = gameRef.current;
    if (localSaveTimerRef.current) {
      window.clearTimeout(localSaveTimerRef.current);
      localSaveTimerRef.current = null;
    }
    if (cloudSyncTimerRef.current) {
      window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    if (clearLocalSave) {
      try {
        localStorage.removeItem(SAVE_STORAGE_KEY);
      } catch {
        // Ignore
      }
      setHasSavedGame(false);
    }

    g.money = 5500;
    g.goalCount = 0;
    g.harvestedBasket = [];
    g.basketPacked = false;
    g.waterLevel = 100;
    g.maxWater = 100;
    g.basketCapacity = 6;
    g.seeds = { ...DEFAULT_SEEDS };
    g.fertilizerCount = 10;
    g.selectedCrop = 'lettuce';
    g.currentTool = 'trowel';
    g.upgrades = { ...DEFAULT_UPGRADES };
    const freshOrders = createInitialOrders();
    g.orders = freshOrders;
    g.nextOrderId = 4;
    g.dayNumber = 1;
    g.dayTime = 0;
    g.harvestedToday = 0;
    g.earnedToday = 0;
    g.plantedToday = 0;
    g.ordersCompletedToday = 0;
    g.totalHarvested = 0;
    g.totalEarned = 0;
    g.totalOrdersCompleted = 0;
    g.nightNotified = false;
    g.lastDayUiSync = 0;
    g.autoIrrigateTimer = 0;
    g.toolSwingTimer = 0;
    g.walkBobTimer = 0;
    g.lastReticleKey = '';
    g.tutorialStep = 0;
    g.playerPos.set(0, 1.62, 5.4);
    g.playerYaw = 0;
    g.playerPitch = -0.05;
    g.renderYaw = 0;
    g.renderPitch = -0.05;
    g.keys = {
      w: false,
      s: false,
      a: false,
      d: false,
      arrowLeft: false,
      arrowRight: false,
      arrowUp: false,
      arrowDown: false,
    };
    g.touchMoveX = 0;
    g.touchMoveZ = 0;
    g.joystickTouchId = null;
    g.lookTouchId = null;

    setMoney(5500);
    setGoalCount(0);
    setHarvestedBasket([]);
    setBasketPacked(false);
    setWaterLevel(100);
    setMaxWater(100);
    setSeeds({ ...DEFAULT_SEEDS });
    setFertilizerCount(10);
    setSelectedCrop('lettuce');
    setCurrentTool('trowel');
    setUpgrades({ ...DEFAULT_UPGRADES });
    setOrders(freshOrders);
    setDayStats({
      dayNumber: 1,
      dayTime: 0,
      harvestedToday: 0,
      earnedToday: 0,
      plantedToday: 0,
      ordersCompletedToday: 0,
      totalHarvested: 0,
      totalEarned: 0,
      totalOrdersCompleted: 0,
    });
    setObjectiveKey('prepare');
    setDay1HintStep(0);
    setHintDismissed(false);
    setReticleTarget(null);
    if (joystickKnobRef.current) {
      joystickKnobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
    setSettingsOpen(false);
    setShopOpen(false);
    setOrdersOpen(false);
    setTutorialOpen(false);
    setDaySummaryOpen(false);
    setHudCloudOpen(false);

    g.syncUnlocksFn?.(DEFAULT_UPGRADES);
    g.plots.forEach((p) => {
      p.state = p.kind === 'hydroponic' ? 'plowed' : 'dry';
      p.cropType = 'lettuce';
      p.growth = 0;
      p.watered = false;
      p.bonusYield = false;
      p.unlocked =
        p.kind === 'bed'
          ? BED_POSITIONS[p.id]?.unlocked ?? true
          : HYDRO_HEIGHTS[p.id - BED_POSITIONS.length]?.unlocked ?? true;
      p.lastCropKey = undefined;
      g.refreshPlotFn?.(p);
    });
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
    } finally {
      firebaseUserRef.current = null;
      if (isMountedRef.current) {
        resetStateToDefaults(true);
        setFirebaseUser(null);
        setCloudStatus('guest');
        setLastCloudSyncError(null);
        setGameStarted(false);
      }
    }
  }, [resetStateToDefaults]);

  const handleChangeLanguage = useCallback((nextLang: Language) => {
    setLanguage(nextLang);
    languageRef.current = nextLang;
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
    } catch {
      // Ignore
    }
    const user = firebaseUserRef.current;
    if (user) {
      void ensureUserProfile(user.uid, user.email || '', nextLang, true).catch(() => {});
    }
  }, []);

  const applyProgress = useCallback((saved: SavedProgress) => {
    const g = gameRef.current;
    const restoredUpgrades = normalizeUpgrades(saved.upgrades);
    const effectiveMaxWater = Math.max(
      Number.isFinite(saved.maxWater) ? saved.maxWater : 100,
      getEffectiveWaterCapacity(restoredUpgrades),
    );
    const effectiveBasketCap = getEffectiveBasketCapacity(restoredUpgrades);
    const safeMoney = Number.isFinite(saved.money) ? Math.max(0, saved.money) : 5500;
    const safeGoal = Number.isFinite(saved.goalCount) ? Math.max(0, saved.goalCount) : 0;
    const safeFert = Number.isFinite(saved.fertilizerCount) ? Math.max(0, saved.fertilizerCount) : 10;
    const clampedWater = Math.min(
      effectiveMaxWater,
      Math.max(0, Number.isFinite(saved.waterLevel) ? saved.waterLevel : effectiveMaxWater),
    );
    const mergedSeeds: SeedInventory = { ...DEFAULT_SEEDS, ...(saved.seeds || {}) };
    const restoredBasket = Array.isArray(saved.harvestedBasket) ? saved.harvestedBasket : [];
    const restoredPacked = Boolean(saved.basketPacked);
    const restoredCrop: CropType =
      saved.selectedCrop && saved.selectedCrop in CROPS ? saved.selectedCrop : 'lettuce';

    g.money = safeMoney;
    g.goalCount = safeGoal;
    g.waterLevel = clampedWater;
    g.maxWater = effectiveMaxWater;
    g.seeds = mergedSeeds;
    g.fertilizerCount = safeFert;
    g.harvestedBasket = restoredBasket;
    g.basketPacked = restoredPacked;
    g.selectedCrop = restoredCrop;
    g.basketCapacity = effectiveBasketCap;
    g.upgrades = restoredUpgrades;
    g.lastReticleKey = '';

    setMoney(safeMoney);
    setGoalCount(safeGoal);
    setWaterLevel(clampedWater);
    setMaxWater(effectiveMaxWater);
    setSeeds(mergedSeeds);
    setFertilizerCount(safeFert);
    setHarvestedBasket(restoredBasket);
    setBasketPacked(restoredPacked);
    setSelectedCrop(restoredCrop);
    setUpgrades(restoredUpgrades);
    setObjectiveKey(
      safeGoal >= GOAL_TARGET ? 'goal_done' : safeGoal > 0 ? 'goal_active' : 'prepare',
    );

    const restoredOrders =
      Array.isArray(saved.orders) && saved.orders.length > 0
        ? saved.orders.map((ord) => ({
            ...ord,
            cropType: ord.cropType in CROPS ? ord.cropType : 'lettuce',
          }))
        : createInitialOrders();
    setOrders(restoredOrders);
    g.orders = restoredOrders;
    if (saved.nextOrderId && Number.isFinite(saved.nextOrderId)) {
      g.nextOrderId = Math.max(1, saved.nextOrderId);
    }

    const ds = saved.dayStats || {
      dayNumber: 1,
      dayTime: 0,
      harvestedToday: 0,
      earnedToday: 0,
      plantedToday: 0,
      ordersCompletedToday: 0,
    };
    g.dayNumber = Math.max(1, Number(ds.dayNumber ?? 1));
    g.dayTime = Math.min(1, Math.max(0, Number(ds.dayTime || 0)));
    g.lastDayUiSync = g.dayTime;
    g.harvestedToday = Math.max(0, Number(ds.harvestedToday ?? 0));
    g.earnedToday = Math.max(0, Number(ds.earnedToday ?? 0));
    g.plantedToday = Math.max(0, Number(ds.plantedToday ?? 0));
    g.ordersCompletedToday = Math.max(0, Number(ds.ordersCompletedToday ?? 0));
    g.totalHarvested = Math.max(g.harvestedToday, Number(ds.totalHarvested ?? g.harvestedToday));
    g.totalEarned = Math.max(g.earnedToday, Number(ds.totalEarned ?? g.earnedToday));
    g.totalOrdersCompleted = Math.max(
      g.ordersCompletedToday,
      Number(ds.totalOrdersCompleted ?? g.ordersCompletedToday),
    );
    g.nightNotified = g.dayTime >= 0.95;
    setDayStats({
      dayNumber: g.dayNumber,
      dayTime: g.dayTime,
      harvestedToday: g.harvestedToday,
      earnedToday: g.earnedToday,
      plantedToday: g.plantedToday,
      ordersCompletedToday: g.ordersCompletedToday,
      totalHarvested: g.totalHarvested,
      totalEarned: g.totalEarned,
      totalOrdersCompleted: g.totalOrdersCompleted,
    });

    const px = Number.isFinite(saved.playerPos?.x) ? saved.playerPos.x : 0;
    const pz = Number.isFinite(saved.playerPos?.z) ? saved.playerPos.z : 5.4;
    g.playerPos.set(
      Math.max(-5.35, Math.min(5.35, px)),
      1.62,
      Math.max(-14.2, Math.min(7.2, pz)),
    );
    g.playerYaw = Number.isFinite(saved.playerYaw) ? saved.playerYaw : 0;
    g.playerPitch = Math.max(
      -MAX_PITCH,
      Math.min(MAX_PITCH, Number.isFinite(saved.playerPitch) ? saved.playerPitch : -0.05),
    );
    g.renderYaw = g.playerYaw;
    g.renderPitch = g.playerPitch;
    const restoredTutorialStep = Math.max(0, Math.min(4, Number(saved.tutorialStep || 0)));
    g.tutorialStep = restoredTutorialStep;
    setDay1HintStep(restoredTutorialStep);
    setHintDismissed(restoredTutorialStep >= 4);

    g.syncUnlocksFn?.(restoredUpgrades);

    if (Array.isArray(saved.plots)) {
      saved.plots.forEach((sp: PlotSaveData) => {
        const plot = g.plots.find((p) => p.id === sp.id);
        if (plot) {
          plot.state = sp.state;
          plot.cropType = sp.cropType in CROPS ? sp.cropType : 'lettuce';
          plot.growth = Number.isFinite(sp.growth) ? Math.max(0, Math.min(100, sp.growth)) : 0;
          plot.watered = Boolean(sp.watered);
          plot.bonusYield = Boolean(sp.bonusYield);
          plot.unlocked = Boolean(sp.unlocked);
          plot.lastCropKey = undefined;
          g.refreshPlotFn?.(plot);
        }
      });
    }
  }, []);

  const resetGame = useCallback(() => {
    resetStateToDefaults(true);
    if (firebaseUserRef.current) {
      scheduleAutoSave(true);
    }
    pushNotice(
      languageRef.current === 'en' ? 'Game reset from scratch' : 'Partida reiniciada desde cero',
      'info',
    );
  }, [pushNotice, resetStateToDefaults, scheduleAutoSave]);

  // Main Three.js Scene & Loop Initialization
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();
    isSoftwareGlRef.current = isSoftwareGl;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const initQuality = gameRef.current.settings.graphicsQuality;
    const initMaxDpr = isSoftwareGl
      ? 1
      : initQuality === 'low'
      ? 1
      : initQuality === 'medium'
      ? 1.5
      : 2;

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, initMaxDpr));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85 * gameRef.current.settings.brightness;
    const enableInitShadows = !isSoftwareGl && initQuality === 'high';
    renderer.shadowMap.enabled = enableInitShadows;
    renderer.shadowMap.autoUpdate = enableInitShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2d1810);
    scene.fog = new THREE.FogExp2(0x3a2012, 0.014);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    if (gameRef.current.settings.graphicsQuality !== 'low') {
      scene.environment = envTexture;
    }

    const camera = new THREE.PerspectiveCamera(
      gameRef.current.settings.fov,
      width / height,
      0.1,
      140,
    );
    camera.rotation.order = 'YXZ';
    camera.position.copy(gameRef.current.playerPos);

    const toolRig = buildFirstPersonToolRig();
    camera.add(toolRig.root);
    scene.add(camera);

    const particles = new ParticleBurstManager(scene);

    const g = gameRef.current;
    g.camera = camera;
    g.renderer = renderer;
    g.scene = scene;
    g.envTexture = envTexture;
    g.toolRig = toolRig;
    g.particles = particles;

    // Dynamic Lighting
    const hemiLight = new THREE.HemisphereLight(0xffe9c7, 0x6b4226, 1.05);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffb347, 2.2);
    sunLight.position.set(12, 11, -14);
    sunLight.castShadow = renderer.shadowMap.enabled;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 45;
    sunLight.shadow.camera.left = -12;
    sunLight.shadow.camera.right = 12;
    sunLight.shadow.camera.top = 12;
    sunLight.shadow.camera.bottom = -12;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xf472b6, 0.55);
    rimLight.position.set(-10, 6, 10);
    scene.add(rimLight);

    const lamp1 = new THREE.PointLight(0xffd27d, 1.4, 15, 1.4);
    lamp1.position.set(0, 4.7, -1.5);
    scene.add(lamp1);

    const lamp2 = new THREE.PointLight(0xffd27d, 1.4, 15, 1.4);
    lamp2.position.set(0, 4.7, -9.5);
    scene.add(lamp2);

    const lamp3 = new THREE.PointLight(0xffd27d, 1.2, 12, 1.5);
    lamp3.position.set(3.2, 3.6, -5.5);
    scene.add(lamp3);

    g.lights = { hemi: hemiLight, sun: sunLight, rim: rimLight, lamps: [lamp1, lamp2, lamp3] };

    // Textures
    const maxAniso = isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy();
    const floorWoodTex = createWoodTexture('#593921', '#362011', 10, maxAniso);
    floorWoodTex.repeat.set(3, 4);
    const floorWoodBumpTex = createWoodBumpTexture(10, maxAniso);
    floorWoodBumpTex.repeat.set(3, 4);

    const frameWoodTex = createWoodTexture('#724729', '#442613', 5, maxAniso);
    const frameWoodBumpTex = createWoodBumpTexture(5, maxAniso);
    const brushedMetalTex = createBrushedMetalTexture(maxAniso);
    const hydroPipeTex = createHydroPipeTexture(maxAniso);
    const skyTex = createSunsetSkyTexture();
    const cityTex = createCityFacadeTexture();

    const soilDryTex = createSoilTexture('dry', maxAniso);
    const soilPlowedTex = createSoilTexture('plowed', maxAniso);
    const soilWetTex = createSoilTexture('wet', maxAniso);
    const { furrowBumpTex, wetRoughnessTex } = createSoilDetailTextures(maxAniso);

    const glowHaloTex = createGlowHaloTexture();
    const ambientMoteTex = createAmbientMoteTexture();
    const sunbeamTex = createSunbeamTexture();
    const waterBadgeTex = createStatusBadgeTexture('water');
    const readyBadgeTex = createStatusBadgeTexture('ready');

    const waterBadgeMat = new THREE.SpriteMaterial({
      map: waterBadgeTex,
      transparent: true,
      depthWrite: false,
    });
    const readyBadgeMat = new THREE.SpriteMaterial({
      map: readyBadgeTex,
      transparent: true,
      depthWrite: false,
    });

    // Sky Dome + Starfield
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      color: 0xffffff,
      side: THREE.BackSide,
      fog: false,
    });
    const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(85, 32, 20), skyMat);
    scene.add(skyMesh);
    g.skyMesh = skyMesh;

    const starCount = 260;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * (Math.PI * 0.42);
      const r = 74;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi) + 4;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starsMat = new THREE.PointsMaterial({
      color: 0xfffbeb,
      size: 0.48,
      transparent: true,
      opacity: 0,
      fog: false,
    });
    scene.add(new THREE.Points(starGeo, starsMat));
    g.starsMat = starsMat;

    // Rooftop terrace & City Skyline
    const roofConcreteMat = new THREE.MeshStandardMaterial({ color: 0x3f3a36, roughness: 0.9 });
    const rooftopDeck = new THREE.Mesh(new THREE.PlaneGeometry(42, 46), roofConcreteMat);
    rooftopDeck.rotation.x = -Math.PI / 2;
    rooftopDeck.position.y = -0.03;
    scene.add(rooftopDeck);

    const cityMat = new THREE.MeshBasicMaterial({ map: cityTex });
    for (let i = 0; i < 28; i++) {
      const bw = 2.8 + ((i * 7) % 4);
      const bh = 10 + ((i * 13) % 18);
      const building = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 2.8), cityMat);
      const angle = (i / 28) * Math.PI * 2;
      const dist = 28 + (i % 3) * 6;
      building.position.set(Math.cos(angle) * dist, bh / 2 - 4, Math.sin(angle) * dist - 4);
      building.lookAt(0, bh / 2 - 4, -4);
      scene.add(building);
    }

    // Greenhouse Floor & Frame
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorWoodTex,
      bumpMap: floorWoodBumpTex,
      bumpScale: 0.025,
      roughness: 0.72,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 23), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -3.5);
    floor.receiveShadow = true;
    scene.add(floor);

    const woodMat = new THREE.MeshStandardMaterial({
      map: frameWoodTex,
      bumpMap: frameWoodBumpTex,
      bumpScale: 0.02,
      roughness: 0.68,
      metalness: 0.04,
    });
    const metalBracketMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      map: brushedMetalTex,
      metalness: 0.8,
      roughness: 0.32,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff3e0,
      transparent: true,
      opacity: 0.18,
      roughness: 0.08,
      metalness: 0.1,
      depthWrite: false,
    });

    const ghWidth = 12;
    const ghZStart = -15;
    const ghZEnd = 8;
    const wallHeight = 4.2;

    const kneeWallL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, 23), woodMat);
    kneeWallL.position.set(-ghWidth / 2, 0.425, -3.5);
    scene.add(kneeWallL);

    const kneeWallR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, 23), woodMat);
    kneeWallR.position.set(ghWidth / 2, 0.425, -3.5);
    scene.add(kneeWallR);

    const kneeWallBack = new THREE.Mesh(new THREE.BoxGeometry(ghWidth, 0.85, 0.28), woodMat);
    kneeWallBack.position.set(0, 0.425, ghZStart);
    scene.add(kneeWallBack);

    for (let z = ghZStart; z <= ghZEnd; z += 3.83) {
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallHeight, 0.24), woodMat);
      pL.position.set(-ghWidth / 2, wallHeight / 2, z);
      pL.castShadow = true;
      scene.add(pL);

      const pR = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallHeight, 0.24), woodMat);
      pR.position.set(ghWidth / 2, wallHeight / 2, z);
      pR.castShadow = true;
      scene.add(pR);

      // Brushed metal structural gusset brackets at eave joints
      const bL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.28), metalBracketMat);
      bL.position.set(-ghWidth / 2 + 0.04, wallHeight - 0.1, z);
      scene.add(bL);

      const bR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.28), metalBracketMat);
      bR.position.set(ghWidth / 2 - 0.04, wallHeight - 0.1, z);
      scene.add(bR);

      const rafterLen = 6.35;
      const rL = new THREE.Mesh(new THREE.BoxGeometry(rafterLen, 0.18, 0.18), woodMat);
      rL.position.set(-ghWidth / 4, wallHeight + 0.95, z);
      rL.rotation.z = Math.atan2(1.9, ghWidth / 2);
      scene.add(rL);

      const rR = new THREE.Mesh(new THREE.BoxGeometry(rafterLen, 0.18, 0.18), woodMat);
      rR.position.set(ghWidth / 4, wallHeight + 0.95, z);
      rR.rotation.z = -Math.atan2(1.9, ghWidth / 2);
      scene.add(rR);
    }

    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 23.2), woodMat);
    ridgeBeam.position.set(0, wallHeight + 1.9, -3.5);
    scene.add(ridgeBeam);

    // Hanging Greenhouse Grow Lamps + Brushed Metal Hoods + Soft Additive Glow Halos
    const lampMats: THREE.MeshStandardMaterial[] = [];
    const lampHalos: THREE.Sprite[] = [];
    const lampHaloMats: THREE.SpriteMaterial[] = [];
    [-1.5, -5.5, -9.5, -13.0].forEach((lz) => {
      // Metallic suspension rods to ridge beam
      [-0.5, 0.5].forEach((rx) => {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.95, 6), metalBracketMat);
        rod.position.set(rx, 5.58, lz);
        scene.add(rod);
      });

      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.07, 0.42), metalBracketMat);
      hood.position.set(0, 5.14, lz);
      scene.add(hood);

      const lm = new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xffc864,
        emissiveIntensity: 0.6,
      });
      lampMats.push(lm);
      const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 0.3), lm);
      fixture.position.set(0, 5.09, lz);
      scene.add(fixture);

      const haloMat = new THREE.SpriteMaterial({
        map: glowHaloTex,
        color: 0xffd27d,
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(0, 4.95, lz);
      halo.scale.set(2.4, 1.5, 1);
      scene.add(halo);
      lampHalos.push(halo);
      lampHaloMats.push(haloMat);
    });
    g.lampMats = lampMats;
    g.lampHalos = lampHalos;
    g.lampHaloMats = lampHaloMats;

    const glassL = new THREE.Mesh(new THREE.PlaneGeometry(23, wallHeight - 0.85), glassMat);
    glassL.rotation.y = Math.PI / 2;
    glassL.position.set(-ghWidth / 2 + 0.05, 0.85 + (wallHeight - 0.85) / 2, -3.5);
    scene.add(glassL);

    const glassR = new THREE.Mesh(new THREE.PlaneGeometry(23, wallHeight - 0.85), glassMat);
    glassR.rotation.y = -Math.PI / 2;
    glassR.position.set(ghWidth / 2 - 0.05, 0.85 + (wallHeight - 0.85) / 2, -3.5);
    scene.add(glassR);

    const glassBack = new THREE.Mesh(new THREE.PlaneGeometry(ghWidth, wallHeight - 0.85), glassMat);
    glassBack.position.set(0, 0.85 + (wallHeight - 0.85) / 2, ghZStart + 0.05);
    scene.add(glassBack);

    const glassRoofL = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 23), glassMat);
    glassRoofL.rotation.x = Math.PI / 2;
    glassRoofL.rotation.y = Math.atan2(1.9, ghWidth / 2);
    glassRoofL.position.set(-ghWidth / 4, wallHeight + 0.92, -3.5);
    scene.add(glassRoofL);

    const glassRoofR = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 23), glassMat);
    glassRoofR.rotation.x = Math.PI / 2;
    glassRoofR.rotation.y = -Math.atan2(1.9, ghWidth / 2);
    glassRoofR.position.set(ghWidth / 4, wallHeight + 0.92, -3.5);
    scene.add(glassRoofR);

    // Subtle Atmospheric Details: Golden-Hour Sunbeams, Airborne Motes & Night Lamp Floor Pools
    const sunbeamMat = new THREE.MeshBasicMaterial({
      map: sunbeamTex,
      color: 0xffd580,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const sunbeamGeo = new THREE.PlaneGeometry(3.0, 3.8);
    sunbeamGeo.userData.shared = true;
    const sunbeamGroup = new THREE.Group();
    [-2.2, -6.8, -11.4].forEach((bz) => {
      const beam = new THREE.Mesh(sunbeamGeo, sunbeamMat);
      beam.position.set(1.65, 3.55, bz);
      beam.rotation.set(0, -0.35, 0.56);
      sunbeamGroup.add(beam);
    });
    scene.add(sunbeamGroup);

    const MOTE_COUNT = 42;
    const motePositions = new Float32Array(MOTE_COUNT * 3);
    const moteBase = new Float32Array(MOTE_COUNT * 3);
    const motePhase = new Float32Array(MOTE_COUNT);
    let moteSeed = 137;
    const nextMoteRand = () => {
      moteSeed = (moteSeed * 16807) % 2147483647;
      return (moteSeed - 1) / 2147483646;
    };
    for (let i = 0; i < MOTE_COUNT; i++) {
      const bx = (nextMoteRand() - 0.5) * 9.4;
      const by = 1.85 + nextMoteRand() * 2.55; // Kept above crops so visibility is never obscured
      const bz = -13.5 + nextMoteRand() * 19.0;
      moteBase[i * 3] = bx;
      moteBase[i * 3 + 1] = by;
      moteBase[i * 3 + 2] = bz;
      motePositions[i * 3] = bx;
      motePositions[i * 3 + 1] = by;
      motePositions[i * 3 + 2] = bz;
      motePhase[i] = nextMoteRand() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    const motePosAttr = new THREE.BufferAttribute(motePositions, 3);
    motePosAttr.setUsage(THREE.DynamicDrawUsage);
    moteGeo.setAttribute('position', motePosAttr);
    const moteMat = new THREE.PointsMaterial({
      map: ambientMoteTex,
      color: 0xfde68a,
      size: 0.14,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const ambientMotes = new THREE.Points(moteGeo, moteMat);
    ambientMotes.frustumCulled = false;
    scene.add(ambientMotes);

    const lampPoolMat = new THREE.MeshBasicMaterial({
      map: glowHaloTex,
      color: 0xffcf70,
      transparent: true,
      opacity: 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lampPoolGeo = new THREE.PlaneGeometry(4.2, 4.2);
    lampPoolGeo.userData.shared = true;
    const lampPoolGroup = new THREE.Group();
    [-1.5, -5.5, -9.5, -13.0].forEach((pz) => {
      const pool = new THREE.Mesh(lampPoolGeo, lampPoolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0, 0.012, pz);
      lampPoolGroup.add(pool);
    });
    scene.add(lampPoolGroup);

    const staticColliders: ColliderBox[] = [];
    const interactables: THREE.Object3D[] = [];
    const plots: RuntimePlot[] = [];
    const bedFrameMat = new THREE.MeshStandardMaterial({
      map: frameWoodTex,
      bumpMap: frameWoodBumpTex,
      bumpScale: 0.02,
      roughness: 0.72,
    });

    const refreshPlotVisual = (plot: RuntimePlot) => {
      const needsWaterNow = plot.unlocked && plot.state === 'growing' && !plot.watered;
      const isReadyNow = plot.unlocked && plot.state === 'ready';

      if (plot.kind === 'bed') {
        plot.group.visible = plot.unlocked;
        if (plot.soilMesh) {
          const mat = plot.soilMesh.material as THREE.MeshPhysicalMaterial;
          const quality = g.settings.graphicsQuality;
          const useBump = quality !== 'low';
          if (plot.state === 'dry') {
            mat.map = soilDryTex;
            mat.bumpMap = null;
            mat.roughnessMap = null;
            mat.roughness = 0.96;
            mat.metalness = 0.0;
            mat.clearcoat = 0.0;
          } else if (plot.watered) {
            mat.map = soilWetTex;
            mat.bumpMap = useBump ? furrowBumpTex : null;
            mat.bumpScale = useBump ? 0.04 : 0;
            mat.roughnessMap = quality === 'high' ? wetRoughnessTex : null;
            mat.roughness = 0.42;
            mat.metalness = quality === 'high' ? 0.06 : 0.02;
            mat.clearcoat = quality === 'high' ? 0.44 : quality === 'medium' ? 0.24 : 0.0;
            mat.clearcoatRoughness = 0.22;
          } else {
            mat.map = soilPlowedTex;
            mat.bumpMap = useBump ? furrowBumpTex : null;
            mat.bumpScale = useBump ? 0.045 : 0;
            mat.roughnessMap = null;
            mat.roughness = 0.88;
            mat.metalness = 0.0;
            mat.clearcoat = 0.0;
          }
          mat.needsUpdate = true;
        }
        if (plot.bedRimMesh) {
          const rimMat = plot.bedRimMesh.material as THREE.MeshStandardMaterial;
          if (isReadyNow) {
            plot.bedRimMesh.visible = true;
            if (plot.bonusYield) {
              rimMat.color.setHex(0xfacc15);
              rimMat.emissive.setHex(0xf59e0b);
              rimMat.emissiveIntensity = 0.78;
            } else {
              rimMat.color.setHex(0x4ade80);
              rimMat.emissive.setHex(0xeab308);
              rimMat.emissiveIntensity = 0.65;
            }
          } else if (needsWaterNow) {
            plot.bedRimMesh.visible = true;
            rimMat.color.setHex(0x38bdf8);
            rimMat.emissive.setHex(0x0284c7);
            rimMat.emissiveIntensity = 0.55;
          } else {
            plot.bedRimMesh.visible = false;
          }
        }
      } else {
        if (plot.pipeMesh) {
          const pMat = plot.pipeMesh.material as THREE.MeshStandardMaterial;
          pMat.color.setHex(plot.unlocked ? 0xf8fafc : 0x64748b);
        }
        if (plot.statusRing) {
          const rMat = plot.statusRing.material as THREE.MeshStandardMaterial;
          if (!plot.unlocked) {
            rMat.color.setHex(0x475569);
            rMat.emissive.setHex(0x000000);
          } else if (plot.state === 'ready') {
            if (plot.bonusYield) {
              rMat.color.setHex(0xfacc15);
              rMat.emissive.setHex(0xd97706);
            } else {
              rMat.color.setHex(0x4ade80);
              rMat.emissive.setHex(0x22c55e);
            }
          } else if (plot.watered) {
            rMat.color.setHex(0x38bdf8);
            rMat.emissive.setHex(0x0284c7);
          } else {
            rMat.color.setHex(0xf59e0b);
            rMat.emissive.setHex(0xd97706);
          }
        }
      }

      // Floating clean status indicator (Needs Water or Ready to Harvest)
      if (plot.indicatorSprite) {
        if (isReadyNow) {
          plot.indicatorSprite.visible = true;
          plot.indicatorSprite.material = readyBadgeMat;
        } else if (needsWaterNow) {
          plot.indicatorSprite.visible = true;
          plot.indicatorSprite.material = waterBadgeMat;
        } else {
          plot.indicatorSprite.visible = false;
        }
      }

      const nextCropKey = getCropVisualKey(plot);
      if (nextCropKey === plot.lastCropKey) {
        return;
      }
      plot.lastCropKey = nextCropKey;

      if (plot.cropGroup) {
        plot.cropGroup.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh && mesh.geometry && !mesh.geometry.userData?.shared) {
            mesh.geometry.dispose();
          }
        });
        plot.group.remove(plot.cropGroup);
        plot.cropGroup = null;
      }

      if (nextCropKey !== 'none') {
        const crop = buildCropCluster(
          plot.cropType,
          plot.growth,
          plot.state === 'ready',
          plot.kind,
          plot.id,
        );
        plot.group.add(crop);
        plot.cropGroup = crop;
      }
    };
    g.refreshPlotFn = refreshPlotVisual;

    // 1. Wooden Crop Beds
    const dripRailMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.4,
    });
    const dripNozzleMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
    });
    BED_POSITIONS.forEach((pos, idx) => {
      const plotGroup = new THREE.Group();
      plotGroup.position.set(pos.x, 0, pos.z);
      plotGroup.visible = pos.unlocked;

      const outerBox = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.56, 3.0), bedFrameMat);
      outerBox.position.y = 0.28;
      outerBox.castShadow = true;
      outerBox.receiveShadow = true;
      plotGroup.add(outerBox);

      // Metallic corner brackets on each wooden bed
      const cornerMat = metalBracketMat;
      [
        [-1.12, -1.47],
        [1.12, -1.47],
        [-1.12, 1.47],
        [1.12, 1.47],
      ].forEach(([cx, cz]) => {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.565, 0.1), cornerMat);
        brace.position.set(cx, 0.282, cz);
        plotGroup.add(brace);
      });

      // Subtle glowing inner highlight collar when bed needs water or is ready
      const bedRimMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.35,
      });
      const bedRimMesh = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.03, 2.84), bedRimMat);
      bedRimMesh.position.y = 0.566;
      bedRimMesh.visible = false;
      plotGroup.add(bedRimMesh);

      const soilMat = new THREE.MeshPhysicalMaterial({
        map: soilDryTex,
        roughness: 0.96,
        metalness: 0.0,
        clearcoat: 0.0,
      });
      const soilMesh = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.09, 2.72), soilMat);
      soilMesh.position.y = 0.565;
      soilMesh.receiveShadow = true;
      plotGroup.add(soilMesh);

      // Visible automatic drip irrigation rail + emitter nozzles (shown when Auto-Drip upgrade is unlocked)
      const dripLineGroup = new THREE.Group();
      const dripRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 2.5, 8),
        dripRailMat,
      );
      dripRail.rotation.x = Math.PI / 2;
      dripRail.position.set(0, 0.635, 0);
      dripLineGroup.add(dripRail);
      [-0.85, 0, 0.85].forEach((nz) => {
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.015, 0.06, 6), dripNozzleMat);
        nozzle.position.set(0, 0.615, nz);
        dripLineGroup.add(nozzle);
      });
      dripLineGroup.visible = false;
      plotGroup.add(dripLineGroup);

      const indicatorSprite = new THREE.Sprite(waterBadgeMat);
      indicatorSprite.position.set(0, 1.32, 0);
      indicatorSprite.scale.set(0.42, 0.42, 1);
      indicatorSprite.visible = false;
      plotGroup.add(indicatorSprite);

      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 1.15, 3.05),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.y = 0.58;
      hitMesh.userData = { kind: 'plot', id: idx };
      plotGroup.add(hitMesh);
      interactables.push(hitMesh);

      scene.add(plotGroup);

      plots.push({
        id: idx,
        kind: 'bed',
        x: pos.x,
        y: 0,
        z: pos.z,
        state: 'dry',
        cropType: 'lettuce',
        growth: 0,
        watered: false,
        bonusYield: false,
        unlocked: pos.unlocked,
        group: plotGroup,
        soilMesh,
        bedRimMesh,
        dripLineGroup,
        indicatorSprite,
        cropGroup: null,
        hitMesh,
        collider: {
          minX: pos.x - 1.15,
          maxX: pos.x + 1.15,
          minZ: pos.z - 1.5,
          maxZ: pos.z + 1.5,
        },
      });
    });

    // 2. Hydroponic Wall Rack
    const hydroSupportMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      map: brushedMetalTex,
      metalness: 0.78,
      roughness: 0.32,
    });
    const hydroRackFrame = new THREE.Group();
    hydroRackFrame.position.set(5.15, 0, -5.6);
    [-2.5, 2.5].forEach((sz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.4, 0.14), hydroSupportMat);
      post.position.set(0.12, 1.7, sz);
      post.castShadow = true;
      hydroRackFrame.add(post);
    });
    const reservoir = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 5.2), hydroSupportMat);
    reservoir.position.set(-0.05, 0.175, 0);
    hydroRackFrame.add(reservoir);
    scene.add(hydroRackFrame);
    staticColliders.push({ minX: 4.55, maxX: 5.85, minZ: -8.3, maxZ: -2.9 });

    HYDRO_HEIGHTS.forEach((tier, hIdx) => {
      const plotId = BED_POSITIONS.length + hIdx;
      const { group, pipeMesh, statusRing } = buildHydroponicPipeTier(
        tier.unlocked,
        hydroPipeTex,
        brushedMetalTex,
      );
      group.position.set(5.05, tier.y, -5.6);

      const indicatorSprite = new THREE.Sprite(waterBadgeMat);
      indicatorSprite.position.set(-0.34, 0.52, 1.55);
      indicatorSprite.scale.set(0.38, 0.38, 1);
      indicatorSprite.visible = false;
      group.add(indicatorSprite);

      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.78, 0.72, 5.0),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.set(-0.04, 0.1, 0);
      hitMesh.userData = { kind: 'plot', id: plotId };
      group.add(hitMesh);
      interactables.push(hitMesh);

      scene.add(group);

      plots.push({
        id: plotId,
        kind: 'hydroponic',
        x: 5.05,
        y: tier.y,
        z: -5.6,
        state: 'plowed',
        cropType: 'lettuce',
        growth: 0,
        watered: false,
        bonusYield: false,
        unlocked: tier.unlocked,
        group,
        pipeMesh,
        statusRing,
        indicatorSprite,
        cropGroup: null,
        hitMesh,
      });
    });

    // 3. Supply Workbench / Shop (Left wall)
    const tableGroup = new THREE.Group();
    tableGroup.position.set(-5.0, 0, -5.0);
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 5.6), woodMat);
    tableTop.position.y = 1.05;
    tableTop.castShadow = true;
    tableGroup.add(tableTop);
    [-0.6, 0.6].forEach((lx) => {
      [-2.5, 2.5].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.12), woodMat);
        leg.position.set(lx, 0.525, lz);
        tableGroup.add(leg);
      });
    });
    const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xc25929, roughness: 0.7 });
    [-1.8, -0.7, 0.6, 1.9].forEach((pz, i) => {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.34, 12), terracottaMat);
      pot.position.set(i % 2 === 0 ? -0.2 : 0.2, 1.27, pz);
      pot.castShadow = true;
      tableGroup.add(pot);
    });
    const shopHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.6, 5.7),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    shopHit.position.y = 0.8;
    shopHit.userData = { kind: 'shop' };
    tableGroup.add(shopHit);
    interactables.push(shopHit);
    scene.add(tableGroup);
    staticColliders.push({ minX: -5.85, maxX: -4.15, minZ: -7.9, maxZ: -2.1 });

    // 4. Water Tank Station (Front Left)
    const waterTank = buildWaterTankStation(brushedMetalTex);
    waterTank.position.set(-4.5, 0, 2.2);
    const waterHit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 2.0, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    waterHit.position.y = 1.0;
    waterHit.userData = { kind: 'water' };
    waterTank.add(waterHit);
    interactables.push(waterHit);
    scene.add(waterTank);
    staticColliders.push({ minX: -5.25, maxX: -3.75, minZ: 1.45, maxZ: 2.95 });

    // 5. Sales Counter Station (Front Right)
    const counter = buildSalesCounter(woodMat);
    counter.position.set(4.1, 0, 2.8);
    const counterHit = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 1.7, 1.3),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    counterHit.position.y = 0.85;
    counterHit.userData = { kind: 'counter' };
    counter.add(counterHit);
    interactables.push(counterHit);
    scene.add(counter);
    staticColliders.push({ minX: 2.85, maxX: 5.35, minZ: 2.15, maxZ: 3.45 });

    // 6. Harvest Packing & Order Sorting Table (Right front-mid)
    const { group: packingTable, goldenCrateBand } = buildPackingTable(woodMat);
    packingTable.position.set(4.65, 0, -0.2);
    const packingHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.5, 1.85),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    packingHit.position.y = 0.75;
    packingHit.userData = { kind: 'packing' };
    packingTable.add(packingHit);
    interactables.push(packingHit);
    scene.add(packingTable);
    staticColliders.push({ minX: 3.9, maxX: 5.4, minZ: -1.15, maxZ: 0.75 });

    g.plots = plots;
    g.staticColliders = staticColliders;
    g.interactables = interactables;

    const syncUnlocks = (u: GameUpgrades) => {
      g.plots.forEach((p) => {
        if (p.kind === 'bed' && p.id >= 6) {
          p.unlocked = u.extraBedsUnlocked;
          refreshPlotVisual(p);
        } else if (p.kind === 'hydroponic' && p.id >= BED_POSITIONS.length + 2) {
          p.unlocked = u.extraHydroUnlocked;
          refreshPlotVisual(p);
        }
        if (p.dripLineGroup) {
          p.dripLineGroup.visible = p.unlocked && u.autoIrrigation;
        }
      });
      goldenCrateBand.visible = (u.harvestBonusLevel || 0) > 0;
      toolRig.waterUpgradeBadge.visible = u.waterCapacityLevel > 0 || u.fastWatering;
      toolRig.fertUpgradeRing.visible = (u.fertilizerLevel || 0) > 0 || u.doubleFertilizer;
    };
    g.syncUnlocksFn = syncUnlocks;

    const existingSave = loadSavedProgress();
    if (existingSave) {
      applyProgress(existingSave);
    }

    // 3D Target Highlight Frames & Overlays for aimed wooden beds & hydroponic pipes
    const aimBedEdgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.36, 0.14, 3.06));
    const aimBedLineMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.95,
    });
    const aimBedFrame = new THREE.LineSegments(aimBedEdgeGeo, aimBedLineMat);
    aimBedFrame.visible = false;
    scene.add(aimBedFrame);

    const aimBedOverlayMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const aimBedOverlay = new THREE.Mesh(
      new THREE.PlaneGeometry(2.04, 2.74),
      aimBedOverlayMat,
    );
    aimBedOverlay.rotation.x = -Math.PI / 2;
    aimBedOverlay.visible = false;
    scene.add(aimBedOverlay);

    const aimPipeEdgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.62, 0.44, 4.96));
    const aimPipeLineMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.95,
    });
    const aimPipeFrame = new THREE.LineSegments(aimPipeEdgeGeo, aimPipeLineMat);
    aimPipeFrame.visible = false;
    scene.add(aimPipeFrame);

    const aimPipeOverlayMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    });
    const aimPipeOverlay = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.36, 4.92),
      aimPipeOverlayMat,
    );
    aimPipeOverlay.visible = false;
    scene.add(aimPipeOverlay);

    const raycaster = new THREE.Raycaster();
    raycaster.far = 4.8;

    const getCurrentTarget = (ndc: THREE.Vector2 = _centerNDC): ReticleTarget | null => {
      const lang = languageRef.current;
      const isEn = lang === 'en';
      const cropNames = CROP_I18N[lang];

      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(g.interactables, false);
      for (let h = 0; h < hits.length; h++) {
        const hitObj = hits[h].object;
        const { kind, id } = hitObj.userData as { kind: ReticleTarget['kind']; id?: number };

        if (kind === 'plot' && id !== undefined) {
          const p = g.plots[id];
          if (p && p.kind === 'bed' && !p.unlocked) continue;
        }

        if (kind === 'water') {
          const needsWater = g.waterLevel < g.maxWater;
          return {
            kind: 'water',
            badgeIcon: '💧',
            statusLabel: `${isEn ? 'Water Tank' : 'Tanque de Agua'} (${Math.round(g.waterLevel)}/${g.maxWater})`,
            actionLabel: needsWater
              ? isEn
                ? 'Refill water'
                : 'Recargar agua'
              : isEn
              ? 'Watering can full'
              : 'Regadera llena',
            canAct: needsWater,
          };
        }

        if (kind === 'packing') {
          if (g.harvestedBasket.length === 0) {
            return {
              kind: 'packing',
              badgeIcon: '📋',
              statusLabel: isEn ? 'Packing & Orders Table' : 'Mesa de Empaque y Pedidos',
              actionLabel: isEn ? 'View active orders' : 'Ver pedidos activos',
              canAct: true,
            };
          }
          return {
            kind: 'packing',
            badgeIcon: '📦',
            statusLabel: g.basketPacked
              ? isEn
                ? `Packed basket (${g.harvestedBasket.length}/${g.basketCapacity}) · +15% value`
                : `Canasta empacada (${g.harvestedBasket.length}/${g.basketCapacity}) · +15% valor`
              : isEn
              ? `Packing Table (${g.harvestedBasket.length}/${g.basketCapacity})`
              : `Mesa de Empaque (${g.harvestedBasket.length}/${g.basketCapacity})`,
            actionLabel: g.basketPacked
              ? isEn
                ? 'View active orders'
                : 'Ver pedidos activos'
              : isEn
              ? 'Pack harvest (+15% value)'
              : 'Empacar cosecha (+15% valor)',
            canAct: true,
          };
        }

        if (kind === 'counter') {
          const totalVal = g.harvestedBasket.reduce((s, x) => s + x.value, 0);
          return {
            kind: 'counter',
            badgeIcon: '💰',
            statusLabel:
              g.harvestedBasket.length > 0
                ? isEn
                  ? `Counter · Basket: ${g.harvestedBasket.length}/${g.basketCapacity} (+$${totalVal})`
                  : `Mostrador · Canasta: ${g.harvestedBasket.length}/${g.basketCapacity} (+$${totalVal})`
                : isEn
                ? 'Sales & Orders Counter'
                : 'Mostrador de Venta y Pedidos',
            actionLabel:
              g.harvestedBasket.length > 0
                ? isEn
                  ? 'Sell & deliver orders'
                  : 'Vender y entregar pedidos'
                : isEn
                ? 'Harvest crops first to sell'
                : 'Cosecha primero para vender',
            canAct: g.harvestedBasket.length > 0,
          };
        }

        if (kind === 'shop') {
          return {
            kind: 'shop',
            badgeIcon: '🛒',
            statusLabel: isEn ? 'Supply Workbench' : 'Mesa de Suministros',
            actionLabel: isEn ? 'Open shop [T]' : 'Abrir tienda [T]',
            canAct: true,
          };
        }

        if (kind === 'plot' && id !== undefined) {
          const plot = g.plots[id];
          if (!plot) continue;

          if (plot.kind === 'hydroponic' && !plot.unlocked) {
            return {
              kind: 'plot',
              id,
              badgeIcon: '🔒',
              statusLabel: isEn
                ? `Hydroponic Pipe ${id - BED_POSITIONS.length + 1} (Locked)`
                : `Tubo Hidropónico ${id - BED_POSITIONS.length + 1} (Bloqueado)`,
              actionLabel: isEn ? 'Unlock in Shop [T]' : 'Desbloquea en Tienda [T]',
              canAct: false,
            };
          }

          const pct = Math.round(plot.growth);
          const cropInfo = CROPS[plot.cropType];
          const cropName = cropNames[plot.cropType].name;
          const activeCropInfo = CROPS[g.selectedCrop];
          const activeCropName = cropNames[g.selectedCrop].name;
          const activeSeedCount = g.seeds[g.selectedCrop];
          const prefix =
            plot.kind === 'hydroponic'
              ? isEn
                ? `Hydroponic Pipe ${id - BED_POSITIONS.length + 1}`
                : `Tubo Hidropónico ${id - BED_POSITIONS.length + 1}`
              : isEn
              ? `Bed ${id + 1}`
              : `Cama ${id + 1}`;

          if (plot.state === 'ready') {
            const sellVal = calcHarvestSellValue(cropInfo.sellPrice, plot.bonusYield, g.upgrades);
            const hasSpace = g.harvestedBasket.length < g.basketCapacity;
            const bonusTag = plot.bonusYield ? ' ★' : '';
            return {
              kind: 'plot',
              id,
              badgeIcon: cropInfo.icon,
              statusLabel: `${prefix} · ${cropInfo.icon} ${cropName} ${isEn ? 'ready' : 'listo'}${bonusTag} (+$${sellVal})`,
              actionLabel: hasSpace
                ? isEn
                  ? `Harvest ${cropName}`
                  : `Cosechar ${cropName}`
                : isEn
                ? `Basket full (${g.harvestedBasket.length}/${g.basketCapacity})`
                : `Canasta llena (${g.harvestedBasket.length}/${g.basketCapacity})`,
              selectedLabel: isEn ? `Crop ready · 100%` : `Cultivo maduro · 100%`,
              canAct: hasSpace,
            };
          }

          if (plot.kind === 'bed' && plot.state === 'dry') {
            const hasTrowel = g.currentTool === 'trowel';
            return {
              kind: 'plot',
              id,
              badgeIcon: '⛏️',
              statusLabel: `${prefix} · ${isEn ? 'Dry soil' : 'Tierra seca'}`,
              actionLabel: hasTrowel
                ? isEn
                  ? 'Till soil'
                  : 'Labrar tierra'
                : isEn
                ? 'Equip Trowel [1]'
                : 'Equipa Paleta [1]',
              selectedLabel: isEn
                ? `Next seed: ${activeCropInfo.icon} ${activeCropName} (${activeSeedCount})`
                : `Semilla lista: ${activeCropInfo.icon} ${activeCropName} (${activeSeedCount})`,
              canAct: hasTrowel,
            };
          }

          if (plot.state === 'plowed') {
            if (g.currentTool === 'seeds') {
              return {
                kind: 'plot',
                id,
                badgeIcon: activeCropInfo.icon,
                statusLabel:
                  plot.kind === 'hydroponic'
                    ? `${prefix} · ${isEn ? 'Empty pipe' : 'Tubo vacío'}`
                    : `${prefix} · ${isEn ? 'Tilled soil' : 'Tierra labrada'}`,
                actionLabel:
                  activeSeedCount > 0
                    ? `${isEn ? 'Plant' : 'Plantar'} ${activeCropInfo.icon} ${activeCropName} (${activeSeedCount})`
                    : isEn
                    ? `Out of ${activeCropName} (Shop)`
                    : `Sin ${activeCropName} (Tienda)`,
                selectedLabel: isEn
                  ? `Selected plant: ${activeCropInfo.icon} ${activeCropName}`
                  : `Planta seleccionada: ${activeCropInfo.icon} ${activeCropName}`,
                canAct: activeSeedCount > 0,
              };
            }
            if (g.currentTool === 'watering_can') {
              const cost = g.upgrades.fastWatering ? 10 : 15;
              return {
                kind: 'plot',
                id,
                badgeIcon: '🚿',
                statusLabel:
                  plot.kind === 'hydroponic'
                    ? `${prefix} · ${isEn ? 'Empty pipe' : 'Tubo vacío'}`
                    : `${prefix} · ${isEn ? 'Tilled soil' : 'Tierra labrada'}`,
                actionLabel:
                  g.waterLevel >= cost
                    ? `${isEn ? 'Hydrate (Water' : 'Hidratar (Agua'}: ${Math.round((g.waterLevel / g.maxWater) * 100)}%)`
                    : isEn
                    ? 'Out of water (Refill)'
                    : 'Sin agua (Recargar)',
                selectedLabel: isEn
                  ? `Selected seed: ${activeCropInfo.icon} ${activeCropName} [3]`
                  : `Semilla activa: ${activeCropInfo.icon} ${activeCropName} [3]`,
                canAct: g.waterLevel >= cost && !plot.watered,
              };
            }
            return {
              kind: 'plot',
              id,
              badgeIcon: activeCropInfo.icon,
              statusLabel:
                plot.kind === 'hydroponic'
                  ? `${prefix} · ${isEn ? 'Ready to plant' : 'Listo para plantar'}`
                  : `${prefix} · ${isEn ? 'Tilled soil' : 'Tierra labrada'}`,
              actionLabel: isEn
                ? `Equip Seeds [3] (${activeCropInfo.icon} ${activeCropName})`
                : `Equipa Semillas [3] (${activeCropInfo.icon} ${activeCropName})`,
              selectedLabel: isEn
                ? `Selected plant: ${activeCropInfo.icon} ${activeCropName} (${activeSeedCount})`
                : `Planta seleccionada: ${activeCropInfo.icon} ${activeCropName} (${activeSeedCount})`,
              canAct: false,
            };
          }

          const waterLabel = plot.watered
            ? isEn
              ? 'Hydrated'
              : 'Hidratada'
            : isEn
            ? 'Needs water'
            : 'Necesita agua';
          if (g.currentTool === 'watering_can') {
            const cost = g.upgrades.fastWatering ? 10 : 15;
            return {
              kind: 'plot',
              id,
              badgeIcon: '🚿',
              statusLabel: `${prefix} · ${cropInfo.icon} ${cropName} (${pct}%)`,
              actionLabel:
                g.waterLevel >= cost
                  ? `${isEn ? 'Water' : 'Regar'} ${cropName} (${Math.round((g.waterLevel / g.maxWater) * 100)}%)`
                  : isEn
                  ? 'Out of water (Refill)'
                  : 'Sin agua (Recargar)',
              selectedLabel: `${cropInfo.icon} ${cropName} · ${waterLabel}`,
              canAct: g.waterLevel >= cost,
            };
          }
          if (g.currentTool === 'fertilizer') {
            const fertBonus = getFertilizerBonusPct(g.upgrades);
            return {
              kind: 'plot',
              id,
              badgeIcon: '🧪',
              statusLabel: `${prefix} · ${cropInfo.icon} ${cropName} (${pct}%)`,
              actionLabel:
                g.fertilizerCount > 0
                  ? fertBonus > 0
                    ? isEn
                      ? `Bio-Fertilize ${cropName} (+${fertBonus}%)`
                      : `Abonar ${cropName} (+${fertBonus}%)`
                    : isEn
                    ? `Fertilize ${cropName}`
                    : `Abonar ${cropName}`
                  : isEn
                  ? 'No fertilizer (Shop)'
                  : 'Sin fertilizante (Tienda)',
              selectedLabel: `${cropInfo.icon} ${cropName} · ${isEn ? 'Instant mature' : 'Madura al instante'}`,
              canAct: g.fertilizerCount > 0,
            };
          }
          return {
            kind: 'plot',
            id,
            badgeIcon: cropInfo.icon,
            statusLabel: `${prefix} · ${cropInfo.icon} ${cropName} (${pct}%)`,
            actionLabel: plot.watered
              ? `${waterLabel} · ${isEn ? 'Growing' : 'Creciendo'}`
              : `${waterLabel} · ${isEn ? 'Equip Water [2]' : 'Equipa Regadera [2]'}`,
            selectedLabel: `${cropInfo.icon} ${cropName} · ${pct}%`,
            canAct: false,
          };
        }
      }
      return null;
    };

    const triggerAction = (customNdc?: THREE.Vector2) => {
      if (g.isPaused) return;
      g.toolSwingTimer = 1.0;

      const lang = languageRef.current;
      const isEn = lang === 'en';
      const cropNames = CROP_I18N[lang];

      const target =
        (customNdc ? getCurrentTarget(customNdc) : null) || getCurrentTarget(_centerNDC);
      if (!target) {
        soundFX.playClick();
        return;
      }

      if (target.kind === 'water') {
        if (g.waterLevel < g.maxWater) {
          soundFX.playWater();
          particles.emit(-4.5, 1.3, 2.2, 'water', g.settings.graphicsQuality);
          setWaterLevel(g.maxWater);
          pushNotice(isEn ? 'Watering can refilled to 100%' : 'Regadera recargada al 100%', 'info');
        } else {
          pushNotice(isEn ? 'Your watering can is already full' : 'Tu regadera ya está llena', 'info');
        }
        return;
      }

      if (target.kind === 'shop') {
        soundFX.playClick();
        setShopOpen(true);
        return;
      }

      if (target.kind === 'packing') {
        soundFX.playClick();
        if (g.harvestedBasket.length > 0 && !g.basketPacked) {
          particles.emit(4.65, 1.15, -0.2, 'harvest', g.settings.graphicsQuality);
          soundFX.playHarvest();
          setHarvestedBasket((prev) =>
            prev.map((item) => ({ ...item, value: Math.round(item.value * 1.15) })),
          );
          setBasketPacked(true);
          pushNotice(
            isEn
              ? 'Harvest packed (+15% counter sell value)!'
              : '¡Cosecha empacada (+15% valor en mostrador)!',
            'upgrade',
          );
        } else {
          setOrdersOpen((open) => !open);
        }
        return;
      }

      const advanceDay1Hint = (targetStep: number) => {
        if (g.tutorialStep < targetStep) {
          g.tutorialStep = targetStep;
          setDay1HintStep(targetStep);
          if (targetStep >= 4) {
            scheduleAutoSave(false);
          }
        }
      };

      if (target.kind === 'counter') {
        if (g.harvestedBasket.length > 0) {
          const soldItems = [...g.harvestedBasket];
          const soldQty = soldItems.length;
          const baseEarnings = soldItems.reduce((sum, item) => sum + item.value, 0);

          // Fulfill active local orders
          let orderBonusMoney = 0;
          let orderBonusGoal = 0;
          let completedNow = 0;
          const completedClients: string[] = [];

          const updatedOrders = g.orders.map((ord) => ({ ...ord }));
          soldItems.forEach((item) => {
            const match = updatedOrders.find(
              (o) => o.cropType === item.cropType && o.delivered < o.required,
            );
            if (match) {
              match.delivered += 1;
            }
          });

          let completedVip = false;
          const finalOrders = updatedOrders.map((ord) => {
            if (ord.delivered >= ord.required) {
              orderBonusMoney += ord.bonusMoney;
              orderBonusGoal += ord.bonusGoal;
              completedNow += 1;
              if (ord.tier === 'vip') completedVip = true;
              completedClients.push(`${ord.client} (+$${ord.bonusMoney})`);
              const newId = g.nextOrderId++;
              return createOrder(newId, g.dayNumber);
            }
            return ord;
          });

          const totalEarnings = baseEarnings + orderBonusMoney;
          const nextMoney = g.money + totalEarnings;
          const nextGoalCount = Math.min(GOAL_TARGET, g.goalCount + soldQty + orderBonusGoal);

          // Sync mutable refs immediately so localStorage + cloud save reflect the transaction right away
          g.money = nextMoney;
          g.harvestedBasket = [];
          g.basketPacked = false;
          g.orders = finalOrders;
          g.earnedToday += totalEarnings;
          g.ordersCompletedToday += completedNow;
          g.totalEarned += totalEarnings;
          g.totalOrdersCompleted += completedNow;
          g.goalCount = nextGoalCount;

          if (completedNow > 0) {
            soundFX.playOrderComplete(completedVip);
          } else {
            soundFX.playCoin();
          }
          particles.emit(4.1, 1.35, 2.8, 'coin', g.settings.graphicsQuality);

          setMoney(nextMoney);
          setHarvestedBasket([]);
          setBasketPacked(false);
          setOrders(finalOrders);
          setDayStats((ds) => ({
            ...ds,
            earnedToday: ds.earnedToday + totalEarnings,
            ordersCompletedToday: ds.ordersCompletedToday + completedNow,
            totalEarned: (ds.totalEarned ?? ds.earnedToday) + totalEarnings,
            totalOrdersCompleted: (ds.totalOrdersCompleted ?? ds.ordersCompletedToday) + completedNow,
          }));
          setGoalCount(nextGoalCount);
          setObjectiveKey(nextGoalCount >= GOAL_TARGET ? 'goal_done' : 'goal_active');
          advanceDay1Hint(4);

          pushNotice(
            isEn ? `+$${baseEarnings} from harvest x${soldQty}` : `+$${baseEarnings} por cosecha x${soldQty}`,
            'money',
          );
          if (completedNow > 0) {
            pushNotice(
              isEn
                ? `Order completed: ${completedClients.join(', ')}!`
                : `¡Pedido completado: ${completedClients.join(', ')}!`,
              'order',
            );
          }
          scheduleAutoSave(true);
        } else {
          soundFX.playClick();
          pushNotice(
            isEn ? 'Harvest a ripe plant first before selling' : 'Cosecha primero una planta madura para vender',
            'warn',
          );
        }
        return;
      }

      if (target.kind === 'plot' && target.id !== undefined) {
        const plot = g.plots[target.id];
        if (!plot) return;

        if (!plot.unlocked) {
          soundFX.playClick();
          setShopOpen(true);
          return;
        }

        const pY = plot.kind === 'hydroponic' ? plot.y + 0.15 : 0.65;

        if (plot.state === 'ready') {
          if (g.harvestedBasket.length >= g.basketCapacity) {
            soundFX.playClick();
            pushNotice(
              isEn
                ? `Basket full (${g.harvestedBasket.length}/${g.basketCapacity}) · Go to counter`
                : `Canasta llena (${g.harvestedBasket.length}/${g.basketCapacity}) · Ve al mostrador`,
              'warn',
            );
            return;
          }
          const cropInfo = CROPS[plot.cropType];
          const cropName = cropNames[plot.cropType].name;
          const hadFertBonus = plot.bonusYield;
          const val = calcHarvestSellValue(cropInfo.sellPrice, hadFertBonus, g.upgrades);
          const wasBonus = hadFertBonus || getHarvestBonusPct(g.upgrades) > 0;
          soundFX.playHarvest();
          particles.emit(plot.x, pY, plot.z, 'harvest', g.settings.graphicsQuality);
          if (wasBonus) {
            particles.emit(plot.x, pY + 0.16, plot.z, 'coin', g.settings.graphicsQuality);
          }

          plot.state = plot.kind === 'hydroponic' ? 'plowed' : 'dry';
          plot.growth = 0;
          plot.watered = false;
          plot.bonusYield = false;
          refreshPlotVisual(plot);

          const nextBasket = [...g.harvestedBasket, { cropType: plot.cropType, value: val }];
          g.harvestedBasket = nextBasket;
          g.basketPacked = false;
          g.harvestedToday += 1;
          g.totalHarvested += 1;
          setHarvestedBasket(nextBasket);
          setBasketPacked(false);
          setDayStats((ds) => ({
            ...ds,
            harvestedToday: ds.harvestedToday + 1,
            totalHarvested: (ds.totalHarvested ?? ds.harvestedToday) + 1,
          }));
          setObjectiveKey('carry');
          advanceDay1Hint(3);
          pushNotice(
            `${isEn ? 'Harvested' : 'Cosechado'}: ${cropInfo.icon} ${cropName} (+$${val})${hadFertBonus ? ' ★' : ''}`,
            wasBonus ? 'upgrade' : 'info',
          );
          return;
        }

        if (plot.kind === 'bed' && g.currentTool === 'trowel' && plot.state === 'dry') {
          soundFX.playSoil();
          particles.emit(plot.x, pY, plot.z, 'soil', g.settings.graphicsQuality);
          plot.state = 'plowed';
          refreshPlotVisual(plot);
          setObjectiveKey('plant');
          advanceDay1Hint(1);
          return;
        }

        if (g.currentTool === 'seeds' && plot.state === 'plowed') {
          const avail = g.seeds[g.selectedCrop];
          if (avail <= 0) {
            pushNotice(
              isEn
                ? `No ${cropNames[g.selectedCrop].name} seeds · Open Shop [T]`
                : `Sin semillas de ${cropNames[g.selectedCrop].name} · Abre Tienda [T]`,
              'warn',
            );
            return;
          }
          soundFX.playSeed();
          particles.emit(plot.x, pY, plot.z, 'soil', g.settings.graphicsQuality);
          const cropKey = g.selectedCrop;
          setSeeds((prev) => ({ ...prev, [cropKey]: Math.max(0, prev[cropKey] - 1) }));
          plot.state = 'growing';
          plot.cropType = cropKey;
          plot.growth = 10;
          refreshPlotVisual(plot);
          setDayStats((ds) => ({ ...ds, plantedToday: ds.plantedToday + 1 }));
          setObjectiveKey('water');
          advanceDay1Hint(2);
          return;
        }

        if (
          g.currentTool === 'watering_can' &&
          (plot.state === 'plowed' || plot.state === 'growing')
        ) {
          const waterCost = g.upgrades.fastWatering ? 10 : 15;
          if (g.waterLevel < waterCost) {
            pushNotice(
              isEn ? 'Low water! Refill at the blue tank' : '¡Falta agua! Recarga en el tanque azul',
              'warn',
            );
            return;
          }
          soundFX.playWater();
          particles.emit(plot.x, pY, plot.z, 'water', g.settings.graphicsQuality);
          if (g.upgrades.fastWatering) {
            particles.emit(plot.x + 0.25, pY + 0.12, plot.z - 0.22, 'water', g.settings.graphicsQuality);
          }
          const nextWater = Math.max(0, g.waterLevel - waterCost);
          g.waterLevel = nextWater;
          setWaterLevel(nextWater);
          plot.watered = true;
          if (plot.state === 'growing') {
            const boost = g.upgrades.fastWatering ? 45 : 30;
            plot.growth = Math.min(100, plot.growth + boost);
            if (plot.growth >= 100) {
              plot.state = 'ready';
              setObjectiveKey('ready');
            } else if (g.upgrades.fastWatering) {
              pushNotice(
                isEn ? 'Pressurized spray (+45% growth)!' : '¡Riego presurizado (+45% crecimiento)!',
                'info',
              );
            }
          }
          refreshPlotVisual(plot);
          advanceDay1Hint(3);
          return;
        }

        if (g.currentTool === 'fertilizer' && plot.state === 'growing') {
          if (g.fertilizerCount <= 0) {
            pushNotice(
              isEn ? 'No fertilizer · Buy more in Shop [T]' : 'Sin fertilizante · Compra más en la Tienda [T]',
              'warn',
            );
            return;
          }
          const fertBonusPct = getFertilizerBonusPct(g.upgrades);
          soundFX.playFertilizer();
          particles.emit(plot.x, pY, plot.z, 'fertilizer', g.settings.graphicsQuality);
          if (fertBonusPct > 0) {
            particles.emit(plot.x, pY + 0.14, plot.z, 'harvest', g.settings.graphicsQuality);
          }
          const nextFert = Math.max(0, g.fertilizerCount - 1);
          g.fertilizerCount = nextFert;
          setFertilizerCount(nextFert);
          plot.growth = 100;
          plot.state = 'ready';
          if (fertBonusPct > 0) {
            plot.bonusYield = true;
          }
          refreshPlotVisual(plot);
          setObjectiveKey('ready');
          advanceDay1Hint(3);
          pushNotice(
            fertBonusPct > 0
              ? isEn
                ? `Bio-Fertilizer (+${fertBonusPct}% value)! Ready to harvest`
                : `¡Bio-Fertilizante (+${fertBonusPct}% valor)! Lista para cosechar`
              : isEn
              ? 'Crop matured instantly!'
              : '¡Cultivo madurado al instante!',
            'upgrade',
          );
          return;
        }
      }
    };
    g.triggerActionFn = () => triggerAction();

    // Keyboard Controls
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
        return;
      }
      if (e.code === 'Escape' && g.gameStarted) {
        setSettingsOpen(false);
        setShopOpen(false);
        setOrdersOpen(false);
        setTutorialOpen(false);
        setDaySummaryOpen(false);
        setHudCloudOpen(false);
        return;
      }
      if (e.code === 'KeyT' && g.gameStarted && !g.modalBlockingShop) {
        e.preventDefault();
        soundFX.playClick();
        setShopOpen((open) => !open);
        return;
      }
      if (e.code === 'KeyP' && g.gameStarted && !g.modalBlockingOrders) {
        e.preventDefault();
        soundFX.playClick();
        setOrdersOpen((open) => !open);
        return;
      }
      if (g.isPaused) return;
      if (e.code === 'KeyW') g.keys.w = true;
      if (e.code === 'KeyS') g.keys.s = true;
      if (e.code === 'KeyA') g.keys.a = true;
      if (e.code === 'KeyD') g.keys.d = true;
      if (e.code === 'ArrowLeft') {
        e.preventDefault();
        g.keys.arrowLeft = true;
      }
      if (e.code === 'ArrowRight') {
        e.preventDefault();
        g.keys.arrowRight = true;
      }
      if (e.code === 'ArrowUp') {
        e.preventDefault();
        g.keys.arrowUp = true;
      }
      if (e.code === 'ArrowDown') {
        e.preventDefault();
        g.keys.arrowDown = true;
      }

      if (e.code === 'Digit1') {
        soundFX.playClick();
        setCurrentTool('trowel');
      } else if (e.code === 'Digit2') {
        soundFX.playClick();
        setCurrentTool('watering_can');
      } else if (e.code === 'Digit3') {
        soundFX.playClick();
        setCurrentTool('seeds');
      } else if (e.code === 'Digit4') {
        soundFX.playClick();
        setCurrentTool('fertilizer');
      } else if (e.code === 'KeyQ') {
        soundFX.playClick();
        setSelectedCrop((prev) => {
          const nextIdx = (CROP_ORDER.indexOf(prev) + 1) % CROP_ORDER.length;
          const next = CROP_ORDER[nextIdx];
          const lang = languageRef.current;
          pushNotice(
            `${lang === 'en' ? 'Active seed' : 'Semilla activa'}: ${CROPS[next].icon} ${CROP_I18N[lang][next].name}`,
            'info',
          );
          return next;
        });
      } else if (e.code === 'KeyE' || e.code === 'Space') {
        e.preventDefault();
        triggerAction();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyW') g.keys.w = false;
      if (e.code === 'KeyS') g.keys.s = false;
      if (e.code === 'KeyA') g.keys.a = false;
      if (e.code === 'KeyD') g.keys.d = false;
      if (e.code === 'ArrowLeft') g.keys.arrowLeft = false;
      if (e.code === 'ArrowRight') g.keys.arrowRight = false;
      if (e.code === 'ArrowUp') g.keys.arrowUp = false;
      if (e.code === 'ArrowDown') g.keys.arrowDown = false;
    };

    let isMouseDragging = false;
    let dragButton = 0;
    let dragDist = 0;
    let dragMovedPastThreshold = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let lastTouchTimestamp = 0;
    let pointerLockSkipActionOnUp = false;
    let skipNextLockDelta = false;
    let hoverOnCanvas = false;
    let lastCursorStyle = '';

    const updateNDCFromClient = (clientX: number, clientY: number, out: THREE.Vector2) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        out.set(0, 0);
        return;
      }
      out.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      out.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onCanvasContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onCanvasMouseDown = (e: MouseEvent) => {
      if (g.isPaused || (e.button !== 0 && e.button !== 2)) return;
      if (e.target !== canvas) return;
      if ((e.target as HTMLElement | null)?.closest?.('[data-ui-control="true"]')) return;
      if (performance.now() - lastTouchTimestamp < 650) return;

      if (document.pointerLockElement === canvas) {
        if (e.button === 0) {
          triggerAction(_centerNDC);
          pointerLockSkipActionOnUp = true;
        }
        return;
      }

      pointerLockSkipActionOnUp = false;
      isMouseDragging = true;
      dragButton = e.button;
      dragDist = 0;
      dragMovedPastThreshold = false;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };

    const onWindowMouseMove = (e: MouseEvent) => {
      if (g.isPaused) {
        isMouseDragging = false;
        dragMovedPastThreshold = false;
        pointerLockSkipActionOnUp = false;
        hoverOnCanvas = false;
        return;
      }
      if (performance.now() - lastTouchTimestamp < 650) return;
      const sens = g.settings.cameraSensitivity;
      const ySign = g.settings.invertY ? -1 : 1;

      if (document.pointerLockElement === canvas) {
        hoverOnCanvas = false;
        if (skipNextLockDelta) {
          skipNextLockDelta = false;
          return;
        }
        const rawMx = e.movementX || 0;
        const rawMy = e.movementY || 0;
        if (Math.abs(rawMx) > 160 || Math.abs(rawMy) > 160) return;
        const mx = THREE.MathUtils.clamp(rawMx, -64, 64);
        const my = THREE.MathUtils.clamp(rawMy, -64, 64);
        g.playerYaw -= mx * 0.0023 * sens;
        g.playerPitch = Math.max(
          -MAX_PITCH,
          Math.min(MAX_PITCH, g.playerPitch - my * 0.0023 * sens * ySign),
        );
        return;
      }

      if (isMouseDragging) {
        const rawDx = e.clientX - lastMouseX;
        const rawDy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;

        if (Math.abs(rawDx) > 160 || Math.abs(rawDy) > 160) {
          return;
        }
        dragDist += Math.hypot(rawDx, rawDy);
        const threshold = dragButton === 2 ? 2 : 6;
        if (!dragMovedPastThreshold) {
          if (dragDist < threshold) return;
          dragMovedPastThreshold = true;
          hoverOnCanvas = false;
        }

        const dx = THREE.MathUtils.clamp(rawDx, -64, 64);
        const dy = THREE.MathUtils.clamp(rawDy, -64, 64);
        g.playerYaw -= dx * 0.0036 * sens;
        g.playerPitch = Math.max(
          -MAX_PITCH,
          Math.min(MAX_PITCH, g.playerPitch - dy * 0.0036 * sens * ySign),
        );
        return;
      }

      // Unlocked free-cursor hover over the 3D canvas (never triggers when hovering HUD buttons)
      const targetEl = e.target as HTMLElement | null;
      const overUi = Boolean(targetEl?.closest?.('[data-ui-control="true"]'));
      if (!g.showTouchControls && e.target === canvas && !overUi) {
        updateNDCFromClient(e.clientX, e.clientY, _hoverNDC);
        hoverOnCanvas = true;
      } else {
        hoverOnCanvas = false;
      }
    };

    const onWindowMouseUp = (e: MouseEvent) => {
      if (pointerLockSkipActionOnUp) {
        pointerLockSkipActionOnUp = false;
        isMouseDragging = false;
        dragMovedPastThreshold = false;
        return;
      }
      if (!isMouseDragging) return;
      const wasMoved = dragMovedPastThreshold;
      const button = dragButton;
      isMouseDragging = false;
      dragMovedPastThreshold = false;

      if (g.isPaused || performance.now() - lastTouchTimestamp < 650) return;

      const overUi = Boolean((e.target as HTMLElement | null)?.closest?.('[data-ui-control="true"]'));
      if (!wasMoved && dragDist < 9 && button === 0 && !overUi) {
        updateNDCFromClient(e.clientX, e.clientY, _pointerNDC);
        triggerAction(_pointerNDC);
        if (
          g.settings.pointerLockMode &&
          !g.showTouchControls &&
          document.pointerLockElement !== canvas
        ) {
          try {
            const p = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch {
            // Pointer lock unavailable; drag look continues seamlessly
          }
        }
      }
    };

    const onCanvasMouseLeave = () => {
      hoverOnCanvas = false;
    };

    const onCanvasTouchStart = (e: TouchEvent) => {
      lastTouchTimestamp = performance.now();
      hoverOnCanvas = false;
      if (g.isPaused) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (g.lookTouchId === null) {
          g.lookTouchId = t.identifier;
          g.lookLast.x = t.clientX;
          g.lookLast.y = t.clientY;
          break;
        }
      }
    };

    const onCanvasTouchMove = (e: TouchEvent) => {
      lastTouchTimestamp = performance.now();
      if (g.isPaused || g.lookTouchId === null) return;
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        if (t.identifier === g.lookTouchId) {
          e.preventDefault();
          const rawDx = t.clientX - g.lookLast.x;
          const rawDy = t.clientY - g.lookLast.y;
          g.lookLast.x = t.clientX;
          g.lookLast.y = t.clientY;
          if (Math.abs(rawDx) > 160 || Math.abs(rawDy) > 160) break;
          const dx = THREE.MathUtils.clamp(rawDx, -64, 64);
          const dy = THREE.MathUtils.clamp(rawDy, -64, 64);
          const sens = g.settings.cameraSensitivity;
          const ySign = g.settings.invertY ? -1 : 1;

          g.playerYaw -= dx * 0.0048 * sens;
          g.playerPitch = Math.max(
            -MAX_PITCH,
            Math.min(MAX_PITCH, g.playerPitch - dy * 0.0048 * sens * ySign),
          );
          break;
        }
      }
    };

    const onCanvasTouchEnd = (e: TouchEvent) => {
      lastTouchTimestamp = performance.now();
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === g.lookTouchId) {
          g.lookTouchId = null;
          break;
        }
      }
    };

    const onPointerLockChange = () => {
      isMouseDragging = false;
      dragMovedPastThreshold = false;
      pointerLockSkipActionOnUp = false;
      hoverOnCanvas = false;
      if (document.pointerLockElement === canvas) {
        skipNextLockDelta = true;
      } else {
        skipNextLockDelta = false;
      }
    };

    const onPointerLockError = () => {
      // Silently ignore pointer lock rejections in sandboxed iframes
      skipNextLockDelta = false;
    };

    const onWindowBlur = () => {
      isMouseDragging = false;
      dragMovedPastThreshold = false;
      pointerLockSkipActionOnUp = false;
      hoverOnCanvas = false;
      skipNextLockDelta = false;
      g.renderYaw = g.playerYaw;
      g.renderPitch = g.playerPitch;
      g.keys.w = false;
      g.keys.s = false;
      g.keys.a = false;
      g.keys.d = false;
      g.keys.arrowLeft = false;
      g.keys.arrowRight = false;
      g.keys.arrowUp = false;
      g.keys.arrowDown = false;
      g.touchMoveX = 0;
      g.touchMoveZ = 0;
      g.joystickTouchId = null;
      g.lookTouchId = null;
      if (joystickKnobRef.current) {
        joystickKnobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('pointerlockerror', onPointerLockError);
    canvas.addEventListener('contextmenu', onCanvasContextMenu);
    canvas.addEventListener('mousedown', onCanvasMouseDown);
    canvas.addEventListener('mouseleave', onCanvasMouseLeave);
    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
    canvas.addEventListener('touchstart', onCanvasTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onCanvasTouchMove, { passive: false });
    canvas.addEventListener('touchend', onCanvasTouchEnd);
    canvas.addEventListener('touchcancel', onCanvasTouchEnd);

    const onContextLost = (e: Event) => e.preventDefault();
    canvas.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const q = g.settings.graphicsQuality;
      const maxDpr = isSoftwareGl ? 1 : q === 'low' ? 1 : q === 'medium' ? 1.5 : 2;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation Loop
    const clock = new THREE.Clock();
    let frameId = 0;
    let growthVisualAccumulator = 0;
    let disposed = false;
    let activeSync: WebGLSync | null = null;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(() => {
          if (!disposed) cb();
        }, 80);
        return;
      }
      activeSync = sync;
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          if (activeSync === sync) activeSync = null;
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          if (activeSync === sync) activeSync = null;
          frameId = window.setTimeout(() => {
            if (!disposed) cb();
          }, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const updateAtmosphereForTime = (
      t: number,
      bright: number,
      quality: 'low' | 'medium' | 'high',
      elapsedTime: number,
    ) => {
      const duskT = THREE.MathUtils.clamp(t * 2, 0, 1);
      const nightT = THREE.MathUtils.clamp((t - 0.45) / 0.55, 0, 1);

      _colorA.setHex(0xffb347);
      _colorB.setHex(0xea580c);
      _colorC.setHex(0x60a5fa);
      if (t < 0.5) sunLight.color.copy(_colorA).lerp(_colorB, duskT);
      else sunLight.color.copy(_colorB).lerp(_colorC, nightT);
      sunLight.intensity = THREE.MathUtils.lerp(2.25, 0.36, t) * bright;
      sunLight.position.set(12, THREE.MathUtils.lerp(11, 5.2, t), -14);

      _colorA.setHex(0xf472b6);
      _colorB.setHex(0x6366f1);
      rimLight.color.copy(_colorA).lerp(_colorB, nightT);
      rimLight.intensity =
        quality === 'low' ? 0 : THREE.MathUtils.lerp(0.55, 0.24, t) * bright;

      _colorA.setHex(0xffe9c7);
      _colorB.setHex(0x283558);
      hemiLight.color.copy(_colorA).lerp(_colorB, t);
      hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.5, t) * bright;

      _colorA.setHex(0x3a2012);
      _colorB.setHex(0x090f1e);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_colorA).lerp(_colorB, t);
        scene.fog.density =
          quality === 'low'
            ? THREE.MathUtils.lerp(0.011, 0.015, t)
            : THREE.MathUtils.lerp(0.012, 0.019, t);
      }
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(_colorA).lerp(_colorB, t);
      }

      _colorA.setHex(0xffffff);
      _colorB.setHex(0x1f2847);
      skyMat.color.copy(_colorA).lerp(_colorB, nightT * 0.92);
      starsMat.opacity = THREE.MathUtils.smoothstep(t, 0.4, 0.86) * 0.94;

      const lampOnFactor = THREE.MathUtils.smoothstep(t, 0.18, 0.78);
      const pointIntensity = THREE.MathUtils.lerp(0.28, 4.8, lampOnFactor) * bright;

      if (quality === 'low') {
        lamp1.intensity = pointIntensity * 1.15;
        lamp1.distance = 24;
        lamp1.decay = 1.15;
        lamp2.intensity = 0;
        lamp3.intensity = 0;
      } else if (quality === 'medium') {
        lamp1.intensity = pointIntensity;
        lamp1.distance = 17;
        lamp1.decay = 1.35;
        lamp2.intensity = pointIntensity;
        lamp2.distance = 17;
        lamp2.decay = 1.35;
        lamp3.intensity = 0;
      } else {
        lamp1.intensity = pointIntensity;
        lamp1.distance = 16;
        lamp1.decay = 1.35;
        lamp2.intensity = pointIntensity;
        lamp2.distance = 16;
        lamp2.decay = 1.35;
        lamp3.intensity = pointIntensity * 0.88;
      }

      const emissiveVal = THREE.MathUtils.lerp(0.22, 2.6, lampOnFactor);
      g.lampMats.forEach((m) => {
        m.emissiveIntensity = emissiveVal;
      });

      const showHalos = quality !== 'low';
      const haloMult = quality === 'high' ? 1.0 : 0.65;
      const haloOpacity = THREE.MathUtils.lerp(0.12, 0.85, lampOnFactor) * haloMult;
      const haloScaleX = THREE.MathUtils.lerp(1.85, 3.2, lampOnFactor);
      const haloScaleY = THREE.MathUtils.lerp(1.15, 2.0, lampOnFactor);
      for (let i = 0; i < g.lampHaloMats.length; i++) {
        g.lampHalos[i].visible = showHalos;
        g.lampHaloMats[i].opacity = haloOpacity;
        g.lampHalos[i].scale.set(haloScaleX, haloScaleY, 1);
      }

      // Subtle Glass & Floor Night Sheen
      _colorA.setHex(0xffe7c2);
      _colorB.setHex(0x93c5fd);
      glassMat.color.copy(_colorA).lerp(_colorB, nightT * 0.78);
      glassMat.opacity = THREE.MathUtils.lerp(0.16, 0.24, nightT);
      if (quality === 'low') {
        glassMat.envMapIntensity = 0.35;
        floorMat.roughness = 0.76;
        floorMat.envMapIntensity = 0.25;
      } else {
        glassMat.envMapIntensity = THREE.MathUtils.lerp(0.7, 1.35, nightT);
        floorMat.roughness = THREE.MathUtils.lerp(0.74, 0.54, nightT);
        floorMat.envMapIntensity = THREE.MathUtils.lerp(0.55, 1.1, nightT);
      }

      // Golden-Hour Sunbeams (fading cleanly by night, disabled on low quality)
      const sunbeamFade = 1.0 - THREE.MathUtils.smoothstep(t, 0.08, 0.62);
      sunbeamGroup.visible = quality !== 'low' && sunbeamFade > 0.01;
      if (sunbeamGroup.visible) {
        const beamPulse = 0.92 + 0.08 * Math.sin(elapsedTime * 0.6);
        sunbeamMat.opacity =
          sunbeamFade * (quality === 'high' ? 0.16 : 0.1) * Math.min(1.25, bright) * beamPulse;
      }

      // Tranquil Night Floor Pools beneath grow lamps
      lampPoolGroup.visible = quality !== 'low';
      if (lampPoolGroup.visible) {
        lampPoolMat.opacity =
          THREE.MathUtils.lerp(0.03, quality === 'high' ? 0.15 : 0.1, lampOnFactor) *
          Math.min(1.2, bright);
      }

      // Airborne Motes: golden dust at sunset -> tranquil moon-mist at night
      if (quality === 'low') {
        ambientMotes.visible = false;
      } else {
        ambientMotes.visible = true;
        const activeMotes = quality === 'high' ? MOTE_COUNT : 24;
        moteGeo.setDrawRange(0, activeMotes);
        if (t < 0.5) {
          _colorA.setHex(0xfde68a);
          _colorB.setHex(0xfdba74);
          moteMat.color.copy(_colorA).lerp(_colorB, duskT);
        } else {
          _colorB.setHex(0xfdba74);
          _colorC.setHex(0x93c5fd);
          moteMat.color.copy(_colorB).lerp(_colorC, nightT);
        }
        const qScale = quality === 'high' ? 1.0 : 0.68;
        moteMat.opacity = THREE.MathUtils.lerp(0.42, 0.3, nightT) * qScale;
      }
    };

    const tick = () => {
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.elapsedTime;
      const q = g.settings.graphicsQuality;

      updateAtmosphereForTime(g.dayTime, g.settings.brightness, q, elapsed);
      particles.update(delta);

      if (ambientMotes.visible) {
        const activeMotes = q === 'high' ? MOTE_COUNT : 24;
        const arr = motePosAttr.array as Float32Array;
        for (let i = 0; i < activeMotes; i++) {
          const idx = i * 3;
          const ph = motePhase[i];
          arr[idx] = moteBase[idx] + Math.sin(elapsed * 0.38 + ph) * 0.24;
          arr[idx + 1] = moteBase[idx + 1] + Math.sin(elapsed * 0.52 + ph * 1.3) * 0.15;
          arr[idx + 2] = moteBase[idx + 2] + Math.cos(elapsed * 0.32 + ph * 0.7) * 0.22;
        }
        motePosAttr.needsUpdate = true;
      }

      // Gentle breeze sway & floating status badges across all plots respecting graphicsQuality (zero GC)
      for (let i = 0; i < g.plots.length; i++) {
        const plot = g.plots[i];
        if (!plot.unlocked) continue;

        if (plot.cropGroup) {
          const plants = plot.cropGroup.children;
          for (let j = 0; j < plants.length; j++) {
            const pl = plants[j];
            const isGrown = Boolean(pl.userData.isGrown);
            if (q === 'low' && !isGrown) continue;
            const phase = (pl.userData.swayPhase as number) ?? 0;
            const amp = (pl.userData.swayAmp as number) ?? 0.02;
            pl.rotation.z = Math.sin(elapsed * 1.65 + phase) * amp;
            pl.rotation.x =
              q === 'high' ? Math.cos(elapsed * 1.2 + phase * 0.8) * amp * 0.65 : 0;
          }
        }

        if (plot.indicatorSprite && plot.indicatorSprite.visible) {
          const baseY = plot.kind === 'hydroponic' ? 0.52 : 1.32;
          plot.indicatorSprite.position.y =
            q === 'low' ? baseY : baseY + Math.sin(elapsed * 2.5 + plot.id) * 0.055;
        }

        if (plot.bedRimMesh && plot.bedRimMesh.visible) {
          const rimMat = plot.bedRimMesh.material as THREE.MeshStandardMaterial;
          rimMat.emissiveIntensity =
            q === 'high' ? 0.42 + Math.sin(elapsed * 3.0 + plot.id) * 0.2 : 0.48;
        }
      }

      if (!g.gameStarted) {
        camera.position.set(
          Math.sin(elapsed * 0.25) * 1.6,
          2.1,
          4.8 + Math.cos(elapsed * 0.2) * 0.8,
        );
        camera.rotation.set(-0.14, Math.sin(elapsed * 0.18) * 0.25, 0, 'YXZ');
        toolRig.root.visible = false;
        aimBedFrame.visible = false;
        aimBedOverlay.visible = false;
        aimPipeFrame.visible = false;
        aimPipeOverlay.visible = false;
      } else {
        toolRig.root.visible = true;
        if (g.isPaused) {
          aimBedFrame.visible = false;
          aimBedOverlay.visible = false;
          aimPipeFrame.visible = false;
          aimPipeOverlay.visible = false;
        }

        if (!g.isPaused) {
          if (g.dayTime < 1.0) {
            g.dayTime = Math.min(1.0, g.dayTime + delta / DAY_DURATION_SEC);
            if (g.dayTime >= 0.99 && !g.nightNotified) {
              g.nightNotified = true;
              pushNotice(
                languageRef.current === 'en'
                  ? 'Night has fallen · Lamps turned on'
                  : 'Ha caído la noche · Lámparas encendidas',
                'info',
              );
            }
          }

          if (Math.abs(g.dayTime - g.lastDayUiSync) >= 0.02) {
            g.lastDayUiSync = g.dayTime;
            const currentT = g.dayTime;
            setDayStats((prev) => ({ ...prev, dayTime: currentT }));
          }

          // Auto-irrigation drip check every 4.0s if upgrade unlocked
          if (g.upgrades.autoIrrigation) {
            g.autoIrrigateTimer += delta;
            if (g.autoIrrigateTimer >= 4.0) {
              g.autoIrrigateTimer = 0;
              let drippedAny = false;
              g.plots.forEach((p) => {
                if (p.unlocked && (p.state === 'growing' || p.state === 'plowed') && !p.watered) {
                  p.watered = true;
                  drippedAny = true;
                  refreshPlotVisual(p);
                  const pY = p.kind === 'hydroponic' ? p.y + 0.2 : 0.65;
                  particles.emit(p.x, pY, p.z, 'water', g.settings.graphicsQuality);
                }
              });
              if (drippedAny) {
                soundFX.playDrip();
              }
            }
          }

          const keyRotSpeed = 1.9 * g.settings.cameraSensitivity * delta;
          const ySign = g.settings.invertY ? -1 : 1;
          if (g.keys.arrowLeft) g.playerYaw += keyRotSpeed;
          if (g.keys.arrowRight) g.playerYaw -= keyRotSpeed;
          if (g.keys.arrowUp) {
            g.playerPitch = THREE.MathUtils.clamp(
              g.playerPitch + keyRotSpeed * 0.75 * ySign,
              -MAX_PITCH,
              MAX_PITCH,
            );
          }
          if (g.keys.arrowDown) {
            g.playerPitch = THREE.MathUtils.clamp(
              g.playerPitch - keyRotSpeed * 0.75 * ySign,
              -MAX_PITCH,
              MAX_PITCH,
            );
          }

          growthVisualAccumulator += delta;
          const shouldRefreshMeshes = growthVisualAccumulator >= 0.45;
          if (shouldRefreshMeshes) growthVisualAccumulator = 0;

          g.plots.forEach((plot) => {
            if (plot.unlocked && plot.state === 'growing' && plot.growth < 100) {
              const duration = CROPS[plot.cropType].growthDurationSec;
              const baseRate = 100 / duration;
              const waterMult = plot.watered ? (g.upgrades.fastWatering ? 1.35 : 1.0) : 0.28;
              const hydroMult = plot.kind === 'hydroponic' ? 1.25 : 1.0;

              plot.growth = Math.min(100, plot.growth + delta * baseRate * waterMult * hydroMult);
              if (plot.growth >= 100) {
                plot.state = 'ready';
                refreshPlotVisual(plot);
              } else if (shouldRefreshMeshes) {
                refreshPlotVisual(plot);
              }
            }
          });

          const fwdInput = (g.keys.w ? 1 : 0) - (g.keys.s ? 1 : 0) + g.touchMoveZ;
          const sideInput = (g.keys.d ? 1 : 0) - (g.keys.a ? 1 : 0) + g.touchMoveX;
          const isMoving = Math.abs(fwdInput) > 0.02 || Math.abs(sideInput) > 0.02;

          if (isMoving) {
            _moveVec.set(sideInput, 0, -fwdInput);
            if (_moveVec.lengthSq() > 1) _moveVec.normalize();
            _moveVec.applyAxisAngle(_yAxis, g.playerYaw);

            const moveSpeed = 4.4 * delta;
            g.playerPos.x += _moveVec.x * moveSpeed;
            g.playerPos.z += _moveVec.z * moveSpeed;

            g.playerPos.x = Math.max(-5.35, Math.min(5.35, g.playerPos.x));
            g.playerPos.z = Math.max(-14.2, Math.min(7.2, g.playerPos.z));

            for (let i = 0; i < g.staticColliders.length; i++) {
              resolveCircleAABB(g.playerPos, PLAYER_RADIUS, g.staticColliders[i]);
            }
            for (let i = 0; i < g.plots.length; i++) {
              const p = g.plots[i];
              if (p.unlocked && p.collider) {
                resolveCircleAABB(g.playerPos, PLAYER_RADIUS, p.collider);
              }
            }

            g.walkBobTimer += delta * 9.5;
          }

          camera.position.set(
            g.playerPos.x,
            g.playerPos.y + (isMoving ? Math.sin(g.walkBobTimer) * 0.028 : 0),
            g.playerPos.z,
          );
          const dampLambda = THREE.MathUtils.clamp(
            15 + g.settings.cameraSensitivity * 4.5,
            14,
            26,
          );
          g.renderYaw = THREE.MathUtils.damp(g.renderYaw, g.playerYaw, dampLambda, delta);
          g.renderPitch = THREE.MathUtils.damp(g.renderPitch, g.playerPitch, dampLambda, delta);
          if (Math.abs(g.renderYaw - g.playerYaw) < 0.00004) g.renderYaw = g.playerYaw;
          if (Math.abs(g.renderPitch - g.playerPitch) < 0.00004) g.renderPitch = g.playerPitch;
          camera.rotation.set(g.renderPitch, g.renderYaw, 0, 'YXZ');

          if (g.toolSwingTimer > 0) {
            g.toolSwingTimer = Math.max(0, g.toolSwingTimer - delta * 3.8);
          }
          const swingArc = Math.sin((1 - g.toolSwingTimer) * Math.PI);
          const swayX = isMoving
            ? Math.cos(g.walkBobTimer * 0.5) * 0.014
            : Math.sin(elapsed * 1.4) * 0.004;
          const swayY = isMoving
            ? Math.abs(Math.sin(g.walkBobTimer * 0.5)) * 0.016
            : Math.cos(elapsed * 1.4) * 0.004;

          toolRig.root.position.set(
            0.36 + swayX - (g.toolSwingTimer > 0 ? swingArc * 0.08 : 0),
            -0.31 - swayY - (g.toolSwingTimer > 0 ? swingArc * 0.05 : 0),
            -0.58 - (g.toolSwingTimer > 0 ? swingArc * 0.12 : 0),
          );
          toolRig.root.rotation.set(
            g.toolSwingTimer > 0 ? -swingArc * 0.55 : 0,
            g.toolSwingTimer > 0 ? swingArc * 0.22 : 0,
            g.toolSwingTimer > 0 ? swingArc * 0.18 : 0,
          );

          const useHoverAim =
            hoverOnCanvas &&
            !dragMovedPastThreshold &&
            document.pointerLockElement !== canvas &&
            !g.showTouchControls;
          const target =
            (useHoverAim ? getCurrentTarget(_hoverNDC) : null) || getCurrentTarget(_centerNDC);
          const nextCursor =
            document.pointerLockElement === canvas
              ? 'none'
              : dragMovedPastThreshold
              ? 'grabbing'
              : useHoverAim && target?.canAct
              ? 'pointer'
              : 'default';
          if (nextCursor !== lastCursorStyle) {
            lastCursorStyle = nextCursor;
            canvas.style.cursor = nextCursor;
          }
          if (target?.kind === 'plot' && target.id !== undefined) {
            const aimedPlot = g.plots[target.id];
            if (aimedPlot) {
              const aimColor = !aimedPlot.unlocked
                ? 0x94a3b8
                : target.canAct
                ? 0x34d399
                : 0xfbbf24;
              const pulse = q === 'low' ? 0.92 : 0.78 + Math.sin(elapsed * 5.2) * 0.18;
              if (aimedPlot.kind === 'bed' && aimedPlot.unlocked) {
                aimBedFrame.visible = true;
                aimBedFrame.position.set(aimedPlot.x, 0.59, aimedPlot.z);
                aimBedLineMat.color.setHex(aimColor);
                aimBedLineMat.opacity = pulse;

                aimBedOverlay.visible = q !== 'low';
                if (aimBedOverlay.visible) {
                  aimBedOverlay.position.set(aimedPlot.x, 0.616, aimedPlot.z);
                  aimBedOverlayMat.color.setHex(aimColor);
                  aimBedOverlayMat.opacity = target.canAct ? 0.15 : 0.08;
                }
                aimPipeFrame.visible = false;
                aimPipeOverlay.visible = false;
              } else if (aimedPlot.kind === 'hydroponic') {
                aimPipeFrame.visible = true;
                aimPipeFrame.position.set(aimedPlot.x - 0.04, aimedPlot.y + 0.08, aimedPlot.z);
                aimPipeLineMat.color.setHex(aimColor);
                aimPipeLineMat.opacity = pulse;

                aimPipeOverlay.visible = q !== 'low';
                if (aimPipeOverlay.visible) {
                  aimPipeOverlay.position.set(aimedPlot.x - 0.04, aimedPlot.y + 0.06, aimedPlot.z);
                  aimPipeOverlayMat.color.setHex(aimColor);
                  aimPipeOverlayMat.opacity = target.canAct ? 0.15 : 0.08;
                }
                aimBedFrame.visible = false;
                aimBedOverlay.visible = false;
              } else {
                aimBedFrame.visible = false;
                aimBedOverlay.visible = false;
                aimPipeFrame.visible = false;
                aimPipeOverlay.visible = false;
              }
            }
          } else {
            aimBedFrame.visible = false;
            aimBedOverlay.visible = false;
            aimPipeFrame.visible = false;
            aimPipeOverlay.visible = false;
          }

          const key = target
            ? `${languageRef.current}:${target.kind}:${target.id ?? ''}:${target.statusLabel}:${target.actionLabel}:${target.selectedLabel ?? ''}:${target.badgeIcon ?? ''}:${target.canAct}`
            : '';
          if (key !== g.lastReticleKey) {
            g.lastReticleKey = key;
            setReticleTarget(target);
          }
        }
      }

      if (disposed) return;
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (activeSync) {
        try {
          const gl = renderer.getContext() as WebGL2RenderingContext;
          gl.deleteSync(activeSync);
        } catch {
          // Ignore GL context cleanup errors
        }
        activeSync = null;
      }
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('pointerlockerror', onPointerLockError);
      canvas.removeEventListener('contextmenu', onCanvasContextMenu);
      canvas.removeEventListener('mousedown', onCanvasMouseDown);
      canvas.removeEventListener('mouseleave', onCanvasMouseLeave);
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
      canvas.removeEventListener('touchstart', onCanvasTouchStart);
      canvas.removeEventListener('touchmove', onCanvasTouchMove);
      canvas.removeEventListener('touchend', onCanvasTouchEnd);
      canvas.removeEventListener('touchcancel', onCanvasTouchEnd);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', onResize);

      particles.dispose();
      scene.traverse((obj) => {
        const anyObj = obj as THREE.Mesh | THREE.Points | THREE.Sprite;
        if ('geometry' in anyObj && anyObj.geometry && !anyObj.geometry.userData?.shared) {
          anyObj.geometry.dispose();
        }
        if ('material' in anyObj && anyObj.material) {
          const mats = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material];
          for (let i = 0; i < mats.length; i++) {
            const mat = mats[i];
            if (mat && !mat.userData?.shared) {
              mat.dispose();
            }
          }
        }
      });

      sunbeamGeo.dispose();
      lampPoolGeo.dispose();
      floorWoodTex.dispose();
      floorWoodBumpTex.dispose();
      frameWoodTex.dispose();
      frameWoodBumpTex.dispose();
      brushedMetalTex.dispose();
      hydroPipeTex.dispose();
      skyTex.dispose();
      cityTex.dispose();
      soilDryTex.dispose();
      soilPlowedTex.dispose();
      soilWetTex.dispose();
      furrowBumpTex.dispose();
      wetRoughnessTex.dispose();
      glowHaloTex.dispose();
      ambientMoteTex.dispose();
      sunbeamTex.dispose();
      waterBadgeTex.dispose();
      readyBadgeTex.dispose();
      waterBadgeMat.dispose();
      readyBadgeMat.dispose();
      dripRailMat.dispose();
      dripNozzleMat.dispose();
      sunbeamMat.dispose();
      moteMat.dispose();
      lampPoolMat.dispose();
      lampHaloMats.forEach((m) => m.dispose());
      envTexture.dispose();

      g.plots = [];
      g.staticColliders = [];
      g.interactables = [];
      g.lampMats = [];
      g.lampHalos = [];
      g.lampHaloMats = [];
      g.lights = { hemi: null, sun: null, rim: null, lamps: [] };
      g.camera = null;
      g.renderer = null;
      g.scene = null;
      g.envTexture = null;
      g.skyMesh = null;
      g.starsMat = null;
      g.toolRig = null;
      g.particles = null;
      g.triggerActionFn = null;
      g.refreshPlotFn = null;
      g.syncUnlocksFn = null;

      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [applyProgress, pushNotice, scheduleAutoSave]);

  // Zero-lag Virtual Joystick Pointer Handlers (direct DOM transform, zero React re-renders)
  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const g = gameRef.current;
    const dx = clientX - g.joystickOrigin.x;
    const dy = clientY - g.joystickOrigin.y;
    const maxRadius = 38 * settings.touchControlScale;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;

    if (joystickKnobRef.current) {
      joystickKnobRef.current.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
    }
    g.touchMoveX = maxRadius > 0 ? ox / maxRadius : 0;
    g.touchMoveZ = maxRadius > 0 ? -oy / maxRadius : 0;
  };

  const resetJoystick = () => {
    const g = gameRef.current;
    g.joystickTouchId = null;
    g.touchMoveX = 0;
    g.touchMoveZ = 0;
    if (joystickKnobRef.current) {
      joystickKnobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
  };

  const handleJoystickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (isPaused) return;
    const g = gameRef.current;
    if (g.joystickTouchId !== null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    g.joystickTouchId = e.pointerId;
    g.joystickOrigin = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoystickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const g = gameRef.current;
    if (g.joystickTouchId !== e.pointerId) return;
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoystickPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const g = gameRef.current;
    if (g.joystickTouchId === e.pointerId) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
      resetJoystick();
    }
  };

  const handleStartNextDay = () => {
    const g = gameRef.current;
    const nextDay = g.dayNumber + 1;
    g.dayNumber = nextDay;
    g.dayTime = 0;
    g.nightNotified = false;
    g.lastDayUiSync = 0;
    g.harvestedToday = 0;
    g.earnedToday = 0;
    g.plantedToday = 0;
    g.ordersCompletedToday = 0;

    // Refresh unstarted orders with the new day's tiered Local / VIP bonuses
    const refreshedOrders = g.orders.map((ord) =>
      ord.delivered === 0 ? createOrder(g.nextOrderId++, nextDay) : ord,
    );
    g.orders = refreshedOrders;
    setOrders(refreshedOrders);

    setDayStats({
      dayNumber: nextDay,
      dayTime: 0,
      harvestedToday: 0,
      earnedToday: 0,
      plantedToday: 0,
      ordersCompletedToday: 0,
      totalHarvested: g.totalHarvested,
      totalEarned: g.totalEarned,
      totalOrdersCompleted: g.totalOrdersCompleted,
    });
    setDaySummaryOpen(false);
    pushNotice(
      languageRef.current === 'en'
        ? `Day ${nextDay} begins!`
        : `¡Amanece el Día ${nextDay}!`,
      'info',
    );
    scheduleAutoSave(true);
  };

  const hotbarSlots: { id: ToolType; label: string; shortLabel: string; icon: string; key: string }[] = [
    { id: 'trowel', label: hud.tools.trowel.label, shortLabel: hud.tools.trowel.shortLabel, icon: '⛏️', key: '1' },
    { id: 'watering_can', label: hud.tools.watering_can.label, shortLabel: hud.tools.watering_can.shortLabel, icon: '🚿', key: '2' },
    { id: 'seeds', label: `${hud.tools.seeds.label} (${totalSeeds})`, shortLabel: `${hud.tools.seeds.shortLabel} (${totalSeeds})`, icon: CROPS[selectedCrop].icon, key: '3' },
    { id: 'fertilizer', label: `${hud.tools.fertilizer.label} (${fertilizerCount})`, shortLabel: `${hud.tools.fertilizer.shortLabel} (${fertilizerCount})`, icon: '🧪', key: '4' },
  ];

  const joystickSizePx = Math.round(96 * settings.touchControlScale);
  const actionBtnSizePx = Math.round(76 * settings.touchControlScale);

  const timePhaseLabel =
    dayStats.dayTime < 0.35
      ? hud.phaseSunset
      : dayStats.dayTime < 0.72
      ? hud.phaseDusk
      : hud.phaseNight;

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#16100b] select-none font-sans text-amber-50">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#16100b] p-6 text-center">
          <div className="max-w-md rounded-2xl bg-[#221911] border border-amber-500/30 p-6 space-y-3">
            <h2 className="text-xl font-bold text-amber-200">{hud.webglTitle}</h2>
            <p className="text-sm text-amber-100/75">{hud.webglDesc}</p>
          </div>
        </div>
      )}

      {/* Interactive 16:9 Login & Cover Screen */}
      {!gameStarted && (
        <LoginCover
          language={language}
          onChangeLanguage={handleChangeLanguage}
          hasSavedGame={hasSavedGame}
          firebaseUser={firebaseUser}
          cloudStatus={cloudStatus}
          lastCloudSyncError={lastCloudSyncError}
          onSignInEmail={async (email, password) => {
            try {
              const user = await signInEmail(email, password);
              firebaseUserRef.current = user;
              setCloudStatus('syncing');
              setLastCloudSyncError(null);
              const cloudData = await loadCloudProgress(user.uid);
              if (firebaseUserRef.current?.uid !== user.uid) return;
              if (cloudData) {
                applyProgress(cloudData);
                try {
                  localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(cloudData));
                  setHasSavedGame(true);
                } catch {
                  // Ignore
                }
                pushNotice(LOGIN_COPY[language].cloudLoadedNotice, 'info');
              } else {
                const snap = buildProgressSnapshot();
                await saveCloudProgress(user.uid, user.email || email, language, snap);
                try {
                  localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(snap));
                  setHasSavedGame(true);
                } catch {
                  // Ignore
                }
                pushNotice(LOGIN_COPY[language].cloudSavedNotice, 'info');
              }
              setCloudStatus('synced');
              setGameStarted(true);
            } catch (err) {
              setCloudStatus('error');
              throw new Error(mapAuthError(err, language));
            }
          }}
          onRegisterEmail={async (email, password, termsAccepted) => {
            try {
              const user = await registerEmail(email, password, language, termsAccepted);
              firebaseUserRef.current = user;
              setCloudStatus('syncing');
              setLastCloudSyncError(null);
              const snap = buildProgressSnapshot();
              await saveCloudProgress(user.uid, user.email || email, language, snap);
              if (firebaseUserRef.current?.uid !== user.uid) return;
              try {
                localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(snap));
                setHasSavedGame(true);
              } catch {
                // Ignore
              }
              setCloudStatus('synced');
              pushNotice(LOGIN_COPY[language].cloudSavedNotice, 'info');
              setGameStarted(true);
            } catch (err) {
              setCloudStatus('error');
              throw new Error(mapAuthError(err, language));
            }
          }}
          onResetPassword={async (email) => {
            try {
              await resetPassword(email);
            } catch (err) {
              throw new Error(mapAuthError(err, language));
            }
          }}
          onSignInGoogle={async () => {
            try {
              const user = await signInWithGoogle(language);
              firebaseUserRef.current = user;
              setCloudStatus('syncing');
              setLastCloudSyncError(null);
              const cloudData = await loadCloudProgress(user.uid);
              if (firebaseUserRef.current?.uid !== user.uid) return;
              if (cloudData) {
                applyProgress(cloudData);
                try {
                  localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(cloudData));
                  setHasSavedGame(true);
                } catch {
                  // Ignore
                }
                pushNotice(LOGIN_COPY[language].cloudLoadedNotice, 'info');
              } else {
                const snap = buildProgressSnapshot();
                await saveCloudProgress(user.uid, user.email || '', language, snap);
                try {
                  localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(snap));
                  setHasSavedGame(true);
                } catch {
                  // Ignore
                }
                pushNotice(LOGIN_COPY[language].cloudSavedNotice, 'info');
              }
              setCloudStatus('synced');
              setGameStarted(true);
            } catch (err) {
              setCloudStatus('error');
              throw new Error(mapAuthError(err, language));
            }
          }}
          onSyncNow={async () => {
            await syncNowToCloud();
            pushNotice(LOGIN_COPY[language].cloudSavedNotice, 'info');
          }}
          onSignOut={handleSignOut}
          onContinueAsGuest={() => {
            setGameStarted(true);
          }}
          onEnterAsSignedInUser={async () => {
            const activeUser = firebaseUserRef.current;
            if (activeUser) {
              setCloudStatus('syncing');
              setLastCloudSyncError(null);
              try {
                const cloudData = await loadCloudProgress(activeUser.uid);
                if (firebaseUserRef.current?.uid !== activeUser.uid) return;
                if (cloudData) {
                  applyProgress(cloudData);
                  try {
                    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(cloudData));
                    setHasSavedGame(true);
                  } catch {
                    // Ignore
                  }
                }
                setCloudStatus('synced');
              } catch (err) {
                if (firebaseUserRef.current?.uid !== activeUser.uid) return;
                setCloudStatus('error');
                setLastCloudSyncError(err instanceof Error ? err.message : String(err));
              }
            }
            setGameStarted(true);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTutorial={() => setTutorialOpen(true)}
        />
      )}

      {/* Active Game HUD */}
      {gameStarted && (
        <>
          {/* Top Bar */}
          <div className="pointer-events-none absolute top-2 inset-x-2 sm:top-3.5 sm:inset-x-4 z-20 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1.5 sm:gap-2">
            {/* Stats + Quick Utility Buttons (Row 1 on portrait mobile, Top-Right on >=640px) */}
            <div className="pointer-events-auto sm:order-2 flex flex-col items-end gap-1.5 w-full sm:w-auto">
              <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto">
                <div className="flex items-center gap-2.5 sm:gap-3 bg-[#19130e]/92 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-amber-500/35 shadow-lg">
                  <div className="text-left sm:text-right">
                    <div className="text-[10px] font-semibold text-emerald-400 uppercase leading-none">
                      {hud.moneyLabel}
                    </div>
                    <div className="font-mono tabular-nums text-xs sm:text-base font-extrabold text-emerald-300 mt-0.5 leading-none">
                      ${money.toLocaleString()}
                    </div>
                  </div>
                  <div className="h-5 w-px bg-white/15" />
                  <div className="text-left sm:text-right">
                    <div className="text-[10px] font-semibold text-amber-400 uppercase leading-none">
                      {hud.goalLabel}
                    </div>
                    <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-amber-200 mt-0.5 leading-none">
                      {goalCount}/{GOAL_TARGET}
                    </div>
                  </div>
                  <div className="h-5 w-px bg-white/15 hidden md:block" />
                  <div className="text-right hidden md:block">
                    <div className="text-[10px] font-semibold text-rose-300 uppercase leading-none">
                      {hud.basketLabel}
                      {harvestBonusPct > 0 ? ` +${harvestBonusPct}%` : ''}
                      {basketPacked ? ' +15%' : ''}
                    </div>
                    <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-rose-200 mt-0.5 leading-none">
                      {basketCount}/{basketCapacity}
                      {basketCount > 0 ? ` ($${basketValue})` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                  <button
                    data-ui-control="true"
                    onClick={() => {
                      const nextMuted = !settings.muted;
                      updateSettings({ muted: nextMuted });
                      if (!nextMuted) soundFX.playClick();
                    }}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#19130e]/92 hover:bg-[#292017] text-amber-300 border border-amber-500/35 flex items-center justify-center shadow-lg transition cursor-pointer shrink-0"
                    title={settings.muted ? hud.soundUnmute : hud.soundMute}
                    aria-label={hud.soundToggle}
                  >
                    {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>

                  <button
                    data-ui-control="true"
                    onClick={() => {
                      soundFX.playClick();
                      setHudCloudOpen(false);
                      setTutorialOpen(true);
                    }}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#19130e]/92 hover:bg-[#292017] text-amber-300 border border-amber-500/35 flex items-center justify-center shadow-lg transition cursor-pointer shrink-0"
                    title={hud.guideBtn}
                    aria-label={hud.guideBtn}
                  >
                    <HelpCircle className="w-4 h-4" />
                  </button>

                  <button
                    data-ui-control="true"
                    onClick={() => {
                      soundFX.playClick();
                      setHudCloudOpen((v) => !v);
                    }}
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#19130e]/92 hover:bg-[#292017] border flex items-center justify-center shadow-lg transition cursor-pointer shrink-0 ${
                      firebaseUser
                        ? cloudStatus === 'error'
                          ? 'border-red-400/60 text-red-300'
                          : 'border-emerald-400/50 text-emerald-300'
                        : 'border-amber-500/35 text-amber-200/80'
                    }`}
                    title={LOGIN_COPY[language].cloudTitle}
                    aria-label={LOGIN_COPY[language].cloudTitle}
                  >
                    {firebaseUser ? <Cloud className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
                  </button>

                  <button
                    data-ui-control="true"
                    onClick={() => {
                      soundFX.playClick();
                      setHudCloudOpen(false);
                      setSettingsOpen(true);
                    }}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#19130e]/92 hover:bg-[#292017] text-amber-300 border border-amber-500/35 flex items-center justify-center shadow-lg transition cursor-pointer shrink-0"
                    title={hud.settingsBtn}
                    aria-label={hud.settingsBtn}
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* In-Game Cloud Sync Popover */}
              {hudCloudOpen && (
                <div
                  data-ui-control="true"
                  className="w-64 sm:w-72 max-w-[calc(100vw-16px)] max-h-[65dvh] overflow-y-auto rounded-xl bg-[#19130e]/96 border border-amber-500/40 shadow-2xl p-3.5 text-amber-50 space-y-2.5"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <span className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                      {firebaseUser ? (
                        <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <CloudOff className="w-3.5 h-3.5 text-amber-300" />
                      )}
                      <span>{LOGIN_COPY[language].cloudTitle}</span>
                    </span>
                    <button
                      onClick={() => setHudCloudOpen(false)}
                      className="w-6 h-6 rounded bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {firebaseUser ? (
                    <>
                      <div className="text-[11px] text-emerald-300 break-all">
                        {firebaseUser.email || firebaseUser.uid}
                      </div>
                      {lastCloudSyncError && (
                        <div className="text-[10px] text-red-300 bg-red-950/60 p-1.5 rounded">
                          {lastCloudSyncError}
                        </div>
                      )}
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => {
                            soundFX.playClick();
                            void syncNowToCloud();
                          }}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>{LOGIN_COPY[language].cloudSyncNow}</span>
                        </button>
                        <button
                          onClick={() => {
                            soundFX.playClick();
                            void handleSignOut();
                          }}
                          className="py-1.5 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-amber-100 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <LogOut className="w-3 h-3" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-[11px] text-amber-200/75">
                        {LOGIN_COPY[language].cloudGuestMode}
                      </div>
                      <button
                        onClick={() => {
                          soundFX.playClick();
                          setHudCloudOpen(false);
                          setGameStarted(false);
                        }}
                        className="w-full py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                      >
                        {LOGIN_COPY[language].tabSignIn} / {LOGIN_COPY[language].tabRegister}
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Discreet Auto-Saved Indicator */}
              {savedIndicator && (
                <div className="flex items-center gap-1 bg-[#19130e]/85 px-2.5 py-0.5 rounded-lg border border-emerald-500/30 text-[11px] font-semibold text-emerald-300">
                  <Check className="w-3 h-3" />
                  <span>{firebaseUser ? hud.savedCloud : hud.savedLocal}</span>
                </div>
              )}
            </div>

            {/* Objective + Day Cycle + Orders Modal Trigger (Full-width Row 2 on portrait mobile, Top-Left on >=640px) */}
            <div className="pointer-events-auto sm:order-1 flex flex-col gap-1.5 w-full sm:w-auto sm:max-w-[50vw] md:max-w-md">
              <div
                data-ui-control="true"
                title={objective}
                className="flex items-start gap-2 sm:gap-2.5 bg-[#19130e]/92 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-amber-500/35 shadow-lg"
              >
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-br from-amber-400 to-emerald-500 flex items-center justify-center text-neutral-950 shrink-0 mt-0.5">
                  <Leaf className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider leading-none">
                    {hud.objectiveHeader}
                  </div>
                  <div className="text-[11px] sm:text-xs font-bold text-amber-50 leading-snug break-words mt-0.5">
                    {objective}
                  </div>
                </div>
              </div>

              {/* Day + Orders Compact Controls Row */}
              <div className="flex flex-wrap items-center gap-1.5">
                <div
                  data-ui-control="true"
                  className="flex items-center gap-1.5 sm:gap-2 bg-[#19130e]/92 px-2.5 py-1.5 rounded-xl border border-amber-500/30 shadow-md"
                >
                  <span className="text-amber-300 shrink-0">
                    {dayStats.dayTime < 0.35 ? (
                      <Sun className="w-3.5 h-3.5" />
                    ) : dayStats.dayTime < 0.72 ? (
                      <Sunset className="w-3.5 h-3.5" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-sky-300" />
                    )}
                  </span>
                  <span className="text-[11px] font-semibold text-amber-100 whitespace-nowrap tabular-nums">
                    {hud.dayLabel} {dayStats.dayNumber} · {timePhaseLabel}
                  </span>
                  <button
                    onClick={() => {
                      soundFX.playDayEnd();
                      setDaySummaryOpen(true);
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${
                      dayStats.dayTime >= 0.72
                        ? 'bg-amber-500 hover:bg-amber-400 text-neutral-950'
                        : 'bg-white/10 hover:bg-white/20 text-amber-200'
                    }`}
                  >
                    {hud.closeDay}
                  </button>
                </div>

                <button
                  data-ui-control="true"
                  onClick={() => {
                    soundFX.playClick();
                    setOrdersOpen((o) => !o);
                  }}
                  className="flex items-center gap-1.5 bg-[#19130e]/92 hover:bg-[#261d15] px-2.5 py-1.5 rounded-xl border border-emerald-500/35 text-[11px] font-bold text-emerald-200 shadow-md transition cursor-pointer whitespace-nowrap"
                >
                  <ClipboardList className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{hud.ordersBtn} ({orders.length})</span>
                  {orders.some((o) => o.tier === 'vip') && (
                    <span className="px-1 py-px rounded bg-amber-500/25 text-amber-300 border border-amber-400/40 text-[9px] font-extrabold">
                      VIP
                    </span>
                  )}
                </button>
              </div>

              {/* Discreet, non-intrusive Day 1 Starter Hint */}
              {!isPaused && dayStats.dayNumber === 1 && !hintDismissed && day1HintStep < 4 && (
                <div
                  data-ui-control="true"
                  className="flex items-start gap-2 bg-[#16110c]/88 px-2.5 py-1.5 rounded-xl border border-emerald-400/35 shadow-lg max-w-full sm:max-w-sm"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-300">
                        {DAY1_HINT_COPY[language].badge}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[0, 1, 2, 3].map((idx) => (
                          <span
                            key={idx}
                            className={`h-1 rounded-full transition-all ${
                              idx < day1HintStep
                                ? 'w-2.5 bg-emerald-400'
                                : idx === day1HintStep
                                ? 'w-3 bg-amber-300'
                                : 'w-1.5 bg-white/20'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] font-medium text-amber-100/90 leading-snug mt-0.5">
                      {DAY1_HINT_COPY[language].steps[day1HintStep]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      gameRef.current.tutorialStep = 4;
                      setDay1HintStep(4);
                      setHintDismissed(true);
                      scheduleAutoSave(false);
                    }}
                    className="w-5 h-5 rounded-md bg-white/8 hover:bg-white/15 flex items-center justify-center text-amber-200/80 shrink-0 cursor-pointer"
                    aria-label={DAY1_HINT_COPY[language].closeAria}
                    title={DAY1_HINT_COPY[language].closeAria}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Floating Status Notices Stack */}
          {notices.length > 0 && (
            <div className="pointer-events-none fixed top-36 sm:top-24 [@media(max-height:500px)]:top-20 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 max-w-[88vw]">
              {notices.map((n) => (
                <div
                  key={n.id}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-xl border text-center ${
                    n.tone === 'money'
                      ? 'bg-emerald-950/95 border-emerald-400/50 text-emerald-200'
                      : n.tone === 'order'
                      ? 'bg-amber-950/95 border-amber-400/60 text-amber-200'
                      : n.tone === 'upgrade'
                      ? 'bg-cyan-950/95 border-cyan-400/50 text-cyan-200'
                      : n.tone === 'warn'
                      ? 'bg-red-950/95 border-red-400/50 text-red-200'
                      : 'bg-[#19130e]/95 border-amber-500/40 text-amber-100'
                  }`}
                >
                  {n.text}
                </div>
              ))}
            </div>
          )}

          {/* Smart Center Reticle & Contextual Label */}
          <div className="pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-center">
            <div
              className={`rounded-full transition-transform duration-150 ${
                reticleTarget?.canAct
                  ? 'w-3.5 h-3.5 bg-emerald-400 ring-4 ring-emerald-400/35 scale-110'
                  : reticleTarget
                  ? 'w-2.5 h-2.5 bg-amber-300 ring-2 ring-amber-400/40'
                  : 'w-2 h-2 bg-white/85 ring-2 ring-black/40'
              }`}
            />

            {reticleTarget && (
              <div
                className={`mt-3 px-3.5 py-1.5 rounded-xl bg-[#16100b]/90 shadow-lg text-center max-w-[82vw] border ${
                  reticleTarget.canAct ? 'border-emerald-400/55' : 'border-amber-500/40'
                }`}
              >
                <div className="text-[11px] font-medium text-amber-100/85 leading-tight">
                  {reticleTarget.statusLabel}
                </div>
                <div
                  className={`text-xs font-bold leading-tight mt-0.5 flex items-center justify-center gap-1 ${
                    reticleTarget.canAct ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {reticleTarget.badgeIcon && (
                    <span className="text-sm leading-none">{reticleTarget.badgeIcon}</span>
                  )}
                  <span>{reticleTarget.actionLabel}</span>
                </div>
                {reticleTarget.selectedLabel && (
                  <div className="text-[10px] font-semibold text-amber-200/70 leading-tight mt-0.5">
                    {reticleTarget.selectedLabel}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Center: Seed Picker + Water Gauge + Compact Hotbar */}
          <div
            data-ui-control="true"
            className={`fixed left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[calc(100vw-16px)] ${
              showTouchControls ? 'bottom-[108px] min-[600px]:bottom-3' : 'bottom-4'
            }`}
          >
            {currentTool === 'seeds' && (
              <div className="flex items-center gap-1 bg-[#19130e]/92 p-1 rounded-xl border border-emerald-500/35 shadow-lg overflow-x-auto max-w-full">
                {CROP_ORDER.map((cropId) => {
                  const crop = CROPS[cropId];
                  const cropLoc = CROP_I18N[language][cropId];
                  const active = selectedCrop === cropId;
                  return (
                    <button
                      key={cropId}
                      type="button"
                      title={cropLoc.name}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        soundFX.playClick();
                        setSelectedCrop(cropId);
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0 touch-manipulation ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'text-amber-100/80 hover:bg-white/10'
                      }`}
                    >
                      <span>{crop.icon}</span>
                      <span className="hidden md:inline">{cropLoc.shortName}</span>
                      <span className="font-mono text-[10px] opacity-90">{seeds[cropId]}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2 bg-[#19130e]/90 px-3 py-1 rounded-lg border border-sky-500/30 text-[11px] font-semibold text-sky-200 shadow-md">
              <span className="whitespace-nowrap">💧 {Math.round(waterLevel)}/{maxWater}</span>
              <div className="w-16 sm:w-28 h-2 bg-black/50 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-200"
                  style={{ width: `${Math.min(100, (waterLevel / maxWater) * 100)}%` }}
                />
              </div>
              {upgrades.autoIrrigation && (
                <span className="px-1.5 py-px rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-[9px] font-bold">
                  AUTO
                </span>
              )}
              {upgrades.fastWatering && (
                <span className="text-amber-300 text-[10px] font-bold" title="Pressurized">
                  ⚡
                </span>
              )}
              <span className="md:hidden text-rose-200 whitespace-nowrap font-mono">
                🧺 {basketCount}/{basketCapacity}
                {harvestBonusPct > 0 ? ` +${harvestBonusPct}%` : ''}
              </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 bg-[#19130e]/92 p-1.5 rounded-2xl border border-amber-500/35 shadow-xl">
              {hotbarSlots.map((slot) => {
                const active = currentTool === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    title={slot.label}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      soundFX.playClick();
                      setCurrentTool(slot.id);
                    }}
                    className={`relative min-w-[46px] md:min-w-[76px] px-2 py-1.5 md:px-3 md:py-2 rounded-xl flex flex-col items-center justify-center transition cursor-pointer touch-manipulation ${
                      active
                        ? 'bg-gradient-to-t from-amber-600 to-amber-500 text-white ring-2 ring-amber-300 shadow-md'
                        : 'bg-white/8 hover:bg-white/14 text-amber-100/85'
                    }`}
                  >
                    <span className="hidden md:block absolute top-1 left-1.5 text-[10px] font-mono font-bold opacity-80">
                      {slot.key}
                    </span>
                    <span className="text-lg md:text-xl leading-none">{slot.icon}</span>
                    <span className="text-[10px] md:text-[11px] font-semibold mt-1 whitespace-nowrap">
                      <span className="md:hidden">{slot.shortLabel}</span>
                      <span className="hidden md:inline">{slot.label}</span>
                    </span>
                  </button>
                );
              })}

              <div className="w-px h-8 bg-white/15 mx-0.5" />

              <button
                type="button"
                title={hud.shopBtn}
                onClick={(e) => {
                  e.currentTarget.blur();
                  soundFX.playClick();
                  setShopOpen(true);
                }}
                className="relative min-w-[46px] md:min-w-[68px] px-2 py-1.5 md:px-3 md:py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl flex flex-col items-center justify-center transition cursor-pointer shadow-sm touch-manipulation"
              >
                <span className="hidden md:block absolute top-1 left-1.5 text-[10px] font-mono font-bold opacity-80">
                  T
                </span>
                <ShoppingBag className="w-4 h-4 md:w-5 md:h-5" />
                <span className="text-[10px] md:text-[11px] font-semibold mt-1 whitespace-nowrap">
                  {hud.shopBtn}
                </span>
              </button>
            </div>
          </div>

          {/* Touch Controls (hidden automatically when any modal or popover is open so touches are never blocked) */}
          {showTouchControls && !isPaused && (
            <>
              <div
                data-ui-control="true"
                onTouchStart={(e) => e.stopPropagation()}
                onPointerDown={handleJoystickPointerDown}
                onPointerMove={handleJoystickPointerMove}
                onPointerUp={handleJoystickPointerUp}
                onPointerCancel={handleJoystickPointerUp}
                onLostPointerCapture={handleJoystickPointerUp}
                style={{ width: joystickSizePx, height: joystickSizePx }}
                className="fixed bottom-3 left-3 z-30 rounded-full bg-[#19130e]/70 border-2 border-amber-400/40 flex items-center justify-center touch-none select-none shadow-xl"
              >
                <div
                  ref={joystickKnobRef}
                  className="rounded-full bg-amber-500/90 border border-amber-200/70 shadow-md pointer-events-none will-change-transform"
                  style={{
                    width: Math.round(joystickSizePx * 0.44),
                    height: Math.round(joystickSizePx * 0.44),
                  }}
                />
              </div>

              <button
                type="button"
                data-ui-control="true"
                onTouchStart={(e) => e.stopPropagation()}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  useBtnPointerHandledRef.current = true;
                  gameRef.current.triggerActionFn?.();
                }}
                onPointerCancel={() => {
                  useBtnPointerHandledRef.current = false;
                }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (useBtnPointerHandledRef.current) {
                    useBtnPointerHandledRef.current = false;
                    return;
                  }
                  gameRef.current.triggerActionFn?.();
                }}
                style={{ width: actionBtnSizePx, height: actionBtnSizePx }}
                className={`fixed bottom-3 right-3 z-30 rounded-full font-extrabold text-xs tracking-wide shadow-2xl border-2 flex flex-col items-center justify-center active:scale-95 transition cursor-pointer touch-none select-none ${
                  reticleTarget?.canAct
                    ? 'bg-gradient-to-tr from-emerald-600 to-amber-500 border-emerald-200 text-white'
                    : 'bg-[#19130e]/85 border-amber-400/45 text-amber-100'
                }`}
              >
                <span className="leading-none">
                  {reticleTarget?.badgeIcon ? `${reticleTarget.badgeIcon} ` : ''}
                  {hud.useBtn}
                </span>
                {reticleTarget?.canAct && (
                  <span className="text-[9px] font-semibold opacity-95 max-w-[90%] truncate px-1 mt-0.5 leading-none">
                    {reticleTarget.actionLabel.split(' ')[0]}
                  </span>
                )}
              </button>
            </>
          )}
        </>
      )}

      {/* Modals */}
      {settingsOpen && (
        <SettingsModal
          language={language}
          onChangeLanguage={handleChangeLanguage}
          settings={settings}
          dayStats={dayStats}
          upgrades={upgrades}
          onUpdateSettings={updateSettings}
          onClose={() => setSettingsOpen(false)}
          onSaveProgress={saveProgress}
          onRestartTutorial={() => {
            gameRef.current.tutorialStep = 0;
            setDay1HintStep(0);
            setHintDismissed(false);
            setObjectiveKey('prepare');
            setSettingsOpen(false);
            setTutorialOpen(true);
          }}
          onResetGame={resetGame}
        />
      )}

      {shopOpen && (
        <ShopModal
          language={language}
          money={money}
          selectedCrop={selectedCrop}
          seeds={seeds}
          fertilizerCount={fertilizerCount}
          waterLevel={waterLevel}
          maxWater={maxWater}
          basketCapacity={basketCapacity}
          upgrades={upgrades}
          onSelectCrop={(crop) => {
            setSelectedCrop(crop);
            const lang = languageRef.current;
            pushNotice(
              `${lang === 'en' ? 'Active seed' : 'Semilla activa'}: ${CROPS[crop].icon} ${CROP_I18N[lang][crop].name}`,
              'info',
            );
          }}
          onBuyCropPack={(crop) => {
            const g = gameRef.current;
            const cost = CROPS[crop].packPrice;
            if (g.money >= cost) {
              const nextMoney = g.money - cost;
              const nextSeeds = { ...g.seeds, [crop]: g.seeds[crop] + 5 };
              g.money = nextMoney;
              g.seeds = nextSeeds;
              g.selectedCrop = crop;
              soundFX.playPurchase();
              setMoney(nextMoney);
              setSeeds(nextSeeds);
              setSelectedCrop(crop);
              const lang = languageRef.current;
              const cropName = CROP_I18N[lang][crop].name;
              pushNotice(
                lang === 'en' ? `+5 ${cropName} seeds` : `+5 Semillas de ${cropName}`,
                'info',
              );
              scheduleAutoSave(true);
            }
          }}
          onBuyFertilizer={() => {
            const g = gameRef.current;
            if (g.money >= 350) {
              const nextMoney = g.money - 350;
              const nextFert = g.fertilizerCount + 5;
              g.money = nextMoney;
              g.fertilizerCount = nextFert;
              soundFX.playPurchase();
              setMoney(nextMoney);
              setFertilizerCount(nextFert);
              pushNotice(
                languageRef.current === 'en' ? '+5 Fertilizer purchased' : '+5 Fertilizante comprado',
                'info',
              );
              scheduleAutoSave(true);
            }
          }}
          onRefillWaterPaid={() => {
            const g = gameRef.current;
            if (g.money >= 50 && g.waterLevel < g.maxWater) {
              const nextMoney = g.money - 50;
              g.money = nextMoney;
              g.waterLevel = g.maxWater;
              soundFX.playWater();
              setMoney(nextMoney);
              setWaterLevel(g.maxWater);
              pushNotice(
                languageRef.current === 'en'
                  ? 'Watering can refilled to 100%'
                  : 'Regadera recargada al 100%',
                'info',
              );
              scheduleAutoSave(true);
            }
          }}
          onUpgradeWaterXL={() => {
            const g = gameRef.current;
            const curLvl = g.upgrades.waterCapacityLevel;
            const cost = getWaterXLPrice(curLvl);
            if (curLvl < MAX_WATER_CAPACITY_LEVEL && g.money >= cost) {
              const nextMoney = g.money - cost;
              const nextUpgrades = { ...g.upgrades, waterCapacityLevel: curLvl + 1 };
              const nextMaxWater = getEffectiveWaterCapacity(nextUpgrades);
              const nextWater = Math.min(nextMaxWater, g.waterLevel + 75);
              g.money = nextMoney;
              g.upgrades = nextUpgrades;
              g.maxWater = nextMaxWater;
              g.waterLevel = nextWater;
              g.syncUnlocksFn?.(nextUpgrades);
              soundFX.playUpgrade();
              setMoney(nextMoney);
              setUpgrades(nextUpgrades);
              setMaxWater(nextMaxWater);
              setWaterLevel(nextWater);
              pushNotice(
                languageRef.current === 'en'
                  ? `XL Watering Can Lv.${curLvl + 1} (${nextMaxWater}L capacity)!`
                  : `¡Regadera XL Nv.${curLvl + 1} (${nextMaxWater}L capacidad)!`,
                'upgrade',
              );
              scheduleAutoSave(true);
            }
          }}
          onUpgradeBasketXL={() => {
            const g = gameRef.current;
            const curLvl = g.upgrades.basketCapacityLevel;
            const cost = getBasketXLPrice(curLvl);
            if (curLvl < MAX_BASKET_CAPACITY_LEVEL && g.money >= cost) {
              const nextMoney = g.money - cost;
              const nextUpgrades = { ...g.upgrades, basketCapacityLevel: curLvl + 1 };
              const nextCap = getEffectiveBasketCapacity(nextUpgrades);
              g.money = nextMoney;
              g.upgrades = nextUpgrades;
              g.basketCapacity = nextCap;
              soundFX.playUpgrade();
              setMoney(nextMoney);
              setUpgrades(nextUpgrades);
              pushNotice(
                languageRef.current === 'en'
                  ? `XL Basket Lv.${curLvl + 1} (${nextCap} slots)!`
                  : `¡Canasta XL Nv.${curLvl + 1} (${nextCap} espacios)!`,
                'upgrade',
              );
              scheduleAutoSave(true);
            }
          }}
          onUpgradeHarvestBonus={() => {
            const g = gameRef.current;
            const curLvl = g.upgrades.harvestBonusLevel || 0;
            const cost = getHarvestBonusPrice(curLvl);
            if (curLvl < MAX_HARVEST_BONUS_LEVEL && g.money >= cost) {
              const nextMoney = g.money - cost;
              const nextUpgrades = { ...g.upgrades, harvestBonusLevel: curLvl + 1 };
              const nextPct = getHarvestBonusPct(nextUpgrades);
              g.money = nextMoney;
              g.upgrades = nextUpgrades;
              g.syncUnlocksFn?.(nextUpgrades);
              soundFX.playUpgrade();
              setMoney(nextMoney);
              setUpgrades(nextUpgrades);
              pushNotice(
                languageRef.current === 'en'
                  ? `Master Harvest Lv.${curLvl + 1} (+${nextPct}% crop value)!`
                  : `¡Cosecha Maestra Nv.${curLvl + 1} (+${nextPct}% valor)!`,
                'upgrade',
              );
              scheduleAutoSave(true);
            }
          }}
          onUpgradeFastWater={() => {
            const g = gameRef.current;
            if (g.money >= 950 && !g.upgrades.fastWatering) {
              const nextMoney = g.money - 950;
              const nextUpgrades = { ...g.upgrades, fastWatering: true };
              g.money = nextMoney;
              g.upgrades = nextUpgrades;
              g.syncUnlocksFn?.(nextUpgrades);
              soundFX.playUpgrade();
              setMoney(nextMoney);
              setUpgrades(nextUpgrades);
              pushNotice(
                languageRef.current === 'en'
                  ? 'Upgrade: Pressurized Watering enabled!'
                  : '¡Mejora: Riego Presurizado activado!',
                'upgrade',
              );
              scheduleAutoSave(true);
            }
          }}
          onUpgradeAutoIrrigation={() => {
            const g = gameRef.current;
            if (g.money >= 1600 && !g.upgrades.autoIrrigation) {
              const nextMoney = g.money - 1600;
              const nextUpgrades = { ...g.upgrades, autoIrrigation: true };
              g.money = nextMoney;
              g.upgrades = nextUpgrades;
              g.syncUnlocksFn?.(nextUpgrades);
              soundFX.playUpgrade();
              setMoney(nextMoney);
              setUpgrades(nextUpgrades);
              pushNotice(
                languageRef.current === 'en'
                  ? 'Upgrade: Automatic Drip Irrigation installed!'
                  : '¡Mejora: Riego Automático por Goteo instalado!',
                'upgrade',
              );
              scheduleAutoSave(true);
            }
          }}
          onUpgradeDoubleFertilizer={() => {
            const g = gameRef.current;
            const curLvl = Math.max(g.upgrades.fertilizerLevel || 0, g.upgrades.doubleFertilizer ? 1 : 0);
            const cost = getFertilizerUpgradePrice(curLvl);
            if (curLvl < MAX_FERTILIZER_LEVEL && g.money >= cost) {
              const nextMoney = g.money - cost;
              const nextUpgrades = {
                ...g.upgrades,
                fertilizerLevel: curLvl + 1,
                doubleFertilizer: true,
              };
              const nextPct = getFertilizerBonusPct(nextUpgrades);
              g.money = nextMoney;
              g.upgrades = nextUpgrades;
              g.syncUnlocksFn?.(nextUpgrades);
              soundFX.playUpgrade();
              setMoney(nextMoney);
              setUpgrades(nextUpgrades);
              pushNotice(
                languageRef.current === 'en'
                  ? `Bio-Fertilizer Lv.${curLvl + 1} (+${nextPct}% harvest value)!`
                  : `¡Bio-Fertilizante Nv.${curLvl + 1} (+${nextPct}% valor)!`,
                'upgrade',
              );
              scheduleAutoSave(true);
            }
          }}
          onUnlockExtraHydro={() => {
            const g = gameRef.current;
            if (g.money >= 1400 && !g.upgrades.extraHydroUnlocked) {
              const nextMoney = g.money - 1400;
              const nextUpgrades = { ...g.upgrades, extraHydroUnlocked: true };
              g.money = nextMoney;
              g.upgrades = nextUpgrades;
              g.syncUnlocksFn?.(nextUpgrades);
              soundFX.playUpgrade();
              setMoney(nextMoney);
              setUpgrades(nextUpgrades);
              pushNotice(
                languageRef.current === 'en'
                  ? 'Expansion: 2 upper hydroponic pipes active!'
                  : '¡Expansión: 2 tubos hidropónicos superiores activos!',
                'upgrade',
              );
              scheduleAutoSave(true);
            }
          }}
          onUnlockExtraBeds={() => {
            const g = gameRef.current;
            if (g.money >= 1800 && !g.upgrades.extraBedsUnlocked) {
              const nextMoney = g.money - 1800;
              const nextUpgrades = { ...g.upgrades, extraBedsUnlocked: true };
              g.money = nextMoney;
              g.upgrades = nextUpgrades;
              g.syncUnlocksFn?.(nextUpgrades);
              soundFX.playUpgrade();
              setMoney(nextMoney);
              setUpgrades(nextUpgrades);
              pushNotice(
                languageRef.current === 'en'
                  ? 'Expansion: 2 new wooden planter beds installed!'
                  : '¡Expansión: 2 nuevas camas de cultivo instaladas!',
                'upgrade',
              );
              scheduleAutoSave(true);
            }
          }}
          onClose={() => setShopOpen(false)}
        />
      )}

      {daySummaryOpen && (
        <DaySummaryModal
          language={language}
          dayStats={dayStats}
          upgrades={upgrades}
          totalMoney={money}
          goalCount={goalCount}
          goalTarget={GOAL_TARGET}
          onStartNextDay={handleStartNextDay}
          onContinueNight={() => setDaySummaryOpen(false)}
        />
      )}

      {ordersOpen && (
        <OrdersModal
          language={language}
          orders={orders}
          onClose={() => setOrdersOpen(false)}
        />
      )}

      {tutorialOpen && (
        <TutorialModal language={language} onClose={() => setTutorialOpen(false)} />
      )}
    </div>
  );
}
