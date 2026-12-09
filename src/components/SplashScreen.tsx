import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  isSplashSoundEnabled,
  playSplashGreetingSound,
  setSplashSoundEnabled,
  stopSplashGreetingSound,
} from '../utils/splashSound';

interface SplashScreenProps {
  onFinish: () => void;
  durationMs?: number;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onFinish,
  durationMs = 2600,
}) => {
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isSplashSoundEnabled());
  const [soundBlocked, setSoundBlocked] = useState<boolean>(false);
  const [isLeaving, setIsLeaving] = useState<boolean>(false);

  const hasTriggeredSoundRef = useRef<boolean>(false);
  const finishedRef = useRef<boolean>(false);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerFinish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setIsLeaving(true);
    fadeTimerRef.current = setTimeout(() => {
      stopSplashGreetingSound();
      onFinish();
    }, 360);
  }, [onFinish]);

  const scheduleAutoDismiss = useCallback(
    (delayMs: number) => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = setTimeout(() => {
        triggerFinish();
      }, delayMs);
    },
    [triggerFinish]
  );

  useEffect(() => {
    scheduleAutoDismiss(durationMs);

    if (!hasTriggeredSoundRef.current && isSplashSoundEnabled()) {
      hasTriggeredSoundRef.current = true;
      playSplashGreetingSound().then((res) => {
        if (res.blocked) {
          setSoundBlocked(true);
        }
      });
    }

    return () => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
      stopSplashGreetingSound();
    };
  }, [durationMs, scheduleAutoDismiss]);

  const handleToggleSound = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setSplashSoundEnabled(next);

    if (!next) {
      setSoundBlocked(false);
      stopSplashGreetingSound();
      return;
    }

    // Clicking ON counts as user gesture; play greeting once if not yet played cleanly
    scheduleAutoDismiss(2000);
    const res = await playSplashGreetingSound({ force: true });
    setSoundBlocked(res.blocked);
  };

  const handleActivateBlockedSound = async () => {
    setSoundEnabled(true);
    setSplashSoundEnabled(true);
    // Give enough time for the 1.75s greeting audio before closing
    scheduleAutoDismiss(2000);
    const res = await playSplashGreetingSound({ force: true });
    setSoundBlocked(res.blocked);
  };

  return (
    <div
      role="status"
      aria-label="Memuat Aplikasi Rekapan Teh Kota"
      className={`fixed inset-0 z-[100] flex flex-col justify-between bg-gradient-to-b from-[#064e3b] via-[#047857] to-[#022c22] text-white select-none transition-all duration-300 ease-out ${
        isLeaving ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Keyframes purely using compositor transforms/opacity */}
      <style>{`
        @keyframes tehkota-cup-bob {
          0%, 100% { transform: translateY(0px) rotate(-1.5deg); }
          50% { transform: translateY(-9px) rotate(1.5deg); }
        }
        @keyframes tehkota-leaf-sway {
          0%, 100% { transform: rotate(-6deg); }
          50% { transform: rotate(8deg); }
        }
        @keyframes tehkota-ice-float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-3px); }
        }
        @keyframes tehkota-eye-blink {
          0%, 44%, 48%, 100% { transform: scaleY(1); }
          46% { transform: scaleY(0.15); }
        }
        @keyframes tehkota-progress {
          0% { transform: scaleX(0.08); }
          100% { transform: scaleX(1); }
        }
        @media (prefers-reduced-motion: reduce) {
          .tk-anim-cup, .tk-anim-leaf, .tk-anim-ice, .tk-anim-eye {
            animation: none !important;
          }
        }
      `}</style>

      {/* Top Controls: Sound Toggle + Skip */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-6 pt-4 sm:pt-5">
        <button
          type="button"
          onClick={handleToggleSound}
          aria-pressed={soundEnabled}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white flex items-center gap-2 transition cursor-pointer backdrop-blur-xs whitespace-nowrap"
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 text-amber-300" />
          ) : (
            <VolumeX className="w-4 h-4 text-emerald-200/80" />
          )}
          <span>Suara: {soundEnabled ? 'ON' : 'OFF'}</span>
        </button>

        <button
          type="button"
          onClick={triggerFinish}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-emerald-100 hover:text-white transition cursor-pointer whitespace-nowrap"
        >
          Lewati
        </button>
      </div>

      {/* Center Mascot + Brand Wordmark */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
        {/* Soft ambient brand glow */}
        <div
          aria-hidden="true"
          className="absolute w-72 h-72 rounded-full bg-amber-300/12 blur-3xl pointer-events-none"
        />

        {/* Animated Cute Teh Kota Cup Mascot with Official Emblem */}
        <div className="relative w-44 h-48 sm:w-48 sm:h-52 flex items-center justify-center tk-anim-cup" style={{ animation: 'tehkota-cup-bob 2.2s ease-in-out infinite' }}>
          <svg
            viewBox="0 0 200 220"
            className="w-full h-full drop-shadow-[0_18px_28px_rgba(0,0,0,0.35)]"
            aria-hidden="true"
          >
            {/* Swaying tea leaves + straw */}
            <g className="tk-anim-leaf" style={{ transformOrigin: '100px 54px', animation: 'tehkota-leaf-sway 2.4s ease-in-out infinite' }}>
              {/* Golden Straw */}
              <path
                d="M122 14 L108 58"
                stroke="#fbbf24"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M122 14 L138 10"
                stroke="#fbbf24"
                strokeWidth="10"
                strokeLinecap="round"
              />
              {/* Fresh Tea Leaves */}
              <path
                d="M84 44 C64 38, 56 20, 72 16 C86 14, 92 28, 84 44 Z"
                fill="#4ade80"
                stroke="#064e3b"
                strokeWidth="3"
              />
              <path
                d="M90 46 C84 26, 98 14, 108 24 C114 32, 102 44, 90 46 Z"
                fill="#22c55e"
                stroke="#064e3b"
                strokeWidth="3"
              />
            </g>

            {/* Cup Lid */}
            <rect
              x="42"
              y="50"
              width="116"
              height="16"
              rx="8"
              fill="#ecfdf5"
              stroke="#022c22"
              strokeWidth="4"
            />
            <rect
              x="36"
              y="58"
              width="128"
              height="11"
              rx="5.5"
              fill="#a7f3d0"
              stroke="#022c22"
              strokeWidth="3.5"
            />

            {/* Cup Body */}
            <path
              d="M46 69 L154 69 L140 192 C139 200, 132 206, 124 206 L76 206 C68 206, 61 200, 60 192 Z"
              fill="#ffffff"
              stroke="#022c22"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />

            {/* Rich Tea Liquid Fill */}
            <path
              d="M52 94 C72 86, 126 102, 148 92 L137 190 C136 196, 131 200, 124 200 L76 200 C69 200, 64 196, 63 190 Z"
              fill="#10b981"
            />
            <path
              d="M54 114 C80 106, 124 122, 146 112 L137 190 C136 196, 131 200, 124 200 L76 200 C69 200, 64 196, 63 190 Z"
              fill="#059669"
            />

            {/* Bobbing Ice Cubes */}
            <g className="tk-anim-ice" style={{ animation: 'tehkota-ice-float 1.8s ease-in-out infinite' }}>
              <rect
                x="62"
                y="84"
                width="20"
                height="18"
                rx="4"
                transform="rotate(-12 72 93)"
                fill="#ecfdf5"
                fillOpacity="0.85"
                stroke="#047857"
                strokeWidth="2"
              />
              <rect
                x="114"
                y="86"
                width="19"
                height="17"
                rx="4"
                transform="rotate(14 123 94)"
                fill="#ecfdf5"
                fillOpacity="0.85"
                stroke="#047857"
                strokeWidth="2"
              />
            </g>

            {/* Cute Mascot Face */}
            <g>
              {/* Blinking Eyes */}
              <ellipse
                cx="81"
                cy="132"
                rx="5.5"
                ry="6.5"
                fill="#022c22"
                className="tk-anim-eye"
                style={{ transformOrigin: '81px 132px', animation: 'tehkota-eye-blink 2.4s ease-in-out infinite' }}
              />
              <circle cx="83" cy="129.5" r="2" fill="#ffffff" />

              <ellipse
                cx="119"
                cy="132"
                rx="5.5"
                ry="6.5"
                fill="#022c22"
                className="tk-anim-eye"
                style={{ transformOrigin: '119px 132px', animation: 'tehkota-eye-blink 2.4s ease-in-out infinite' }}
              />
              <circle cx="121" cy="129.5" r="2" fill="#ffffff" />

              {/* Rosy Cheeks */}
              <ellipse cx="69" cy="142" rx="6.5" ry="3.5" fill="#fbbf24" fillOpacity="0.7" />
              <ellipse cx="131" cy="142" rx="6.5" ry="3.5" fill="#fbbf24" fillOpacity="0.7" />

              {/* Happy Smile */}
              <path
                d="M90 140 Q100 151 110 140"
                fill="none"
                stroke="#022c22"
                strokeWidth="3.8"
                strokeLinecap="round"
              />
            </g>

            {/* Cute Waving Little Hands */}
            <path
              d="M46 132 Q31 122 33 109"
              fill="none"
              stroke="#ecfdf5"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M154 132 Q169 122 167 109"
              fill="none"
              stroke="#ecfdf5"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </svg>

          {/* Official Teh Kota Logo Badge on Cup */}
          <div className="absolute bottom-4 w-12 h-12 rounded-full bg-white p-0.5 shadow-lg border-2 border-amber-300 overflow-hidden flex items-center justify-center">
            <img
              src="/assets/aistudio/image_764559de.png"
              alt="Logo Teh Kota"
              className="w-full h-full object-contain rounded-full"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/icon.svg';
              }}
            />
          </div>
        </div>

        {/* Brand Typography */}
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-wide text-white mt-3">
          TEH KOTA
        </h1>
        <p className="text-sm sm:text-base font-medium text-emerald-100 mt-1.5 tracking-wide">
          Sistem Operasional Terpusat
        </p>

        {/* Browser Autoplay Blocked Helper Button */}
        {soundBlocked && soundEnabled && (
          <button
            type="button"
            onClick={handleActivateBlockedSound}
            className="mt-5 min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold text-xs shadow-lg flex items-center gap-2 transition active:scale-95 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>Aktifkan Suara Sapaan</span>
          </button>
        )}
      </div>

      {/* Bottom Smooth Loading Indicator */}
      <div className="relative z-10 px-6 pb-8 max-w-xs w-full mx-auto space-y-2">
        <div className="h-1.5 w-full bg-emerald-950/60 rounded-full overflow-hidden">
          <div
            className="h-full w-full bg-amber-400 rounded-full origin-left"
            style={{
              animation: `tehkota-progress ${Math.max(1200, durationMs - 200)}ms cubic-bezier(0.22, 1, 0.36, 1) forwards`,
            }}
          />
        </div>
        <p className="text-[11px] text-center text-emerald-200/80 font-medium">
          Menyiapkan data cabang &amp; sinkronisasi...
        </p>
      </div>
    </div>
  );
};
