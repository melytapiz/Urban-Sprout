/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Gamepad2,
  Monitor,
  Volume2,
  Save,
  X,
  Maximize2,
  Minimize2,
  RotateCcw,
  BookOpen,
  Check,
  Languages,
  BarChart3,
} from 'lucide-react';
import {
  getUpgradeProgressSummary,
  type ControlMode,
  type DayStats,
  type GameSettings,
  type GameUpgrades,
  type Language,
  type QualityLevel,
} from '../types/game';
import { SETTINGS_COPY } from '../utils/i18n';
import { soundFX } from '../utils/sound';

interface SettingsModalProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  settings: GameSettings;
  dayStats: DayStats;
  upgrades: GameUpgrades;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
  onSaveProgress: () => void;
  onRestartTutorial: () => void;
  onResetGame: () => void;
}

type SettingsTab = 'controls' | 'graphics' | 'audio' | 'game';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  language,
  onChangeLanguage,
  settings,
  dayStats,
  upgrades,
  onUpdateSettings,
  onClose,
  onSaveProgress,
  onRestartTutorial,
  onResetGame,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('controls');
  const [confirmReset, setConfirmReset] = useState(false);
  const [saveNotice, setSaveNotice] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const [fullscreenError, setFullscreenError] = useState(false);
  const saveNoticeTimerRef = useRef<number | null>(null);
  const t = SETTINGS_COPY[language];
  const daysCompleted = Math.max(0, dayStats.dayNumber - 1);
  const totalHarvested = dayStats.totalHarvested ?? dayStats.harvestedToday;
  const totalOrders = dayStats.totalOrdersCompleted ?? dayStats.ordersCompletedToday;
  const totalEarned = dayStats.totalEarned ?? dayStats.earnedToday;
  const upgradeProgress = getUpgradeProgressSummary(upgrades);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      if (saveNoticeTimerRef.current !== null) {
        window.clearTimeout(saveNoticeTimerRef.current);
        saveNoticeTimerRef.current = null;
      }
    };
  }, []);

  const toggleFullscreen = async () => {
    soundFX.playClick();
    setFullscreenError(false);
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setFullscreenError(true);
    }
  };

  const handleSave = () => {
    soundFX.playCoin();
    onSaveProgress();
    setSaveNotice(true);
    if (saveNoticeTimerRef.current !== null) {
      window.clearTimeout(saveNoticeTimerRef.current);
    }
    saveNoticeTimerRef.current = window.setTimeout(() => {
      saveNoticeTimerRef.current = null;
      setSaveNotice(false);
    }, 2000);
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'controls', label: t.tabControls, icon: <Gamepad2 className="w-4 h-4" /> },
    { id: 'graphics', label: t.tabGraphics, icon: <Monitor className="w-4 h-4" /> },
    { id: 'audio', label: t.tabAudio, icon: <Volume2 className="w-4 h-4" /> },
    { id: 'game', label: t.tabGame, icon: <Save className="w-4 h-4" /> },
  ];

  return (
    <div
      data-ui-control="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 sm:p-5"
    >
      <div className="w-full max-w-xl max-h-[85dvh] flex flex-col rounded-2xl bg-[#19130e] border border-amber-500/35 shadow-2xl text-amber-50 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-5 sm:py-4 [@media(max-height:500px)]:py-2 border-b border-amber-500/20 bg-[#221911] shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-amber-200 tracking-tight leading-tight">
              {t.title}
            </h2>
            <p className="text-[11px] sm:text-xs text-amber-200/65 leading-snug mt-0.5">
              {t.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-amber-200 transition cursor-pointer shrink-0"
            aria-label={t.closeAria}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-3 py-2 sm:px-4 sm:py-2.5 [@media(max-height:500px)]:py-1.5 bg-[#140f0b] border-b border-amber-500/15 overflow-x-auto shrink-0">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setActiveTab(tab.id);
                  setConfirmReset(false);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'bg-white/5 text-amber-100/75 hover:bg-white/10 hover:text-amber-50'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 [@media(max-height:500px)]:p-3 space-y-4">
          {activeTab === 'controls' && (
            <>
              {/* Camera Sensitivity */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs sm:text-sm">
                  <span className="font-semibold text-amber-100">{t.sensitivity}</span>
                  <span className="font-mono tabular-nums text-amber-400 font-bold">
                    {settings.cameraSensitivity.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={3.0}
                  step={0.1}
                  value={settings.cameraSensitivity}
                  onChange={(e) => onUpdateSettings({ cameraSensitivity: parseFloat(e.target.value) })}
                  className="w-full us-slider"
                />
                <div className="flex justify-between text-[11px] text-amber-200/55">
                  <span>{t.sensSoft}</span>
                  <span>{t.sensNormal}</span>
                  <span>{t.sensFast}</span>
                </div>
              </div>

              {/* Invert Y */}
              <div className="flex items-center justify-between gap-3 py-2 border-t border-white/10">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-amber-100">{t.invertY}</div>
                  <div className="text-[11px] sm:text-xs text-amber-200/60 leading-snug">
                    {t.invertYDesc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    onUpdateSettings({ invertY: !settings.invertY });
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    settings.invertY
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/10 text-amber-100/75 hover:bg-white/15'
                  }`}
                >
                  {settings.invertY ? t.enabled : t.disabled}
                </button>
              </div>

              {/* Optional Pointer Lock Mode */}
              <div className="flex items-center justify-between gap-3 py-2 border-t border-white/10">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-amber-100">{t.pointerLock}</div>
                  <div className="text-[11px] sm:text-xs text-amber-200/60 leading-snug">
                    {t.pointerLockDesc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    onUpdateSettings({ pointerLockMode: !settings.pointerLockMode });
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    settings.pointerLockMode
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/10 text-amber-100/75 hover:bg-white/15'
                  }`}
                >
                  {settings.pointerLockMode ? t.enabled : t.disabled}
                </button>
              </div>

              {/* Control Mode */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="text-xs sm:text-sm font-semibold text-amber-100">{t.controlMode}</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'auto', label: t.modeAuto },
                      { id: 'touch', label: t.modeTouch },
                      { id: 'desktop', label: t.modeDesktop },
                    ] as { id: ControlMode; label: string }[]
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        onUpdateSettings({ controlMode: mode.id });
                      }}
                      className={`py-2 px-1.5 sm:px-2 rounded-xl text-[11px] sm:text-xs font-semibold leading-tight text-center transition cursor-pointer ${
                        settings.controlMode === mode.id
                          ? 'bg-amber-600 text-white ring-1 ring-amber-300'
                          : 'bg-white/5 text-amber-100/75 hover:bg-white/10'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Touch Control Scale */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex justify-between items-center text-xs sm:text-sm">
                  <span className="font-semibold text-amber-100">{t.touchScale}</span>
                  <span className="font-mono tabular-nums text-amber-400 font-bold">
                    {Math.round(settings.touchControlScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.3}
                  step={0.05}
                  value={settings.touchControlScale}
                  onChange={(e) => onUpdateSettings({ touchControlScale: parseFloat(e.target.value) })}
                  className="w-full us-slider"
                />
                <div className="flex justify-between text-[11px] text-amber-200/55">
                  <span>70%</span>
                  <span>100%</span>
                  <span>130%</span>
                </div>
              </div>
            </>
          )}

          {activeTab === 'graphics' && (
            <>
              {/* Graphics Quality */}
              <div className="space-y-2">
                <div className="text-xs sm:text-sm font-semibold text-amber-100">{t.quality}</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'low', label: t.qLow, sub: t.qLowSub },
                      { id: 'medium', label: t.qMed, sub: t.qMedSub },
                      { id: 'high', label: t.qHigh, sub: t.qHighSub },
                    ] as { id: QualityLevel; label: string; sub: string }[]
                  ).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        onUpdateSettings({ graphicsQuality: q.id });
                      }}
                      className={`py-2 px-2 rounded-xl text-center transition cursor-pointer ${
                        settings.graphicsQuality === q.id
                          ? 'bg-amber-600 text-white ring-1 ring-amber-300'
                          : 'bg-white/5 text-amber-100/75 hover:bg-white/10'
                      }`}
                    >
                      <div className="text-xs font-bold">{q.label}</div>
                      <div className="text-[10px] opacity-80 leading-tight mt-0.5">{q.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* FOV */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex justify-between items-center text-xs sm:text-sm">
                  <span className="font-semibold text-amber-100">{t.fov}</span>
                  <span className="font-mono tabular-nums text-amber-400 font-bold">{settings.fov}°</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={95}
                  step={1}
                  value={settings.fov}
                  onChange={(e) => onUpdateSettings({ fov: parseInt(e.target.value, 10) })}
                  className="w-full us-slider"
                />
                <div className="flex justify-between text-[11px] text-amber-200/55">
                  <span>{t.fovFocused}</span>
                  <span>75°</span>
                  <span>{t.fovWide}</span>
                </div>
              </div>

              {/* Brightness */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex justify-between items-center text-xs sm:text-sm">
                  <span className="font-semibold text-amber-100">{t.brightness}</span>
                  <span className="font-mono tabular-nums text-amber-400 font-bold">
                    {Math.round(settings.brightness * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={2.0}
                  step={0.05}
                  value={settings.brightness}
                  onChange={(e) => onUpdateSettings({ brightness: parseFloat(e.target.value) })}
                  className="w-full us-slider"
                />
              </div>

              {/* Fullscreen */}
              <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-white/10">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-amber-100">{t.fullscreen}</div>
                  <div className="text-[11px] sm:text-xs text-amber-200/60 leading-snug">
                    {fullscreenError ? t.fullscreenErr : t.fullscreenDesc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  <span>{isFullscreen ? t.fsExit : t.fsEnter}</span>
                </button>
              </div>
            </>
          )}

          {activeTab === 'audio' && (
            <>
              <div className="flex items-center justify-between gap-3 py-1">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-amber-100">{t.masterSound}</div>
                  <div className="text-[11px] sm:text-xs text-amber-200/60 leading-snug">
                    {t.masterSoundDesc}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = !settings.muted;
                    soundFX.enabled = !nextMuted;
                    onUpdateSettings({ muted: nextMuted });
                    if (!nextMuted) soundFX.playClick();
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    !settings.muted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-red-600/80 text-white'
                  }`}
                >
                  {settings.muted ? t.mutedLabel : t.activeSoundLabel}
                </button>
              </div>

              <div className="space-y-2 pt-3 border-t border-white/10">
                <div className="flex justify-between items-center text-xs sm:text-sm">
                  <span className="font-semibold text-amber-100">{t.sfxVolume}</span>
                  <span className="font-mono tabular-nums text-amber-400 font-bold">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => {
                    const vol = parseFloat(e.target.value);
                    soundFX.volume = vol;
                    onUpdateSettings({ sfxVolume: vol });
                  }}
                  onMouseUp={() => soundFX.playClick()}
                  onTouchEnd={() => soundFX.playClick()}
                  className="w-full us-slider"
                />
              </div>
            </>
          )}

          {activeTab === 'game' && (
            <div className="space-y-2.5">
              {/* Cumulative Greenhouse Statistics */}
              <div className="rounded-xl bg-white/[0.04] border border-amber-500/20 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.statsHeader}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div className="rounded-lg bg-black/25 px-2.5 py-1.5 border border-white/8">
                    <div className="text-[10px] text-amber-200/65 leading-tight">{t.statsDays}</div>
                    <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-amber-100 mt-0.5">
                      {daysCompleted}
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/25 px-2.5 py-1.5 border border-white/8">
                    <div className="text-[10px] text-amber-200/65 leading-tight">{t.statsHarvested}</div>
                    <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-amber-100 mt-0.5">
                      {totalHarvested}
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/25 px-2.5 py-1.5 border border-white/8">
                    <div className="text-[10px] text-amber-200/65 leading-tight">{t.statsOrders}</div>
                    <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-amber-100 mt-0.5">
                      {totalOrders}
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/25 px-2.5 py-1.5 border border-white/8">
                    <div className="text-[10px] text-emerald-300/75 leading-tight">{t.statsEarned}</div>
                    <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-emerald-300 mt-0.5">
                      +${totalEarned.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/25 px-2.5 py-1.5 border border-white/8 col-span-2 sm:col-span-2">
                    <div className="text-[10px] text-amber-200/65 leading-tight">{t.statsUpgrades}</div>
                    <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-cyan-300 mt-0.5">
                      {upgradeProgress.unlocked}/{upgradeProgress.total}
                    </div>
                  </div>
                </div>
              </div>

              {/* Language Switcher inside Game tab */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white/5 border border-white/10">
                <span className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-amber-100">
                  <Languages className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{t.languageLabel}</span>
                </span>
                <div className="flex items-center gap-1 bg-black/35 p-1 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onChangeLanguage('es');
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition ${
                      language === 'es' ? 'bg-amber-600 text-white' : 'text-amber-100/70 hover:text-white'
                    }`}
                  >
                    ES
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onChangeLanguage('en');
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition ${
                      language === 'en' ? 'bg-amber-600 text-white' : 'text-amber-100/70 hover:text-white'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSave}
                className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-emerald-700/85 hover:bg-emerald-600 text-white font-semibold text-xs sm:text-sm transition cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  {saveNotice ? <Check className="w-4 h-4 shrink-0" /> : <Save className="w-4 h-4 shrink-0" />}
                  <span className="text-left">{saveNotice ? t.savedOk : t.saveProgress}</span>
                </span>
                <span className="text-[11px] opacity-85 shrink-0">{t.saveScopeLocalCloud}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onRestartTutorial();
                }}
                className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white/8 hover:bg-white/12 text-amber-100 font-semibold text-xs sm:text-sm transition cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-left">{t.restartTutorial}</span>
                </span>
                <span className="text-[11px] text-amber-200/65 shrink-0">{t.step1}</span>
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setConfirmReset(true);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-red-950/60 hover:bg-red-900/70 border border-red-500/30 text-red-200 font-semibold text-xs sm:text-sm transition cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span className="text-left">{t.resetGame}</span>
                  </span>
                  <span className="text-[11px] opacity-75 shrink-0">{t.eraseProgress}</span>
                </button>
              ) : (
                <div className="p-3.5 rounded-xl bg-red-950/80 border border-red-400/50 space-y-2.5">
                  <p className="text-xs text-red-100 font-medium leading-snug">{t.confirmResetText}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playSoil();
                        setConfirmReset(false);
                        onResetGame();
                      }}
                      className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
                    >
                      {t.confirmResetYes}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setConfirmReset(false);
                      }}
                      className="flex-1 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-amber-100 text-xs font-semibold cursor-pointer"
                    >
                      {t.cancel}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer Big Resume Button */}
        <div className="p-3 sm:p-4 [@media(max-height:500px)]:py-2 border-t border-amber-500/20 bg-[#140f0b] shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="w-full py-2.5 sm:py-3.5 [@media(max-height:500px)]:py-2 rounded-xl bg-gradient-to-r from-amber-600 to-emerald-600 hover:from-amber-500 hover:to-emerald-500 text-white font-bold text-sm sm:text-base shadow-lg transition cursor-pointer"
          >
            {t.resumeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
