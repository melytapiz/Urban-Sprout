/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ShoppingBag, Sprout, Wrench, X, Check, Droplets, Sparkles, Package } from 'lucide-react';
import {
  CROP_ORDER,
  CROPS,
  CropType,
  GameUpgrades,
  getBasketXLPrice,
  getFertilizerBonusPct,
  getFertilizerUpgradePrice,
  getHarvestBonusPct,
  getHarvestBonusPrice,
  getWaterXLPrice,
  Language,
  MAX_BASKET_CAPACITY_LEVEL,
  MAX_FERTILIZER_LEVEL,
  MAX_HARVEST_BONUS_LEVEL,
  MAX_WATER_CAPACITY_LEVEL,
  SeedInventory,
} from '../types/game';
import { CROP_I18N, SHOP_COPY } from '../utils/i18n';
import { soundFX } from '../utils/sound';

interface ShopModalProps {
  language: Language;
  money: number;
  selectedCrop: CropType;
  seeds: SeedInventory;
  fertilizerCount: number;
  waterLevel: number;
  maxWater: number;
  basketCapacity: number;
  upgrades: GameUpgrades;
  onSelectCrop: (crop: CropType) => void;
  onBuyCropPack: (crop: CropType) => void;
  onBuyFertilizer: () => void;
  onRefillWaterPaid: () => void;
  onUpgradeWaterXL: () => void;
  onUpgradeBasketXL: () => void;
  onUpgradeHarvestBonus: () => void;
  onUpgradeFastWater: () => void;
  onUpgradeAutoIrrigation: () => void;
  onUpgradeDoubleFertilizer: () => void;
  onUnlockExtraHydro: () => void;
  onUnlockExtraBeds: () => void;
  onClose: () => void;
}

type ShopTab = 'supplies' | 'upgrades';

const LevelPips: React.FC<{
  level: number;
  maxLevel: number;
  accentClass: string;
}> = ({ level, maxLevel, accentClass }) => (
  <div className="flex items-center gap-1 mt-1.5">
    {Array.from({ length: maxLevel }).map((_, idx) => (
      <span
        key={idx}
        className={`h-1.5 w-5 sm:w-6 rounded-full transition-colors ${
          idx < level ? accentClass : 'bg-white/12'
        }`}
      />
    ))}
  </div>
);

