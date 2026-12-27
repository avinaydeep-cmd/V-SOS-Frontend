import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { ThemeMode } from '../../types/bikesos';

export const ThemeSwitcherControl: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { themeMode, setThemeMode } = useTheme();

  const options: { id: ThemeMode; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="App Theme"
      className={`inline-grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface-secondary)] p-1 border border-[var(--border)] ${
        compact ? 'text-[11px]' : 'w-full text-xs sm:text-sm'
      }`}
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = themeMode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setThemeMode(opt.id)}
            className={`flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all whitespace-nowrap ${
              compact ? 'min-h-[32px] px-2.5' : 'min-h-[40px] px-2.5'
            } ${
              active
                ? 'bg-[var(--surface)] text-[var(--primary)] shadow-sm border border-[var(--border)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0`} />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};
