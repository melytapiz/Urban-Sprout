/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BarChart3, Moon, Sunrise } from 'lucide-react';
import {
  getUpgradeProgressSummary,
  type DayStats,
  type GameUpgrades,
  type Language,
} from '../types/game';
import { DAY_SUMMARY_COPY } from '../utils/i18n';
import { soundFX } from '../utils/sound';

interface DaySummaryModalProps {
  language: Language;
  dayStats: DayStats;
  upgrades: GameUpgrades;
  totalMoney: number;
  goalCount: number;
  goalTarget: number;
  onStartNextDay: () => void;
  onContinueNight: () => void;
}

export const DaySummaryModal: React.FC<DaySummaryModalProps> = ({
  language,
  dayStats,
  upgrades,
  totalMoney,
  goalCount,
  goalTarget,
  onStartNextDay,
  onContinueNight,
}) => {
  const t = DAY_SUMMARY_COPY[language];
  const daysCompleted = Math.max(0, dayStats.dayNumber - 1);
  const totalHarvested = dayStats.totalHarvested ?? dayStats.harvestedToday;
  const totalOrders = dayStats.totalOrdersCompleted ?? dayStats.ordersCompletedToday;
  const totalEarned = dayStats.totalEarned ?? dayStats.earnedToday;
  const upgradeProgress = getUpgradeProgressSummary(upgrades);

  return (
    <div
      data-ui-control="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 sm:p-5"
    >
      <div className="w-full max-w-md max-h-[85dvh] flex flex-col rounded-2xl bg-[#19130e] border border-amber-500/40 shadow-2xl text-amber-50 overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 [@media(max-height:500px)]:py-2 bg-[#221911] border-b border-amber-500/20 flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 [@media(max-height:500px)]:w-8 [@media(max-height:500px)]:h-8 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
            <Moon className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-amber-100 leading-tight">
              {t.titlePrefix} {dayStats.dayNumber}
            </h2>
            <p className="text-[11px] sm:text-xs text-amber-200/70 leading-snug mt-0.5">
              {t.subtitle}
            </p>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 [@media(max-height:500px)]:p-3 space-y-2.5 sm:space-y-3">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-[11px] text-amber-200/70 leading-snug">{t.harvestedToday}</div>
              <div className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-amber-100 mt-0.5">
                {dayStats.harvestedToday}
              </div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-[11px] text-emerald-300/80 leading-snug">{t.earnedToday}</div>
              <div className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-emerald-300 mt-0.5">
                +${dayStats.earnedToday.toLocaleString()}
              </div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-[11px] text-amber-200/70 leading-snug">{t.ordersCompleted}</div>
              <div className="font-mono tabular-nums text-base sm:text-lg font-bold text-amber-200 mt-0.5">
                {dayStats.ordersCompletedToday}
              </div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-[11px] text-amber-200/70 leading-snug">{t.harvestGoal}</div>
              <div className="font-mono tabular-nums text-base sm:text-lg font-bold text-amber-200 mt-0.5">
                {goalCount}/{goalTarget}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30">
            <span className="text-xs font-semibold text-emerald-200">{t.totalCapital}</span>
            <span className="font-mono tabular-nums text-sm sm:text-base font-extrabold text-emerald-300 shrink-0">
              ${totalMoney.toLocaleString()}
            </span>
          </div>

          <div className="rounded-xl bg-white/[0.04] border border-amber-500/20 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>{t.lifetimeTitle}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div className="rounded-lg bg-black/25 px-2.5 py-1.5 border border-white/8">
                <div className="text-[10px] text-amber-200/65 leading-tight">{t.daysCompleted}</div>
                <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-amber-100 mt-0.5">
                  {daysCompleted}
                </div>
              </div>
              <div className="rounded-lg bg-black/25 px-2.5 py-1.5 border border-white/8">
                <div className="text-[10px] text-amber-200/65 leading-tight">{t.lifetimeHarvested}</div>
                <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-amber-100 mt-0.5">
                  {totalHarvested}
                </div>
              </div>
              <div className="rounded-lg bg-black/25 px-2.5 py-1.5 border border-white/8">
                <div className="text-[10px] text-amber-200/65 leading-tight">{t.lifetimeOrders}</div>
                <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-amber-100 mt-0.5">
                  {totalOrders}
                </div>
              </div>
              <div className="rounded-lg bg-black/25 px-2.5 py-1.5 border border-white/8">
                <div className="text-[10px] text-emerald-300/75 leading-tight">{t.lifetimeEarned}</div>
                <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-emerald-300 mt-0.5">
                  +${totalEarned.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-black/25 px-2.5 py-1.5 border border-white/8 col-span-2 sm:col-span-2">
                <div className="text-[10px] text-amber-200/65 leading-tight">{t.upgradeLevel}</div>
                <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-cyan-300 mt-0.5">
                  {upgradeProgress.unlocked}/{upgradeProgress.total}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 border-t border-amber-500/20 bg-[#140f0b] grid grid-cols-1 [@media(max-height:500px)]:grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playDayStart();
              onStartNextDay();
            }}
            className="w-full py-2.5 sm:py-3.5 [@media(max-height:500px)]:py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-600 hover:from-amber-400 hover:to-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
          >
            <Sunrise className="w-4 h-4 shrink-0" />
            <span>
              {t.startDayPrefix} {dayStats.dayNumber + 1}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onContinueNight();
            }}
            className="w-full py-2 sm:py-2.5 [@media(max-height:500px)]:py-2 px-3 rounded-xl bg-white/8 hover:bg-white/12 text-amber-100/85 font-semibold text-xs transition cursor-pointer"
          >
            {t.continueNight}
          </button>
        </div>
      </div>
    </div>
  );
};
