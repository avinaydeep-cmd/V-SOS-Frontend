import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bot, Loader2, Send, Sparkles } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { AdminAssistantApiResult, AdminOverviewAnalytics, apiClient } from '../../services/apiClient';

export const AdminOverviewCharts: React.FC<{ analytics: AdminOverviewAnalytics }> = ({ analytics }) => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const gridColor = isDark ? '#303844' : '#E5E7EB';
  const axisColor = isDark ? '#A9B0BA' : '#68717D';
  const tooltipBg = isDark ? '#1D232C' : '#FFFFFF';
  const tooltipText = isDark ? '#F5F6F8' : '#222831';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)]">
            SOS Requests vs Accepted Dispatches (7d)
          </h3>
          <span className="text-xs text-[var(--text-secondary)] shrink-0">UTC</span>
        </div>
        <div className="h-56 w-full">
          {analytics.sosTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.sosTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="day" stroke={axisColor} fontSize={11} />
                <YAxis stroke={axisColor} fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: gridColor,
                    color: tooltipText,
                    fontSize: '12px',
                    borderRadius: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="requests"
                  name="Requests"
                  stroke="#D92732"
                  fill="#D92732"
                  fillOpacity={0.16}
                />
                <Area
                  type="monotone"
                  dataKey="accepted"
                  name="Accepted dispatches"
                  stroke="#16845B"
                  fill="#16845B"
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-[var(--text-secondary)]">
              No SOS data available for this period.
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)]">
            Top SOS Areas (30d)
          </h3>
          <span className="text-xs text-[var(--text-secondary)]">Requests</span>
        </div>
        <div className="h-56 w-full">
          {analytics.demandZones.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.demandZones} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis type="number" stroke={axisColor} fontSize={11} allowDecimals={false} />
                <YAxis type="category" dataKey="area" stroke={axisColor} fontSize={11} width={82} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: gridColor,
                    color: tooltipText,
                    fontSize: '12px',
                    borderRadius: '12px',
                  }}
                />
                <Bar dataKey="requests" name="SOS requests" fill="#D92732" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-[var(--text-secondary)]">
              No SOS area data available for this period.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const SUGGESTED_QUERIES = [
  'Which Hyderabad areas have the highest SOS demand?',
  'How many SOS requests failed and need ₹50 refund?',
  'Which garages have repeated complaints?',
  'What is the current monthly recurring revenue?',
  'Which subscriptions are expiring soon?',
  'Which showrooms have the most bookings?',
];

export const AdminAIIntelligence: React.FC = () => {
  const [query, setQuery] = useState(SUGGESTED_QUERIES[0]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [answer, setAnswer] = useState<AdminAssistantApiResult | null>(null);

  const runQuery = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed || loading) return;
    setQuery(trimmed);
    setLoading(true);
    setErrorMsg(null);

    try {
      const { assistant } = await apiClient.queryAdminAssistant(trimmed);
      setAnswer(assistant);
    } catch (err) {
      setAnswer(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to query Admin AI Assistant. Check PostgreSQL and AI provider credentials.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex items-center gap-2.5">
        <Bot className="w-5 h-5 text-[var(--primary)] shrink-0" />
        <div>
          <h3 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)]">
            Admin AI Business Intelligence
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Live read-only operational analysis backed by PostgreSQL metrics.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED_QUERIES.map((sq) => (
          <button
            key={sq}
            type="button"
            disabled={loading}
            onClick={() => void runQuery(sq)}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] hover:border-[var(--primary)] text-left disabled:opacity-50"
          >
            {sq}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runQuery(query);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 text-xs text-[var(--text-primary)]"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-11 inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 text-xs font-bold text-white shrink-0 disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>Analyze</span>
        </button>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 p-3.5 text-xs text-[var(--danger)]"
        >
          {errorMsg}
        </div>
      )}

      {answer && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)]">Verified Operational Summary</span>
            <span className="font-mono-num text-[11px] font-semibold uppercase text-[var(--success)]">
              {answer.provider}
            </span>
          </div>
          <p className="text-[var(--text-primary)] leading-relaxed">{answer.summary}</p>
          {answer.recommendations.length > 0 && (
            <ul className="space-y-1.5 pt-2 border-t border-[var(--border)]">
              {answer.recommendations.map((rec, idx) => (
                <li key={idx} className="text-[var(--primary)] flex items-start gap-1.5 font-medium">
                  <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-[var(--text-secondary)] pt-1">{answer.readOnlyNote}</p>
        </div>
      )}
    </div>
  );
};
