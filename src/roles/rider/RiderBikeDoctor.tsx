import React, { useState } from 'react';
import {
  AlertCircle,
  Camera,
  Loader2,
  Mic,
  Send,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { apiClient, BikeDoctorApiResult } from '../../services/apiClient';
import { nativeBridge } from '../../services/nativeBridge';
import { Engine3D, EngineSubsystem } from '../../components/three/Engine3D';

interface ChatMessage {
  id: string;
  sender: 'rider' | 'ai';
  text: string;
  subsystem?: EngineSubsystem;
  severity?: 'Low' | 'Moderate' | 'High — Roadside SOS Advised';
  recommendedService?: string;
  followUp?: string;
  disclaimer?: string;
  provider?: string;
  imageAttached?: string;
  isError?: boolean;
}

const PRESET_QUESTIONS: { label: string; subsystem: EngineSubsystem }[] = [
  { label: 'My bike is not starting', subsystem: 'spark' },
  { label: 'Engine making unusual noise', subsystem: 'cooling' },
  { label: 'My tyre is punctured', subsystem: 'chain' },
  { label: 'My battery is dead', subsystem: 'battery' },
  { label: 'My bike is overheating', subsystem: 'cooling' },
  { label: 'Vehicle suddenly stopped', subsystem: 'exhaust' },
];

const PART_LABELS: Record<EngineSubsystem, string> = {
  all: 'Full Engine Assembly',
  spark: 'Spark Plug & Ignition Coil',
  battery: 'Battery & Stator Charging',
  cooling: 'Cylinder Fins & Thermal Core',
  exhaust: 'Exhaust Header & Fuel Flow',
  chain: 'Drive Sprocket & Transmission',
};

function inferSubsystemFromCategory(category: string, query: string): EngineSubsystem {
  const combined = `${category} ${query}`.toLowerCase();
  if (combined.includes('battery') || combined.includes('horn') || combined.includes('dim')) return 'battery';
  if (combined.includes('tyre') || combined.includes('puncture') || combined.includes('chain') || combined.includes('brake')) return 'chain';
  if (combined.includes('heat') || combined.includes('oil') || combined.includes('engine') || combined.includes('noise')) return 'cooling';
  if (combined.includes('exhaust') || combined.includes('fuel') || combined.includes('stall')) return 'exhaust';
  return 'spark';
}

function mapSeverityLabel(severity: BikeDoctorApiResult['severity']): ChatMessage['severity'] {
  if (severity === 'HIGH_SOS_ADVISED') return 'High — Roadside SOS Advised';
  if (severity === 'MODERATE') return 'Moderate';
  return 'Low';
}

export const RiderBikeDoctor: React.FC<{ onTriggerSOS: (issue: string) => void; onBookService: () => void }> = ({
  onTriggerSOS,
  onBookService,
}) => {
  const { vehicles, selectedVehicleId, outlets } = useAppState();
  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0] || {
    brand: 'Two-Wheeler',
    model: 'Bike / Scooter',
    odometer: 0,
  };

  const [highlightedPart, setHighlightedPart] = useState<EngineSubsystem>('spark');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm-1',
      sender: 'ai',
      text: `Preliminary AI Diagnostic Assistant for ${vehicle.brand} ${vehicle.model} (${vehicle.odometer.toLocaleString('en-IN')} km). Tap any 3D engine subsystem, attach a photo, or describe your symptom below.`,
      subsystem: 'spark',
      severity: 'Low',
      recommendedService: 'Interactive Inspection',
    },
  ]);

  const sendQuery = async (
    text: string,
    imageAttachment?: { name: string; base64: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }
  ) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'rider',
      text: trimmed,
      imageAttached: imageAttachment?.name,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    setCameraError(null);

    try {
      const { diagnosis } = await apiClient.diagnoseBikeDoctor({
        vehicleBrand: vehicle.brand,
        vehicleModel: vehicle.model,
        odometerKm: vehicle.odometer,
        symptomText: trimmed,
        imageBase64: imageAttachment?.base64,
        imageMimeType: imageAttachment?.mimeType,
      });

      const sub = inferSubsystemFromCategory(diagnosis.recommendedServiceCategory, trimmed);
      setHighlightedPart(sub);

      const causesSummary =
        diagnosis.possibleCauses.length > 0
          ? `Possible causes: ${diagnosis.possibleCauses.join('; ')}. `
          : '';

      const aiMsg: ChatMessage = {
        id: `a-${Date.now() + 1}`,
        sender: 'ai',
        text: `${causesSummary}${diagnosis.safetyAdvice}`,
        subsystem: sub,
        severity: mapSeverityLabel(diagnosis.severity),
        recommendedService: diagnosis.recommendedServiceCategory,
        followUp: diagnosis.followUpQuestion,
        disclaimer: diagnosis.disclaimer,
        provider: diagnosis.provider,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach AI Bike Doctor service. Verify server AI credentials and connectivity.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now() + 1}`,
          sender: 'ai',
          text: message,
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCameraTap = async () => {
    setCameraError(null);
    if (nativeBridge.isNative()) {
      const cap = await nativeBridge.capturePhoto();
      if (cap.ok && cap.dataUrl && cap.fileName) {
        const [, base64] = cap.dataUrl.split(',');
        const mime = (cap.mimeType as 'image/jpeg' | 'image/png' | 'image/webp') || 'image/jpeg';
        if (base64) {
          void sendQuery('Please inspect this two-wheeler issue from the attached photo.', {
            name: cap.fileName,
            base64,
            mimeType: mime,
          });
        }
      } else if (cap.error) {
        setCameraError(cap.error);
      }
      return;
    }
    fileInputRef.current?.click();
  };

  const handleWebFileSelected = (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setCameraError('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setCameraError('Image must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1];
      if (base64) {
        void sendQuery('Please inspect this two-wheeler issue from the attached photo.', {
          name: file.name,
          base64,
          mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const nearbySOSCount = outlets.filter((o) => o.type === 'garage' && o.sosEnabled && o.isVerified).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Interactive 3D Engine Explorer */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                3D Engine Component Inspector
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Focus:{' '}
                <span className="text-[var(--primary)] font-semibold">
                  {PART_LABELS[highlightedPart]}
                </span>
              </p>
            </div>
            <span className="text-[11px] text-[var(--text-secondary)]">Tap 3D part</span>
          </div>

          <Engine3D
            highlightedPart={highlightedPart}
            onSelectPart={(part) => setHighlightedPart(part)}
            className="w-full h-60"
          />

          <div className="flex flex-wrap gap-1.5">
            {(['spark', 'battery', 'cooling', 'exhaust', 'chain'] as EngineSubsystem[]).map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setHighlightedPart(sub)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize min-h-[36px] transition-colors ${
                  highlightedPart === sub
                    ? 'bg-[var(--primary)] text-white'
                    : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border)]'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
          <div className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
            <AlertCircle className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
            <span>
              Preliminary guidance only. Always allow a verified mechanic to inspect the vehicle physically.
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onTriggerSOS(`AI Bike Doctor referral: ${PART_LABELS[highlightedPart]}`)}
              className="rounded-xl bg-[var(--primary)] py-2.5 px-3 text-xs font-semibold text-white min-h-[44px]"
            >
              Request SOS ({nearbySOSCount})
            </button>
            <button
              type="button"
              onClick={onBookService}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] py-2.5 px-3 text-xs font-semibold text-[var(--text-primary)] min-h-[44px]"
            >
              Book Workshop
            </button>
          </div>
        </div>
      </div>

      {/* Right: Diagnostic Chat */}
      <div className="lg:col-span-7 flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-hidden min-h-[440px] max-h-[580px]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--primary)]" />
            <span className="font-display text-sm font-bold text-[var(--text-primary)]">
              AI Bike Doctor · {vehicle.brand} {vehicle.model}
            </span>
          </div>
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">Live AI Triage</span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border)] px-4 py-2.5 bg-[var(--surface-secondary)]">
          {PRESET_QUESTIONS.map((pq) => (
            <button
              key={pq.label}
              type="button"
              disabled={loading}
              onClick={() => void sendQuery(pq.label)}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--primary)] whitespace-nowrap shrink-0 min-h-[34px] disabled:opacity-50"
            >
              {pq.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.sender === 'rider' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  m.sender === 'rider'
                    ? 'bg-[var(--primary)] text-white'
                    : m.isError
                      ? 'bg-[var(--danger)]/10 border border-[var(--danger)]/35 text-[var(--danger)]'
                      : 'bg-[var(--surface-secondary)] border border-[var(--border)] text-[var(--text-primary)]'
                }`}
              >
                {m.imageAttached && (
                  <div className="mb-1.5 text-[11px] opacity-85">Attached photo: {m.imageAttached}</div>
                )}
                <p>{m.text}</p>
                {m.followUp && (
                  <p className="mt-2 pt-2 border-t border-[var(--border)] text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">Follow-up:</strong> {m.followUp}
                  </p>
                )}
                {m.severity && (
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
                    <span className="flex items-center gap-1 font-semibold text-[var(--warning)]">
                      <ShieldAlert className="w-3 h-3" /> {m.severity}
                    </span>
                    <span className="flex items-center gap-1 font-semibold text-[var(--success)]">
                      <Wrench className="w-3 h-3" /> {m.recommendedService}
                    </span>
                  </div>
                )}
                {m.disclaimer && (
                  <p className="mt-2 text-[10px] text-[var(--text-secondary)] italic">{m.disclaimer}</p>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--primary)]" />
              <span>Analyzing symptom with BIKE SOS AI...</span>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="px-4 py-2 text-xs text-[var(--danger)] bg-[var(--danger)]/10 border-t border-[var(--danger)]/20">
            {cameraError}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuery(input);
          }}
          className="flex items-center gap-2 border-t border-[var(--border)] bg-[var(--surface-secondary)] p-3"
        >
          <button
            type="button"
            disabled
            title="Voice input unavailable in browser preview"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] opacity-50 shrink-0"
          >
            <Mic className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleCameraTap()}
            title="Capture or attach photo"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] shrink-0 disabled:opacity-50"
          >
            <Camera className="w-4 h-4" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                handleWebFileSelected(file);
              }
            }}
          />

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe noise, starting, battery..."
            className="flex-1 h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex h-11 px-4 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] text-xs font-semibold text-white shrink-0 disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
};
