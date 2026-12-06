/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  BookOpen,
  Cloud,
  Gamepad2,
  Monitor,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sprout,
  X,
} from 'lucide-react';
import type { Language } from '../types/game';
import { TUTORIAL_COPY } from '../utils/i18n';
import { soundFX } from '../utils/sound';

interface TutorialModalProps {
  language: Language;
  onClose: () => void;
}

const SECTION_ICONS = {
  cycle: Sprout,
  orders: Sparkles,
  upgrades: ShoppingBag,
  cloud: Cloud,
} as const;

export const TutorialModal: React.FC<TutorialModalProps> = ({ language, onClose }) => {
  const t = TUTORIAL_COPY[language];

  return (
    <div
      data-ui-control="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 sm:p-5"
    >
      <div className="w-full max-w-2xl max-h-[85dvh] flex flex-col rounded-2xl bg-[#19130e] border border-amber-500/35 shadow-2xl text-amber-50 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-5 sm:py-4 [@media(max-height:500px)]:py-2 border-b border-amber-500/20 bg-[#221911] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
              <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-amber-100 leading-tight truncate">
                {t.title}
              </h2>
              <p className="text-[11px] text-amber-200/70 leading-snug hidden sm:block">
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
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-5 [@media(max-height:500px)]:p-3 space-y-3">
          {/* Controls Split Card (PC & Mobile) */}
          <div className="rounded-xl bg-white/5 border border-amber-500/25 p-3 sm:p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-200">
              <Gamepad2 className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{t.controlsTitle}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-black/30 border border-white/10 p-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 mb-1.5">
                  <Monitor className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.pcLabel}</span>
                </div>
                <ul className="space-y-1 text-[11px] text-amber-100/80 leading-snug">
                  {t.pcControls.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg bg-black/30 border border-white/10 p-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300 mb-1.5">
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.mobileLabel}</span>
                </div>
                <ul className="space-y-1 text-[11px] text-amber-100/80 leading-snug">
                  {t.mobileControls.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Core Gameplay, VIP Orders, Upgrades & Cloud Sections */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {t.sections.map((s) => {
              const Icon = SECTION_ICONS[s.id];
              return (
                <div
                  key={s.id}
                  className="flex items-start gap-2.5 bg-white/5 p-3 rounded-xl border border-white/10"
                >
                  <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0 mt-0.5">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs sm:text-sm text-amber-100 leading-snug">
                      <span className="font-mono text-[10px] text-amber-400 mr-1.5">{s.num}</span>
                      {s.title}
                    </div>
                    <p className="text-[11px] sm:text-xs text-amber-200/75 leading-relaxed mt-1">
                      {s.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="p-3 sm:p-4 [@media(max-height:500px)]:py-2 border-t border-amber-500/20 bg-[#140f0b] shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="w-full py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 bg-gradient-to-r from-amber-600 to-emerald-600 hover:from-amber-500 hover:to-emerald-500 text-white font-bold text-xs sm:text-sm rounded-xl transition cursor-pointer"
          >
            {t.understood}
          </button>
        </div>
      </div>
    </div>
  );
};
