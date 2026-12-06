/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Cloud, CloudOff, Eye, EyeOff, RefreshCw, LogOut, Check, X, Sparkles } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CloudSyncStatus, Language } from '../types/game';
import { LOGIN_COPY } from '../utils/i18n';
import { soundFX } from '../utils/sound';
import portadaBundledUrl from '../assets/portada-login.jpg';

interface LoginCoverProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  hasSavedGame: boolean;
  firebaseUser: User | null;
  cloudStatus: CloudSyncStatus;
  lastCloudSyncError: string | null;
  onSignInEmail: (email: string, password: string) => Promise<void>;
  onRegisterEmail: (email: string, password: string, termsAccepted: boolean) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onContinueAsGuest: () => void;
  onEnterAsSignedInUser: () => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
}

type AuthTabMode = 'signin' | 'register';

export const LoginCover: React.FC<LoginCoverProps> = ({
  language,
  onChangeLanguage,
  hasSavedGame,
  firebaseUser,
  cloudStatus,
  lastCloudSyncError,
  onSignInEmail,
  onRegisterEmail,
  onResetPassword,
  onSignInGoogle,
  onSyncNow,
  onSignOut,
  onContinueAsGuest,
  onEnterAsSignedInUser,
  onOpenSettings,
  onOpenTutorial,
}) => {
  const t = LOGIN_COPY[language];
  const [authMode, setAuthMode] = useState<AuthTabMode>('signin');

  // Sign-in fields (left column)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register fields (right column)
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState<string>(portadaBundledUrl);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const validateEmail = (raw: string): boolean => /\S+@\S+\.\S+/.test(raw.trim());

  const handleImageError = () => {
    if (imgSrc === portadaBundledUrl) {
      setImgSrc('./portada-login.jpg');
    } else if (imgSrc === './portada-login.jpg') {
      setImgSrc('./assets/aistudio/Portada-login_1e654763.jpg');
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMode('signin');
    setFeedback(null);

    if (!loginEmail.trim()) {
      setFeedback({ kind: 'error', text: t.errMissingEmail });
      return;
    }
    if (!validateEmail(loginEmail)) {
      setFeedback({ kind: 'error', text: t.errInvalidEmail });
      return;
    }
    if (!loginPassword) {
      setFeedback({ kind: 'error', text: t.errMissingPassword });
      return;
    }
    if (loginPassword.length < 6) {
      setFeedback({ kind: 'error', text: t.errPasswordLength });
      return;
    }

    soundFX.playClick();
    setBusy(true);
    try {
      await onSignInEmail(loginEmail, loginPassword);
    } catch (err) {
      if (!isMountedRef.current) return;
      const text = err instanceof Error ? err.message : String(err);
      setFeedback({ kind: 'error', text });
    } finally {
      if (isMountedRef.current) {
        setBusy(false);
      }
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMode('register');
    setFeedback(null);

    if (!regEmail.trim()) {
      setFeedback({ kind: 'error', text: t.errMissingEmail });
      return;
    }
    if (!validateEmail(regEmail)) {
      setFeedback({ kind: 'error', text: t.errInvalidEmail });
      return;
    }
    if (!regPassword) {
      setFeedback({ kind: 'error', text: t.errMissingPassword });
      return;
    }
    if (regPassword.length < 6) {
      setFeedback({ kind: 'error', text: t.errPasswordLength });
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setFeedback({ kind: 'error', text: t.errPasswordMismatch });
      return;
    }
    if (!termsAccepted) {
      setFeedback({ kind: 'error', text: t.errAcceptTerms });
      return;
    }

    soundFX.playClick();
    setBusy(true);
    try {
      await onRegisterEmail(regEmail, regPassword, termsAccepted);
    } catch (err) {
      if (!isMountedRef.current) return;
      const text = err instanceof Error ? err.message : String(err);
      setFeedback({ kind: 'error', text });
    } finally {
      if (isMountedRef.current) {
        setBusy(false);
      }
    }
  };

  const handleForgotPassword = async () => {
    setFeedback(null);
    const targetEmail = (loginEmail || regEmail).trim();
    if (!targetEmail) {
      setFeedback({ kind: 'error', text: t.errMissingEmail });
      return;
    }
    if (!validateEmail(targetEmail)) {
      setFeedback({ kind: 'error', text: t.errInvalidEmail });
      return;
    }
    soundFX.playClick();
    setBusy(true);
    try {
      await onResetPassword(targetEmail);
      if (isMountedRef.current) {
        setFeedback({ kind: 'success', text: t.resetSent });
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      const text = err instanceof Error ? err.message : String(err);
      setFeedback({ kind: 'error', text });
    } finally {
      if (isMountedRef.current) {
        setBusy(false);
      }
    }
  };

  const isEs = language === 'es';

  return (
    <div
      data-ui-control="true"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0805] select-none overflow-hidden"
    >
      {/* Fixed 16:9 Stage Container matching exact artwork proportions */}
      <div
        className="relative overflow-hidden shadow-2xl"
        style={{
          width: 'min(100vw, calc(100dvh * 16 / 9))',
          height: 'min(100dvh, calc(100vw * 9 / 16))',
          containerType: 'size',
        }}
      >
        {/* Exact User Cover Artwork */}
        <img
          src={imgSrc}
          alt="Urban Sprout: Greenhouse Simulator"
          referrerPolicy="no-referrer"
          onError={handleImageError}
          className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
        />

        {/* Top-Right Language Circle (ES | EN) */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onChangeLanguage(isEs ? 'en' : 'es');
          }}
          title="ES | EN"
          aria-label="Cambiar idioma ES | EN"
          style={{
            left: '85.9%',
            top: '2.0%',
            width: '5.9%',
            height: '10.2%',
            fontSize: 'clamp(8px, 1.0cqw, 14px)',
          }}
          className="absolute rounded-full bg-transparent hover:bg-amber-200/15 active:scale-95 transition cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          {!isEs && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#24160d]/85 text-amber-200 font-extrabold">
              EN
            </span>
          )}
        </button>

        {/* Top-Right Cloud Sync Circle Button */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setCloudModalOpen((o) => !o);
          }}
          title={t.cloudTitle}
          aria-label={t.cloudTitle}
          style={{
            left: '92.5%',
            top: '2.0%',
            width: '6.1%',
            height: '13.2%',
          }}
          className="absolute rounded-xl bg-transparent hover:bg-amber-200/15 active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <span
            className={`absolute top-[4%] right-[4%] w-[18%] h-[14%] rounded-full border border-[#24160d] ${
              firebaseUser
                ? cloudStatus === 'syncing'
                  ? 'bg-amber-400'
                  : cloudStatus === 'error'
                  ? 'bg-red-500'
                  : 'bg-emerald-400'
                : 'bg-amber-200/80'
            }`}
          />
        </button>

        {/* Top Tabs inside Glass Panel: INICIAR SESIÓN | CREAR CUENTA */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setAuthMode('signin');
            setFeedback(null);
          }}
          style={{
            left: '7.9%',
            top: '30.8%',
            width: '19.3%',
            height: '5.9%',
            fontSize: 'clamp(8px, 1.1cqw, 15px)',
          }}
          className={`absolute rounded-lg transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
            authMode === 'signin'
              ? 'bg-amber-100/12 ring-1 ring-amber-200/60'
              : 'bg-transparent hover:bg-white/10'
          }`}
          aria-label={t.tabSignIn}
        >
          {!isEs && (
            <span className="inline-block px-2 py-0.5 rounded bg-[#ead7b7]/95 text-[#3a2212] font-extrabold tracking-wide">
              {t.tabSignIn}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setAuthMode('register');
            setFeedback(null);
          }}
          style={{
            left: '27.6%',
            top: '30.8%',
            width: '19.7%',
            height: '5.9%',
            fontSize: 'clamp(8px, 1.1cqw, 15px)',
          }}
          className={`absolute rounded-lg transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
            authMode === 'register'
              ? 'bg-amber-100/20 ring-1 ring-amber-200/70'
              : 'bg-transparent hover:bg-white/10'
          }`}
          aria-label={t.tabRegister}
        >
          {!isEs && (
            <span className="inline-block px-2 py-0.5 rounded bg-[#563823]/90 text-amber-100 font-extrabold tracking-wide">
              {t.tabRegister}
            </span>
          )}
        </button>

        {/* Signed-in fast entry strip if Firebase Auth session is already active */}
        {firebaseUser ? (
          <div
            style={{
              left: '8.4%',
              top: '38.6%',
              width: '38.4%',
              height: '29.2%',
              padding: '1.6cqh 1.4cqw',
            }}
            className="absolute rounded-xl bg-[#24150c]/88 border border-amber-300/45 flex flex-col justify-between text-amber-50 shadow-xl"
          >
            <div className="space-y-[0.8cqh] text-center">
              <div
                style={{ fontSize: 'clamp(9px, 1.05cqw, 14px)' }}
                className="font-bold text-emerald-300 flex items-center justify-center gap-1.5"
              >
                <Cloud className="w-[1.3cqw] h-[1.3cqw]" />
                <span>{t.cloudConnectedAs}</span>
              </div>
              <div
                style={{ fontSize: 'clamp(10px, 1.25cqw, 16px)' }}
                className="font-bold text-white bg-black/35 rounded-lg py-[0.8cqh] px-[1cqw] truncate border border-white/15"
              >
                {firebaseUser.email || firebaseUser.displayName || firebaseUser.uid}
              </div>
              <p style={{ fontSize: 'clamp(8px, 0.95cqw, 13px)' }} className="text-amber-100/80">
                {t.cloudSyncedDesc}
              </p>
            </div>

            <div className="flex gap-[1cqw]">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onEnterAsSignedInUser();
                }}
                style={{ fontSize: 'clamp(9px, 1.15cqw, 15px)' }}
                className="flex-1 py-[1.2cqh] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold tracking-wide shadow cursor-pointer"
              >
                {t.enterWithAccount}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  void onSignOut();
                }}
                style={{ fontSize: 'clamp(8px, 1.0cqw, 13px)' }}
                className="px-[1.2cqw] py-[1.2cqh] rounded-lg bg-white/10 hover:bg-white/15 text-amber-100 font-bold flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-[1.1cqw] h-[1.1cqw]" />
                <span>{t.cloudSignOut}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* LEFT COLUMN FORM: INICIAR SESIÓN */}
            <form onSubmit={handleSignInSubmit} noValidate>
              {/* Left Email Input (over "CORREO ELECTRÓNICO" box) */}
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={loginEmail}
                onFocus={() => {
                  setFocusedField('loginEmail');
                  setAuthMode('signin');
                }}
                onBlur={() => setFocusedField(null)}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder={!isEs || focusedField === 'loginEmail' ? t.emailPlaceholder : ''}
                aria-label={t.emailPlaceholder}
                style={{
                  left: '8.8%',
                  top: '40.1%',
                  width: '14.5%',
                  height: '5.1%',
                  fontSize: 'clamp(9px, 1.05cqw, 15px)',
                  paddingLeft: '0.8cqw',
                  paddingRight: '0.4cqw',
                }}
                className={`absolute rounded-l-lg text-[#fff8ec] placeholder:text-[#f2dec0]/75 font-semibold tracking-wide focus:outline-none focus:ring-2 focus:ring-amber-300/80 transition-colors ${
                  loginEmail || focusedField === 'loginEmail' || !isEs
                    ? 'bg-[#3b2518]/92'
                    : 'bg-transparent hover:bg-white/8'
                }`}
              />

              {/* Left Password Input (over "CONTRASEÑA" box) */}
              <input
                type={showLoginPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={loginPassword}
                onFocus={() => {
                  setFocusedField('loginPassword');
                  setAuthMode('signin');
                }}
                onBlur={() => setFocusedField(null)}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder={!isEs || focusedField === 'loginPassword' ? t.passwordPlaceholder : ''}
                aria-label={t.passwordPlaceholder}
                style={{
                  left: '8.8%',
                  top: '46.7%',
                  width: '14.3%',
                  height: '5.1%',
                  fontSize: 'clamp(9px, 1.05cqw, 15px)',
                  paddingLeft: '0.8cqw',
                  paddingRight: '0.4cqw',
                }}
                className={`absolute rounded-l-lg text-[#fff8ec] placeholder:text-[#f2dec0]/75 font-semibold tracking-wide focus:outline-none focus:ring-2 focus:ring-amber-300/80 transition-colors ${
                  loginPassword || focusedField === 'loginPassword' || !isEs
                    ? 'bg-[#3b2518]/92'
                    : 'bg-transparent hover:bg-white/8'
                }`}
              />

              {/* Left Password Eye Button (directly over drawn eye icon) */}
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setShowLoginPassword((v) => !v);
                }}
                title={showLoginPassword ? t.hidePassword : t.showPassword}
                aria-label={showLoginPassword ? t.hidePassword : t.showPassword}
                style={{
                  left: '23.1%',
                  top: '46.7%',
                  width: '3.4%',
                  height: '5.1%',
                }}
                className="absolute rounded-r-lg flex items-center justify-center bg-transparent hover:bg-white/12 text-[#fff5e4] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                {showLoginPassword ? (
                  <EyeOff className="w-[1.25cqw] h-[1.25cqw] bg-[#3b2518]/90 rounded p-[0.1cqw]" />
                ) : (
                  <span className="sr-only">{t.showPassword}</span>
                )}
              </button>

              {/* Left Primary Submit Button (over "INICIAR SESIÓN" glowing pill) */}
              <button
                type="submit"
                disabled={busy}
                aria-label={t.submitSignIn}
                style={{
                  left: '9.2%',
                  top: '54.4%',
                  width: '16.9%',
                  height: '5.7%',
                  fontSize: 'clamp(8px, 1.05cqw, 15px)',
                }}
                className="absolute rounded-full bg-transparent hover:bg-amber-200/15 active:scale-[0.98] transition cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                {!isEs && (
                  <span className="inline-block w-full py-0.5 rounded-full bg-[#b99557]/95 text-white font-extrabold">
                    {busy && authMode === 'signin' ? t.submitWorking : t.submitSignIn}
                  </span>
                )}
              </button>

              {/* Left Forgot Password Link (over "OLVIDÉ MI CONTRASEÑA?") */}
              <button
                type="button"
                disabled={busy}
                onClick={handleForgotPassword}
                aria-label={t.forgotPassword}
                style={{
                  left: '11.2%',
                  top: '61.1%',
                  width: '13.0%',
                  height: '3.2%',
                  fontSize: 'clamp(7px, 0.82cqw, 11px)',
                }}
                className="absolute rounded bg-transparent hover:bg-white/10 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                {!isEs && (
                  <span className="px-1.5 py-0.5 rounded bg-[#3a2417]/90 text-amber-100 underline font-bold">
                    {t.forgotPassword}
                  </span>
                )}
              </button>
            </form>

            {/* RIGHT COLUMN FORM: CREAR CUENTA */}
            <form onSubmit={handleRegisterSubmit} noValidate>
              {/* Right Email Input */}
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={regEmail}
                onFocus={() => {
                  setFocusedField('regEmail');
                  setAuthMode('register');
                }}
                onBlur={() => setFocusedField(null)}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder={!isEs || focusedField === 'regEmail' ? t.emailPlaceholder : ''}
                aria-label={t.emailPlaceholder}
                style={{
                  left: '28.1%',
                  top: '40.1%',
                  width: '17.5%',
                  height: '4.5%',
                  fontSize: 'clamp(9px, 1.0cqw, 14px)',
                  paddingLeft: '0.8cqw',
                  paddingRight: '0.6cqw',
                }}
                className={`absolute rounded-lg text-[#fff8ec] placeholder:text-[#f2dec0]/75 font-semibold tracking-wide focus:outline-none focus:ring-2 focus:ring-amber-300/80 transition-colors ${
                  regEmail || focusedField === 'regEmail' || !isEs
                    ? 'bg-[#3b2518]/92'
                    : 'bg-transparent hover:bg-white/8'
                }`}
              />

              {/* Right Password Input */}
              <input
                type={showRegPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={regPassword}
                onFocus={() => {
                  setFocusedField('regPassword');
                  setAuthMode('register');
                }}
                onBlur={() => setFocusedField(null)}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder={!isEs || focusedField === 'regPassword' ? t.passwordPlaceholder : ''}
                aria-label={t.passwordPlaceholder}
                style={{
                  left: '28.1%',
                  top: '45.7%',
                  width: '14.7%',
                  height: '4.5%',
                  fontSize: 'clamp(9px, 1.0cqw, 14px)',
                  paddingLeft: '0.8cqw',
                  paddingRight: '0.4cqw',
                }}
                className={`absolute rounded-l-lg text-[#fff8ec] placeholder:text-[#f2dec0]/75 font-semibold tracking-wide focus:outline-none focus:ring-2 focus:ring-amber-300/80 transition-colors ${
                  regPassword || focusedField === 'regPassword' || !isEs
                    ? 'bg-[#3b2518]/92'
                    : 'bg-transparent hover:bg-white/8'
                }`}
              />

              {/* Right Password Eye Toggle */}
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setShowRegPassword((v) => !v);
                }}
                title={showRegPassword ? t.hidePassword : t.showPassword}
                aria-label={showRegPassword ? t.hidePassword : t.showPassword}
                style={{
                  left: '42.8%',
                  top: '45.7%',
                  width: '2.8%',
                  height: '4.5%',
                }}
                className="absolute rounded-r-lg flex items-center justify-center bg-transparent hover:bg-white/12 text-[#f6e0ba] transition cursor-pointer"
              >
                {showRegPassword ? (
                  <EyeOff className="w-[1.15cqw] h-[1.15cqw]" />
                ) : (
                  <Eye className="w-[1.15cqw] h-[1.15cqw] opacity-80" />
                )}
              </button>

              {/* Right Confirm Password Input */}
              <input
                type={showRegPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={regConfirmPassword}
                onFocus={() => {
                  setFocusedField('regConfirm');
                  setAuthMode('register');
                }}
                onBlur={() => setFocusedField(null)}
                onChange={(e) => setRegConfirmPassword(e.target.value)}
                placeholder={
                  !isEs || focusedField === 'regConfirm' ? t.confirmPasswordPlaceholder : ''
                }
                aria-label={t.confirmPasswordPlaceholder}
                style={{
                  left: '28.1%',
                  top: '51.3%',
                  width: '17.5%',
                  height: '4.5%',
                  fontSize: 'clamp(9px, 1.0cqw, 14px)',
                  paddingLeft: '0.8cqw',
                  paddingRight: '0.6cqw',
                }}
                className={`absolute rounded-lg text-[#fff8ec] placeholder:text-[#f2dec0]/75 font-semibold tracking-wide focus:outline-none focus:ring-2 focus:ring-amber-300/80 transition-colors ${
                  regConfirmPassword || focusedField === 'regConfirm' || !isEs
                    ? 'bg-[#3b2518]/92'
                    : 'bg-transparent hover:bg-white/8'
                }`}
              />

              {/* Right Create Account Button (over "CREAR CUENTA" pill) */}
              <button
                type="submit"
                disabled={busy}
                aria-label={t.submitRegister}
                style={{
                  left: '28.4%',
                  top: '57.1%',
                  width: '17.0%',
                  height: '5.3%',
                  fontSize: 'clamp(8px, 1.0cqw, 14px)',
                }}
                className="absolute rounded-full bg-transparent hover:bg-amber-200/15 active:scale-[0.98] transition cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                {!isEs && (
                  <span className="inline-block w-full py-0.5 rounded-full bg-[#3e2a1d]/95 text-white font-extrabold border border-amber-200/50">
                    {busy && authMode === 'register' ? t.submitWorking : t.submitRegister}
                  </span>
                )}
              </button>

              {/* Right Terms Checkbox (directly over drawn checkbox + label) */}
              <label
                style={{
                  left: '28.0%',
                  top: '63.1%',
                  width: '17.4%',
                  height: '3.6%',
                  fontSize: 'clamp(7px, 0.78cqw, 11px)',
                }}
                className="absolute flex items-center cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  style={{ width: '1.35cqw', height: '1.35cqw' }}
                  className="opacity-0 absolute left-0 cursor-pointer"
                  aria-label={t.termsLabel}
                />
                <span
                  style={{ width: '1.3cqw', height: '1.3cqw' }}
                  className={`inline-flex items-center justify-center rounded-[2px] border transition ${
                    termsAccepted
                      ? 'bg-emerald-500 border-emerald-200 text-white'
                      : 'bg-transparent border-transparent'
                  }`}
                >
                  {termsAccepted && <Check className="w-[1.0cqw] h-[1.0cqw] stroke-[3]" />}
                </span>
                {!isEs && (
                  <span className="ml-[0.5cqw] px-1 rounded bg-[#3a2417]/90 text-amber-100 underline font-bold truncate">
                    {t.termsLabel}
                  </span>
                )}
              </label>
            </form>
          </>
        )}

        {/* Below Glass Card: CONTINUAR COMO INVITADO Button */}
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            soundFX.playClick();
            onContinueAsGuest();
          }}
          aria-label={hasSavedGame ? t.guestResume : t.guestContinue}
          style={{
            left: '18.8%',
            top: '72.7%',
            width: '16.9%',
            height: '4.8%',
            fontSize: 'clamp(8px, 0.95cqw, 13px)',
          }}
          className="absolute rounded-full bg-transparent hover:bg-amber-200/18 active:scale-[0.98] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
        >
          {!isEs && (
            <span className="inline-block w-full py-0.5 rounded-full bg-[#3b2518]/92 text-amber-50 font-extrabold">
              {hasSavedGame ? t.guestResume : t.guestContinue}
            </span>
          )}
        </button>

        {/* Below Glass Card: Secondary ES | EN Toggle */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onChangeLanguage(isEs ? 'en' : 'es');
          }}
          aria-label="ES | EN"
          style={{
            left: '35.8%',
            top: '72.7%',
            width: '5.0%',
            height: '4.8%',
          }}
          className="absolute rounded-full bg-transparent hover:bg-amber-200/18 active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
        />

        {/* Bottom-Right: AJUSTES Button */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onOpenSettings();
          }}
          title={t.settingsLabel}
          aria-label={t.settingsLabel}
          style={{
            left: '81.6%',
            top: '88.0%',
            width: '5.6%',
            height: '10.8%',
            fontSize: 'clamp(7px, 0.75cqw, 11px)',
          }}
          className="absolute rounded-xl bg-transparent hover:bg-amber-200/18 active:scale-95 transition cursor-pointer flex items-end justify-center pb-[0.3cqh] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          {!isEs && (
            <span className="px-1 rounded bg-[#24160d]/90 text-amber-100 font-bold">
              {t.settingsLabel}
            </span>
          )}
        </button>

        {/* Bottom-Right: CÓMO JUGAR Button */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onOpenTutorial();
          }}
          title={t.howToPlayLabel}
          aria-label={t.howToPlayLabel}
          style={{
            left: '87.6%',
            top: '88.0%',
            width: '5.6%',
            height: '10.8%',
            fontSize: 'clamp(7px, 0.72cqw, 10px)',
          }}
          className="absolute rounded-xl bg-transparent hover:bg-amber-200/18 active:scale-95 transition cursor-pointer flex items-end justify-center pb-[0.3cqh] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          {!isEs && (
            <span className="px-1 rounded bg-[#24160d]/90 text-amber-100 font-bold whitespace-nowrap">
              {t.howToPlayLabel}
            </span>
          )}
        </button>

        {/* Auth Feedback Toast */}
        {feedback && (
          <div
            style={{
              left: '8.5%',
              top: '79.0%',
              width: '38.5%',
              fontSize: 'clamp(9px, 1.05cqw, 14px)',
              padding: '0.8cqh 1.1cqw',
            }}
            className={`absolute rounded-xl font-bold text-center shadow-xl border flex items-center justify-center gap-2 ${
              feedback.kind === 'error'
                ? 'bg-[#451313]/95 border-red-400/70 text-red-100'
                : 'bg-[#123c26]/95 border-emerald-400/70 text-emerald-100'
            }`}
          >
            <span className="truncate">{feedback.text}</span>
          </div>
        )}

        {/* Cloud Sync Popover (top-right cloud button) */}
        {cloudModalOpen && (
          <div
            style={{
              right: '1.4%',
              top: '15.8%',
              width: 'min(88vw, 320px)',
            }}
            className="absolute z-50 rounded-xl bg-[#1b140e]/95 border border-amber-500/45 shadow-2xl p-4 text-amber-50 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 font-bold text-sm text-amber-200">
                {firebaseUser ? (
                  <Cloud className="w-4 h-4 text-emerald-400" />
                ) : (
                  <CloudOff className="w-4 h-4 text-amber-300" />
                )}
                <span>{t.cloudTitle}</span>
              </div>
              <button
                type="button"
                onClick={() => setCloudModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/15 flex items-center justify-center text-amber-200 cursor-pointer"
                aria-label={t.cloudClose}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {firebaseUser ? (
              <>
                <div className="text-xs space-y-1">
                  <div className="text-emerald-300 font-semibold flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>{t.cloudConnectedAs}:</span>
                  </div>
                  <div className="font-mono text-amber-100 bg-black/35 px-2.5 py-1.5 rounded-lg truncate">
                    {firebaseUser.email || firebaseUser.displayName || firebaseUser.uid}
                  </div>
                  <p className="text-amber-200/70 leading-relaxed pt-1">{t.cloudSyncedDesc}</p>
                  {lastCloudSyncError && (
                    <p className="text-red-300 text-[11px] bg-red-950/60 px-2 py-1 rounded">
                      {lastCloudSyncError}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={cloudStatus === 'syncing'}
                    onClick={() => {
                      soundFX.playClick();
                      void onSyncNow();
                    }}
                    className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{cloudStatus === 'syncing' ? t.cloudSyncing : t.cloudSyncNow}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      void onSignOut();
                      setCloudModalOpen(false);
                    }}
                    className="py-2 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-amber-100 text-xs font-semibold cursor-pointer"
                  >
                    {t.cloudSignOut}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs text-amber-200/80 leading-relaxed">{t.cloudGuestMode}</p>
                <p className="text-[11px] text-amber-200/60 leading-relaxed">{t.cloudSyncedDesc}</p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    soundFX.playClick();
                    setCloudModalOpen(false);
                    setFeedback(null);
                    setBusy(true);
                    try {
                      await onSignInGoogle();
                    } catch (err) {
                      if (!isMountedRef.current) return;
                      setFeedback({
                        kind: 'error',
                        text: err instanceof Error ? err.message : String(err),
                      });
                    } finally {
                      if (isMountedRef.current) {
                        setBusy(false);
                      }
                    }
                  }}
                  className="w-full py-2.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.cloudGoogleSignIn}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