export const ShopModal: React.FC<ShopModalProps> = ({
  language,
  money,
  selectedCrop,
  seeds,
  fertilizerCount,
  waterLevel,
  maxWater,
  basketCapacity,
  upgrades,
  onSelectCrop,
  onBuyCropPack,
  onBuyFertilizer,
  onRefillWaterPaid,
  onUpgradeWaterXL,
  onUpgradeBasketXL,
  onUpgradeHarvestBonus,
  onUpgradeFastWater,
  onUpgradeAutoIrrigation,
  onUpgradeDoubleFertilizer,
  onUnlockExtraHydro,
  onUnlockExtraBeds,
  onClose,
}) => {
  const [tab, setTab] = useState<ShopTab>('supplies');
  const t = SHOP_COPY[language];
  const cropsText = CROP_I18N[language];

  const waterLvl = upgrades.waterCapacityLevel;
  const waterPrice = getWaterXLPrice(waterLvl);
  const waterMaxed = waterLvl >= MAX_WATER_CAPACITY_LEVEL;

  const basketLvl = upgrades.basketCapacityLevel;
  const basketPrice = getBasketXLPrice(basketLvl);
  const basketMaxed = basketLvl >= MAX_BASKET_CAPACITY_LEVEL;

  const fertLvl = Math.max(upgrades.fertilizerLevel || 0, upgrades.doubleFertilizer ? 1 : 0);
  const fertPrice = getFertilizerUpgradePrice(fertLvl);
  const fertMaxed = fertLvl >= MAX_FERTILIZER_LEVEL;
  const currentFertPct = getFertilizerBonusPct(upgrades);
  const nextFertPct = [25, 45, 65][fertLvl] ?? 65;

  const harvestLvl = upgrades.harvestBonusLevel || 0;
  const harvestPrice = getHarvestBonusPrice(harvestLvl);
  const harvestMaxed = harvestLvl >= MAX_HARVEST_BONUS_LEVEL;
  const currentHarvestPct = getHarvestBonusPct(upgrades);
  const nextHarvestPct = (harvestLvl + 1) * 10;

  return (
    <div
      data-ui-control="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 sm:p-5"
    >
      <div className="w-full max-w-xl max-h-[85dvh] flex flex-col rounded-2xl bg-[#19130e] border border-amber-500/35 shadow-2xl text-amber-50 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-5 sm:py-4 [@media(max-height:500px)]:py-2 border-b border-amber-500/20 bg-[#221911] shrink-0">
          <h2 className="text-base sm:text-lg font-bold text-amber-200 flex items-center gap-2 min-w-0">
            <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 shrink-0" />
            <span className="leading-tight">{t.title}</span>
          </h2>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="font-mono tabular-nums text-sm sm:text-base font-extrabold text-emerald-300">
              ${money.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onClose();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-amber-200 transition cursor-pointer"
              aria-label={t.closeAria}
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2.5 [@media(max-height:500px)]:py-1.5 bg-[#140f0b] border-b border-amber-500/15 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setTab('supplies');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
              tab === 'supplies'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white/5 text-amber-100/75 hover:bg-white/10'
            }`}
          >
            <Sprout className="w-4 h-4" />
            <span>{t.tabSupplies}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setTab('upgrades');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
              tab === 'upgrades'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white/5 text-amber-100/75 hover:bg-white/10'
            }`}
          >
            <Wrench className="w-4 h-4" />
            <span>{t.tabUpgrades}</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-5 [@media(max-height:500px)]:p-3 space-y-3">
          {tab === 'supplies' && (
            <>
              <div className="text-xs font-semibold text-amber-300/85 leading-snug">
                {t.seedsHint}
              </div>

              <div className="space-y-2">
                {CROP_ORDER.map((cropId) => {
                  const crop = CROPS[cropId];
                  const cropTxt = cropsText[cropId];
                  const owned = seeds[cropId];
                  const isActive = selectedCrop === cropId;
                  const canAfford = money >= crop.packPrice;
                  const effectiveSell = Math.round(crop.sellPrice * (1 + currentHarvestPct / 100));

                  return (
                    <div
                      key={cropId}
                      className={`flex items-center justify-between gap-2.5 p-3 sm:p-3.5 rounded-xl border transition ${
                        isActive
                          ? 'bg-emerald-950/45 border-emerald-400/50'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playClick();
                          onSelectCrop(cropId);
                        }}
                        className="flex items-start sm:items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <span className="text-xl sm:text-2xl shrink-0">{crop.icon}</span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-bold text-xs sm:text-sm text-amber-100">
                              {cropTxt.name}
                            </span>
                            <span className="font-mono text-xs text-emerald-300 font-semibold">
                              x{owned}
                            </span>
                            {isActive && (
                              <span className="text-[10px] font-bold text-emerald-300">
                                · {t.equipped}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-amber-200/70 leading-snug mt-0.5">
                            {t.sellLabel} ${effectiveSell}
                            {currentHarvestPct > 0 ? ` (+${currentHarvestPct}%)` : ''} · {crop.growthDurationSec}s ·{' '}
                            {cropTxt.description}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onBuyCropPack(cropId)}
                        disabled={!canAfford}
                        className={`px-3 py-2 rounded-xl font-bold text-xs tabular-nums transition whitespace-nowrap shrink-0 cursor-pointer ${
                          canAfford
                            ? 'bg-amber-600 hover:bg-amber-500 text-white'
                            : 'bg-white/10 text-white/35 cursor-not-allowed'
                        }`}
                      >
                        +5 · ${crop.packPrice}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="h-px bg-white/10 my-1.5" />

              {/* Fertilizer */}
              <div className="flex items-center justify-between gap-2.5 bg-white/5 p-3 sm:p-3.5 rounded-xl border border-white/10">
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm text-emerald-200 leading-snug">
                    🧪 {t.fertTitle} · {t.ownedLabel} {fertilizerCount}
                  </div>
                  <div className="text-[11px] sm:text-xs text-amber-200/65 leading-snug mt-0.5">
                    {t.fertDesc}
                    {currentFertPct > 0 ? ` (+${currentFertPct}%)` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onBuyFertilizer}
                  disabled={money < 350}
                  className={`px-3.5 py-2 rounded-xl font-bold text-xs tabular-nums transition whitespace-nowrap shrink-0 cursor-pointer ${
                    money >= 350
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-white/10 text-white/35 cursor-not-allowed'
                  }`}
                >
                  $350
                </button>
              </div>

              {/* Quick Water Refill */}
              <div className="flex items-center justify-between gap-2.5 bg-white/5 p-3 sm:p-3.5 rounded-xl border border-white/10">
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm text-sky-200 leading-snug">
                    💧 {t.waterTitle} ({Math.round(waterLevel)}/{maxWater})
                  </div>
                  <div className="text-[11px] sm:text-xs text-amber-200/65 leading-snug mt-0.5">
                    {t.waterDesc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRefillWaterPaid}
                  disabled={money < 50 || waterLevel >= maxWater}
                  className={`px-3.5 py-2 rounded-xl font-bold text-xs tabular-nums transition whitespace-nowrap shrink-0 cursor-pointer ${
                    money >= 50 && waterLevel < maxWater
                      ? 'bg-sky-600 hover:bg-sky-500 text-white'
                      : 'bg-white/10 text-white/35 cursor-not-allowed'
                  }`}
                >
                  {waterLevel >= maxWater ? t.fullLabel : '$50'}
                </button>
              </div>
            </>
          )}

          {tab === 'upgrades' && (
            <div className="space-y-2.5">
              {/* Active Bonuses Summary Strip */}
              <div className="rounded-xl bg-[#241b13] border border-amber-500/25 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300/80 mb-2">
                  {t.upgradesBannerTitle}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-sky-950/40 border border-sky-400/25 px-2 py-1.5">
                    <div className="text-[10px] font-semibold text-sky-300 flex items-center justify-center gap-1">
                      <Droplets className="w-3 h-3" /> {t.statWaterLabel}
                    </div>
                    <div className="font-mono text-xs font-extrabold text-sky-100 mt-0.5">
                      {maxWater}L
                    </div>
                    {(upgrades.autoIrrigation || upgrades.fastWatering) && (
                      <div className="text-[9px] font-bold text-cyan-300 mt-0.5 leading-tight">
                        {upgrades.autoIrrigation ? t.statDripOn : t.statPressurizedOn}
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg bg-emerald-950/40 border border-emerald-400/25 px-2 py-1.5">
                    <div className="text-[10px] font-semibold text-emerald-300 flex items-center justify-center gap-1">
                      <Sparkles className="w-3 h-3" /> {t.statFertLabel}
                    </div>
                    <div className="font-mono text-xs font-extrabold text-emerald-100 mt-0.5">
                      +{currentFertPct}%
                    </div>
                    <div className="text-[9px] font-semibold text-emerald-300/80 mt-0.5">
                      {t.levelLabel} {fertLvl}/{MAX_FERTILIZER_LEVEL}
                    </div>
                  </div>

                  <div className="rounded-lg bg-amber-950/40 border border-amber-400/25 px-2 py-1.5">
                    <div className="text-[10px] font-semibold text-amber-300 flex items-center justify-center gap-1">
                      <Package className="w-3 h-3" /> {t.statHarvestLabel}
                    </div>
                    <div className="font-mono text-xs font-extrabold text-amber-100 mt-0.5">
                      {basketCapacity} · +{currentHarvestPct}%
                    </div>
                    <div className="text-[9px] font-semibold text-amber-300/80 mt-0.5">
                      {t.levelLabel} {basketLvl}/{MAX_BASKET_CAPACITY_LEVEL}
                    </div>
                  </div>
                </div>
              </div>

              {/* Canasta XL */}
              <div className="flex items-center justify-between gap-2.5 bg-white/5 p-3 sm:p-4 rounded-xl border border-white/10">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-xs sm:text-sm text-amber-200 leading-snug">
                      🧺 {t.basketTitle}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                      {t.levelLabel} {basketLvl}/{MAX_BASKET_CAPACITY_LEVEL}
                    </span>
                  </div>
                  <div className="text-[11px] sm:text-xs text-amber-200/70 leading-snug mt-0.5">
                    {t.basketDesc}
                  </div>
                  <div className="text-[11px] font-mono font-semibold text-emerald-300 mt-1">
                    {t.currentEffectLabel}: {basketCapacity} {t.slotsUnit}
                    {!basketMaxed && ` → ${t.nextEffectLabel}: ${basketCapacity + 6} ${t.slotsUnit}`}
                  </div>
                  <LevelPips level={basketLvl} maxLevel={MAX_BASKET_CAPACITY_LEVEL} accentClass="bg-amber-400" />
                </div>
                {basketMaxed ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-300 shrink-0">
                    <Check className="w-4 h-4" /> {t.maxedLabel}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onUpgradeBasketXL}
                    disabled={money < basketPrice}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs tabular-nums transition whitespace-nowrap shrink-0 cursor-pointer ${
                      money >= basketPrice
                        ? 'bg-amber-600 hover:bg-amber-500 text-white'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    ${basketPrice.toLocaleString()}
                  </button>
                )}
              </div>

              {/* Cosecha Maestra (+10% / +20% / +30% base sell value) */}
              <div className="flex items-center justify-between gap-2.5 bg-white/5 p-3 sm:p-4 rounded-xl border border-white/10">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-xs sm:text-sm text-amber-100 leading-snug">
                      ✂️ {t.harvestBonusTitle}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                      {t.levelLabel} {harvestLvl}/{MAX_HARVEST_BONUS_LEVEL}
                    </span>
                  </div>
                  <div className="text-[11px] sm:text-xs text-amber-200/70 leading-snug mt-0.5">
                    {t.harvestBonusDesc}
                  </div>
                  <div className="text-[11px] font-mono font-semibold text-emerald-300 mt-1">
                    {t.currentEffectLabel}: +{currentHarvestPct}%
                    {!harvestMaxed && ` → ${t.nextEffectLabel}: +${nextHarvestPct}%`}
                  </div>
                  <LevelPips level={harvestLvl} maxLevel={MAX_HARVEST_BONUS_LEVEL} accentClass="bg-amber-400" />
                </div>
                {harvestMaxed ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-300 shrink-0">
                    <Check className="w-4 h-4" /> {t.maxedLabel}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onUpgradeHarvestBonus}
                    disabled={money < harvestPrice}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs tabular-nums transition whitespace-nowrap shrink-0 cursor-pointer ${
                      money >= harvestPrice
                        ? 'bg-amber-600 hover:bg-amber-500 text-white'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    ${harvestPrice.toLocaleString()}
                  </button>
                )}
              </div>

              {/* Regadera XL */}
              <div className="flex items-center justify-between gap-2.5 bg-white/5 p-3 sm:p-4 rounded-xl border border-white/10">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-xs sm:text-sm text-sky-200 leading-snug">
                      🚿 {t.waterXLTitle}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono text-[10px] font-bold">
                      {t.levelLabel} {waterLvl}/{MAX_WATER_CAPACITY_LEVEL}
                    </span>
                  </div>
                  <div className="text-[11px] sm:text-xs text-amber-200/70 leading-snug mt-0.5">
                    {t.waterXLDesc}
                  </div>
                  <div className="text-[11px] font-mono font-semibold text-sky-300 mt-1">
                    {t.currentEffectLabel}: {maxWater}L
                    {!waterMaxed && ` → ${t.nextEffectLabel}: ${maxWater + 75}L`}
                  </div>
                  <LevelPips level={waterLvl} maxLevel={MAX_WATER_CAPACITY_LEVEL} accentClass="bg-sky-400" />
                </div>
                {waterMaxed ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-300 shrink-0">
                    <Check className="w-4 h-4" /> {t.maxedLabel}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onUpgradeWaterXL}
                    disabled={money < waterPrice}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs tabular-nums transition whitespace-nowrap shrink-0 cursor-pointer ${
                      money >= waterPrice
                        ? 'bg-sky-600 hover:bg-sky-500 text-white'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    ${waterPrice.toLocaleString()}
                  </button>
                )}
              </div>

              {/* Bio-Fertilizante Potenciado (0..3) */}
              <div className="flex items-center justify-between gap-2.5 bg-white/5 p-3 sm:p-4 rounded-xl border border-white/10">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-xs sm:text-sm text-emerald-200 leading-snug">
                      🧪 {t.doubleFertTitle}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-bold">
                      {t.levelLabel} {fertLvl}/{MAX_FERTILIZER_LEVEL}
                    </span>
                  </div>
                  <div className="text-[11px] sm:text-xs text-amber-200/70 leading-snug mt-0.5">
                    {t.doubleFertDesc}
                  </div>
                  <div className="text-[11px] font-mono font-semibold text-emerald-300 mt-1">
                    {t.currentEffectLabel}: +{currentFertPct}%
                    {!fertMaxed && ` → ${t.nextEffectLabel}: +${nextFertPct}%`}
                  </div>
                  <LevelPips level={fertLvl} maxLevel={MAX_FERTILIZER_LEVEL} accentClass="bg-emerald-400" />
                </div>
                {fertMaxed ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-300 shrink-0">
                    <Check className="w-4 h-4" /> {t.maxedLabel}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onUpgradeDoubleFertilizer}
                    disabled={money < fertPrice}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs tabular-nums transition whitespace-nowrap shrink-0 cursor-pointer ${
                      money >= fertPrice
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    ${fertPrice.toLocaleString()}
                  </button>
                )}
              </div>

              {/* Riego más rápido */}
              <div className="flex items-center justify-between gap-2.5 bg-white/5 p-3 sm:p-4 rounded-xl border border-white/10">
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm text-amber-100 leading-snug">
                    ⚡ {t.fastWaterTitle}
                  </div>
                  <div className="text-[11px] sm:text-xs text-amber-200/65 leading-snug mt-0.5">
                    {t.fastWaterDesc}
                  </div>
                </div>
                {upgrades.fastWatering ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-300 shrink-0">
                    <Check className="w-4 h-4" /> {t.activeMasc}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onUpgradeFastWater}
                    disabled={money < 950}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs tabular-nums transition whitespace-nowrap shrink-0 cursor-pointer ${
                      money >= 950
                        ? 'bg-amber-600 hover:bg-amber-500 text-white'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    $950
                  </button>
                )}
              </div>

              {/* Riego Automático */}
              <div className="flex items-center justify-between gap-2.5 bg-white/5 p-3 sm:p-4 rounded-xl border border-white/10">
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm text-cyan-200 leading-snug">
                    💦 {t.autoIrrTitle}
                  </div>
                  <div className="text-[11px] sm:text-xs text-amber-200/65 leading-snug mt-0.5">
                    {t.autoIrrDesc}
                  </div>
                </div>
                {upgrades.autoIrrigation ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-300 shrink-0">
                    <Check className="w-4 h-4" /> {t.activeMasc}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onUpgradeAutoIrrigation}
                    disabled={money < 1600}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs tabular-nums transition whitespace-nowrap shrink-0 cursor-pointer ${
                      money >= 1600
                        ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    $1,600
                  </button>
                )}
              </div>

              {/* Extra Hydroponic Pipes */}
              <div className="flex items-center justify-between gap-2.5 bg-white/5 p-3 sm:p-4 rounded-xl border border-white/10">
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm text-cyan-200 leading-snug">
                    {t.hydroTitle}
                  </div>
                  <div className="text-[11px] sm:text-xs text-amber-200/65 leading-snug mt-0.5">
                    {t.hydroDesc}
                  </div>
                </div>
                {upgrades.extraHydroUnlocked ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-300 shrink-0">
                    <Check className="w-4 h-4" /> {t.installedMasc}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onUnlockExtraHydro}
                    disabled={money < 1400}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs tabular-nums transition whitespace-nowrap shrink-0 cursor-pointer ${
                      money >= 1400
                        ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    $1,400
                  </button>
                )}
              </div>

              {/* Extra Wooden Beds */}
              <div className="flex items-center justify-between gap-2.5 bg-white/5 p-3 sm:p-4 rounded-xl border border-white/10">
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm text-amber-200 leading-snug">
                    {t.bedsTitle}
                  </div>
                  <div className="text-[11px] sm:text-xs text-amber-200/65 leading-snug mt-0.5">
                    {t.bedsDesc}
                  </div>
                </div>
                {upgrades.extraBedsUnlocked ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-300 shrink-0">
                    <Check className="w-4 h-4" /> {t.installedFem}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onUnlockExtraBeds}
                    disabled={money < 1800}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs tabular-nums transition whitespace-nowrap shrink-0 cursor-pointer ${
                      money >= 1800
                        ? 'bg-amber-600 hover:bg-amber-500 text-white'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    $1,800
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="p-3 sm:p-4 [@media(max-height:500px)]:py-2 border-t border-amber-500/20 bg-[#140f0b] shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="w-full py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-white/10 hover:bg-white/15 text-amber-100 font-bold text-xs sm:text-sm rounded-xl transition cursor-pointer"
          >
            {t.backBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
