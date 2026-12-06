/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ClipboardList, Crown, Minimize2 } from 'lucide-react';
import { CROPS, type Language, type LocalOrder } from '../types/game';
import { CROP_I18N, HUD_COPY, ORDERS_COPY } from '../utils/i18n';
import { soundFX } from '../utils/sound';

interface OrdersModalProps {
  language: Language;
  orders: LocalOrder[];
  onClose: () => void;
}

export const OrdersModal: React.FC<OrdersModalProps> = ({
  language,
  orders,
  onClose,
}) => {
  const t = ORDERS_COPY[language];
  const hud = HUD_COPY[language];
  const cropCopy = CROP_I18N[language];

  return (
    <div
      data-ui-control="true"
      onClick={() => {
        soundFX.playClick();
        onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[85dvh] flex flex-col rounded-2xl bg-[#19130e] border border-emerald-500/40 shadow-2xl text-amber-50 overflow-hidden"
      >
        {/* Sticky Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-5 sm:py-4 [@media(max-height:500px)]:py-2 bg-[#221911] border-b border-emerald-500/20 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 [@media(max-height:500px)]:w-8 [@media(max-height:500px)]:h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-300 shrink-0">
              <ClipboardList className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-amber-100 leading-tight">
                {t.title} ({orders.length})
              </h2>
              <p className="text-[11px] sm:text-xs text-emerald-300/80 leading-snug mt-0.5">
                {t.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-amber-200 transition cursor-pointer shrink-0"
            aria-label={t.closeAria}
            title={t.closeAria}
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-5 [@media(max-height:500px)]:p-3 space-y-2.5">
          <p className="text-[11px] sm:text-xs text-amber-200/75 leading-snug">
            {t.hint}
          </p>

          <div className="space-y-2">
            {orders.map((ord) => {
              const crop = CROPS[ord.cropType];
              const cropName = cropCopy[ord.cropType].name;
              const isVip = ord.tier === 'vip';
              const pct = Math.min(100, Math.round((ord.delivered / Math.max(1, ord.required)) * 100));

              return (
                <div
                  key={ord.id}
                  className={`rounded-xl p-3 space-y-2 border ${
                    isVip
                      ? 'bg-amber-950/35 border-amber-400/45'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span className="text-2xl leading-none shrink-0 mt-0.5">{crop.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-xs sm:text-sm text-amber-100 leading-snug break-words">
                            {ord.client}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide ${
                              isVip
                                ? 'bg-amber-500/25 text-amber-300 border border-amber-400/45'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                            }`}
                          >
                            {isVip && <Crown className="w-2.5 h-2.5" />}
                            <span>{isVip ? t.vipBadge : t.localBadge}</span>
                          </span>
                          {ord.scaledDay && ord.scaledDay > 1 && (
                            <span className="text-[10px] font-semibold text-amber-300/80">
                              · {t.dayScalePrefix} {ord.scaledDay}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] sm:text-xs text-amber-200/85 leading-snug break-words mt-0.5">
                          {cropName} · <span className="text-emerald-300 font-semibold">+${ord.bonusMoney}</span> · +{ord.bonusGoal} {hud.goalShort}
                        </div>
                      </div>
                    </div>

                    <span className="font-mono tabular-nums text-xs sm:text-sm font-extrabold text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 px-2 py-1 rounded-lg shrink-0">
                      {ord.delivered}/{ord.required}
                    </span>
                  </div>

                  <div className="w-full h-1.5 bg-black/45 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isVip
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                          : 'bg-gradient-to-r from-emerald-500 to-amber-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="p-3 sm:p-4 [@media(max-height:500px)]:py-2 border-t border-emerald-500/20 bg-[#140f0b] shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="w-full py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-white/10 hover:bg-white/15 text-amber-100 font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Minimize2 className="w-4 h-4 shrink-0" />
            <span>{t.closeBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
