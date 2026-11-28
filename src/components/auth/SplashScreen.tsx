import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { nativeBridge } from '../../services/nativeBridge';

interface SplashScreenProps {
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  useEffect(() => {
    nativeBridge.hideSplashScreen();
    const timer = window.setTimeout(onFinish, 1450);
    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[var(--background)] text-[var(--text-primary)] px-6 py-12 pt-safe pb-safe">
      <div className="text-xs font-medium text-[var(--text-secondary)] tracking-wide">
        HYDERABAD TWO-WHEELER MOBILITY
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center text-center"
      >
        {/* Animated Motorcycle Wheel & Crimson Accent Emblem */}
        <div className="relative flex items-center justify-center w-28 h-28 mb-6">
          <div className="absolute inset-0 rounded-full border-2 border-[var(--primary)]/25 animate-sos-ring" />
          <svg
            viewBox="0 0 120 120"
            className="w-24 h-24 animate-wheel-spin"
            aria-hidden="true"
          >
            <circle cx="60" cy="60" r="52" fill="none" stroke="var(--text-primary)" strokeWidth="6" />
            <circle
              cx="60"
              cy="60"
              r="40"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="4"
              strokeDasharray="46 28"
              strokeLinecap="round"
            />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <line
                key={deg}
                x1="60"
                y1="60"
                x2={60 + 36 * Math.cos((deg * Math.PI) / 180)}
                y2={60 + 36 * Math.sin((deg * Math.PI) / 180)}
                stroke="var(--text-secondary)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            ))}
            <circle cx="60" cy="60" r="11" fill="var(--primary)" />
            <circle cx="60" cy="60" r="4.5" fill="var(--surface)" />
          </svg>
        </div>

        <h1 className="font-display text-4xl font-bold tracking-tight text-[var(--text-primary)]">
          BIKE <span className="text-[var(--primary)]">SOS</span>
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-xs">
          One tap. Help is on the way.
        </p>
      </motion.div>

      <div className="w-40 space-y-2 text-center">
        <div className="h-1 w-full rounded-full bg-[var(--surface-secondary)] overflow-hidden">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '0%' }}
            transition={{ duration: 1.25, ease: 'easeInOut' }}
            className="h-full w-full bg-[var(--primary)] rounded-full"
          />
        </div>
        <span className="text-[11px] text-[var(--text-secondary)]">Preparing ecosystem</span>
      </div>
    </div>
  );
};
