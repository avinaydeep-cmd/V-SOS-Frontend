import React, { useEffect, useState } from 'react';
import { HYDERABAD_AREAS } from '../../data/seedData';
import { ServiceOutlet, SOSRequest } from '../../types/bikesos';
import { useTheme } from '../../context/ThemeContext';
import { Navigation, Wrench, Building2, AlertTriangle } from 'lucide-react';
import { formatOrgSerial } from '../../utils/serial';

interface HyderabadMapProps {
  riderPoint?: { x: number; y: number; label: string };
  outlets?: ServiceOutlet[];
  activeSOS?: SOSRequest;
  allSOS?: SOSRequest[];
  showHeatmap?: boolean;
  onSelectOutlet?: (outlet: ServiceOutlet) => void;
  className?: string;
}

export const HyderabadMap: React.FC<HyderabadMapProps> = ({
  riderPoint,
  outlets = [],
  activeSOS,
  allSOS = [],
  showHeatmap = false,
  onSelectOutlet,
  className = 'h-64',
}) => {
  const [mechProgress, setMechProgress] = useState(0.25);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  // Animate mechanic moving toward rider when SOS is accepted or en_route
  useEffect(() => {
    if (!activeSOS || !['accepted', 'en_route'].includes(activeSOS.status)) {
      if (activeSOS && ['arrived', 'inspecting', 'repair_completed'].includes(activeSOS.status)) {
        setMechProgress(0.95);
      } else {
        setMechProgress(0.15);
      }
      return;
    }

    const timer = window.setInterval(() => {
      setMechProgress((p) => (p >= 0.92 ? 0.2 : p + 0.04));
    }, 550);
    return () => clearInterval(timer);
  }, [activeSOS?.status, activeSOS?.id]);

  const assignedGarage = activeSOS?.currentGarageId
    ? outlets.find((o) => o.id === activeSOS.currentGarageId)
    : undefined;

  const mechX =
    assignedGarage && activeSOS
      ? assignedGarage.mapX + (activeSOS.mapX - assignedGarage.mapX) * mechProgress
      : 0;
  const mechY =
    assignedGarage && activeSOS
      ? assignedGarage.mapY + (activeSOS.mapY - assignedGarage.mapY) * mechProgress
      : 0;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border)] select-none ${
        isDark ? 'bg-[#11151B]' : 'bg-[#ECE9E2]'
      } ${className}`}
    >
      {/* Tactical Hyderabad Road & Lake Grid */}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
        <defs>
          <radialGradient id="hydGlow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={isDark ? '#1D232C' : '#F7F5F0'} stopOpacity="0.95" />
            <stop offset="100%" stopColor={isDark ? '#11151B' : '#E7E4DC'} stopOpacity="1" />
          </radialGradient>
        </defs>
        <rect width="100" height="100" fill="url(#hydGlow)" />

        {/* Subtle grid lines */}
        {[20, 40, 60, 80].map((v) => (
          <g key={v}>
            <line
              x1={v}
              y1="0"
              x2={v}
              y2="100"
              stroke={isDark ? '#303844' : '#D5D8DD'}
              strokeOpacity="0.55"
              strokeWidth="0.25"
            />
            <line
              x1="0"
              y1={v}
              x2="100"
              y2={v}
              stroke={isDark ? '#303844' : '#D5D8DD'}
              strokeOpacity="0.55"
              strokeWidth="0.25"
            />
          </g>
        ))}

        {/* Hussain Sagar Lake silhouette */}
        <path
          d="M54 44 C58 41, 63 43, 62 48 C61 52, 55 52, 53 48 Z"
          fill={isDark ? '#1B2A38' : '#CFE2F3'}
          stroke={isDark ? '#2E4A62' : '#96BDD9'}
          strokeWidth="0.35"
        />

        {/* Musi River & Outer Ring Arterial Roads */}
        <path
          d="M 5 55 Q 35 62, 55 58 T 96 68"
          fill="none"
          stroke={isDark ? '#24313E' : '#C7DCEB'}
          strokeWidth="1.2"
          strokeOpacity="0.75"
        />
        <path
          d="M 10 22 Q 45 14, 88 30 M 14 48 L 88 45 M 35 12 L 42 88 M 68 12 L 74 86"
          fill="none"
          stroke={isDark ? '#303844' : '#C9CED6'}
          strokeWidth="0.65"
          strokeDasharray="1.5 1"
        />

        {/* Optional Admin Demand Heat Circles */}
        {showHeatmap &&
          HYDERABAD_AREAS.map((area) => (
            <circle
              key={area.name}
              cx={area.mapX}
              cy={area.mapY}
              r={area.sosDemandScore / 14}
              fill={isDark ? '#F0444F' : '#D92732'}
              fillOpacity={0.1 + (area.sosDemandScore / 100) * 0.14}
            />
          ))}

        {/* Active SOS Route Line */}
        {activeSOS && assignedGarage && (
          <line
            x1={assignedGarage.mapX}
            y1={assignedGarage.mapY}
            x2={activeSOS.mapX}
            y2={activeSOS.mapY}
            stroke="#D92732"
            strokeWidth="0.95"
            strokeDasharray="2 1.2"
          />
        )}
      </svg>

      {/* Area Labels */}
      {HYDERABAD_AREAS.filter((_, idx) => idx % 2 === 0 || showHeatmap).map((area) => (
        <div
          key={area.name}
          style={{ left: `${area.mapX}%`, top: `${area.mapY}%` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        >
          <span
            className={`text-[9px] font-medium whitespace-nowrap ${
              isDark ? 'text-[#A9B0BA]/70' : 'text-[#68717D]/80'
            }`}
          >
            {area.name}
          </span>
        </div>
      ))}

      {/* Outlets (Garages & Showrooms) */}
      {outlets.map((o) => {
        const isAssigned = activeSOS?.currentGarageId === o.id;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onSelectOutlet?.(o)}
            style={{ left: `${o.mapX}%`, top: `${o.mapY}%` }}
            title={`${o.name} (${o.area})`}
            className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full border transition-transform hover:scale-110 ${
              isAssigned
                ? 'w-7 h-7 bg-[var(--success)] border-white text-white z-20 shadow-lg'
                : o.type === 'showroom'
                ? 'w-5 h-5 bg-[var(--surface)] border-[var(--warning)] text-[var(--warning)] z-10 shadow-sm'
                : o.sosEnabled
                ? 'w-5 h-5 bg-[var(--surface)] border-[var(--success)] text-[var(--success)] z-10 shadow-sm'
                : 'w-4 h-4 bg-[var(--surface-secondary)] border-[var(--border)] text-[var(--text-secondary)] opacity-75'
            }`}
          >
            {o.type === 'showroom' ? <Building2 className="w-2.5 h-2.5" /> : <Wrench className="w-2.5 h-2.5" />}
          </button>
        );
      })}

      {/* Admin Multi-SOS Markers */}
      {allSOS.map((s, idx) => (
        <div
          key={s.id}
          style={{ left: `${s.mapX}%`, top: `${s.mapY}%` }}
          title={`${formatOrgSerial('SOS', idx + 1, s.code)} · ${s.area} · ${s.status}`}
          className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-6 h-6 rounded-full border shadow-sm ${
            s.status === 'failed_no_garage'
              ? 'bg-[var(--danger)] border-white text-white'
              : s.status === 'repair_completed'
              ? 'bg-[var(--success)] border-white text-white'
              : 'bg-[var(--primary)] border-white text-white'
          }`}
        >
          <AlertTriangle className="w-3 h-3" />
        </div>
      ))}

      {/* Rider GPS Pin */}
      {(activeSOS || riderPoint) && (
        <div
          style={{
            left: `${activeSOS ? activeSOS.mapX : riderPoint!.x}%`,
            top: `${activeSOS ? activeSOS.mapY : riderPoint!.y}%`,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
        >
          <div className="relative flex items-center justify-center">
            {activeSOS && !['repair_completed', 'failed_no_garage', 'cancelled'].includes(activeSOS.status) && (
              <span className="absolute w-10 h-10 rounded-full bg-[var(--primary)]/30 animate-sos-ring" />
            )}
            <div className="w-4 h-4 rounded-full bg-[var(--primary)] border-2 border-white shadow-md" />
          </div>
        </div>
      )}

      {/* Animated En-Route Mechanic Marker */}
      {activeSOS &&
        assignedGarage &&
        ['accepted', 'en_route', 'arrived', 'inspecting'].includes(activeSOS.status) && (
          <div
            style={{ left: `${mechX}%`, top: `${mechY}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-30 transition-all duration-500"
          >
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--success)] text-white text-[10px] font-semibold shadow-lg whitespace-nowrap">
              <Navigation className="w-2.5 h-2.5" />
              <span>{activeSOS.assignedMechanicName?.split(' ')[0] || 'Mechanic'}</span>
            </div>
          </div>
        )}

      {/* Map Legend */}
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--surface)]/95 backdrop-blur-sm border border-[var(--border)] text-[10px] text-[var(--text-secondary)] shadow-sm">
        <div className="flex items-center gap-3 overflow-x-auto">
          <span className="flex items-center gap-1 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[var(--primary)]" /> Rider GPS
          </span>
          <span className="flex items-center gap-1 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[var(--success)]" /> SOS Garage
          </span>
          <span className="flex items-center gap-1 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[var(--warning)]" /> Showroom
          </span>
        </div>
        <span className="font-mono-num text-[var(--text-primary)] font-semibold whitespace-nowrap">Hyderabad Grid</span>
      </div>
    </div>
  );
};
