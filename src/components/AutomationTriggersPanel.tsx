import { useCallback, useEffect, useState } from 'react';
import { FastForward, Loader2, Play, RefreshCw, Trash2 } from 'lucide-react';
import type {
  AutomationTriggerRule,
  FollowUpJobStatus,
  TriggerEventKey,
  TriggersResponse,
} from '../types';

const STATUS_LABEL: Record<string, string> = {
  executed: 'Executed',
  skipped_disabled: 'Skipped (Paused)',
  queued_no_email: 'Logged (No Email Key)',
  failed: 'Failed',
};

const STATUS_COLOR: Record<string, string> = {
  executed: 'text-[#047857]',
  skipped_disabled: 'text-[#6B7280]',
  queued_no_email: 'text-[#B45309]',
  failed: 'text-[#B91C1C]',
};

const JOB_STATUS_LABEL: Record<FollowUpJobStatus, string> = {
  scheduled: 'Scheduled',
  sent: 'Sent',
  cancelled_paid: 'Cancelled (Paid)',
  queued_no_email: 'Needs Email Key',
  failed: 'Failed',
};

const JOB_STATUS_COLOR: Record<FollowUpJobStatus, string> = {
  scheduled: 'text-[#1E3A5F]',
  sent: 'text-[#047857]',
  cancelled_paid: 'text-[#6B7280]',
  queued_no_email: 'text-[#B45309]',
  failed: 'text-[#B91C1C]',
};

export function AutomationTriggersPanel() {
  const [data, setData] = useState<TriggersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [runningAutopilot, setRunningAutopilot] = useState(false);
  const [processingQueue, setProcessingQueue] = useState(false);
  const [notice, setNotice] = useState('');

  const loadTriggers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/triggers');
      if (!res.ok) throw new Error('Unable to load automation triggers.');
      const json = (await res.json()) as TriggersResponse;
      setData(json);
    } catch {
      setError('Could not load automation triggers from the server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTriggers();
  }, [loadTriggers]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? '' : prev));
    }, 3500);
  };

  const handleToggleRule = async (rule: AutomationTriggerRule) => {
    setBusyId(rule.id);
    setError('');
    try {
      const res = await fetch(`/api/triggers/${encodeURIComponent(rule.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !rule.enabled }),
      });
      if (!res.ok) throw new Error('Update failed.');
      await loadTriggers();
      showNotice(`${rule.name} ${!rule.enabled ? 'activated' : 'paused'}.`);
    } catch {
      setError('Could not update trigger status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelayBlur = async (rule: AutomationTriggerRule, nextDelay: string) => {
    const trimmed = nextDelay.trim();
    if (!trimmed || trimmed === rule.delayLabel) return;
    setBusyId(rule.id);
    setError('');
    try {
      const res = await fetch(`/api/triggers/${encodeURIComponent(rule.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delayLabel: trimmed }),
      });
      if (!res.ok) throw new Error('Update failed.');
      await loadTriggers();
      showNotice(`Updated timing for "${rule.name}".`);
    } catch {
      setError('Could not save trigger timing.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTestFire = async (eventKey: TriggerEventKey, ruleName: string) => {
    setBusyId(eventKey);
    setError('');
    try {
      const res = await fetch('/api/triggers/fire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventKey,
          mode: 'test',
          target: 'test.prospect@example.com',
          detail: `Manual trigger test for ${ruleName}`,
        }),
      });
      if (!res.ok) throw new Error('Test failed.');
      await loadTriggers();
      showNotice(`Test fired: ${eventKey}`);
    } catch {
      setError('Could not execute test trigger.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClearLogs = async () => {
    setClearing(true);
    setError('');
    try {
      const res = await fetch('/api/triggers/logs', { method: 'DELETE' });
      if (!res.ok) throw new Error('Clear failed.');
      await loadTriggers();
      showNotice('Trigger execution log cleared.');
    } catch {
      setError('Could not clear execution log.');
    } finally {
      setClearing(false);
    }
  };

  const handleRunAutopilot = async () => {
    setRunningAutopilot(true);
    setError('');
    try {
      const res = await fetch('/api/triggers/simulate-autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'autopilot.buyer@example.com' }),
      });
      if (!res.ok) throw new Error('Simulation failed.');
      const result = (await res.json()) as {
        queuedSteps: number;
        cancelledSalesSteps: number;
      };
      await loadTriggers();
      showNotice(
        `Full sales autopilot ran: queued ${result.queuedSteps} drip emails, auto-cancelled ${result.cancelledSalesSteps} after purchase, and scheduled Day-30 retention.`
      );
    } catch {
      setError('Could not run sales autopilot simulation.');
    } finally {
      setRunningAutopilot(false);
    }
  };

  const handleProcessQueue = async () => {
    setProcessingQueue(true);
    setError('');
    try {
      const res = await fetch('/api/triggers/process-queue', { method: 'POST' });
      if (!res.ok) throw new Error('Processing failed.');
      const result = (await res.json()) as {
        processed: number;
        sent: number;
        queuedNoEmail: number;
      };
      await loadTriggers();
      showNotice(
        result.processed === 0
          ? 'No scheduled follow-up jobs are due right now.'
          : `Processed ${result.processed} due job(s): ${result.sent} sent, ${result.queuedNoEmail} waiting for email keys.`
      );
    } catch {
      setError('Could not process due follow-up queue.');
    } finally {
      setProcessingQueue(false);
    }
  };

  const handleClearQueue = async () => {
    setClearing(true);
    setError('');
    try {
      const res = await fetch('/api/triggers/queue', { method: 'DELETE' });
      if (!res.ok) throw new Error('Clear failed.');
      await loadTriggers();
      showNotice('Scheduled follow-up queue cleared.');
    } catch {
      setError('Could not clear follow-up queue.');
    } finally {
      setClearing(false);
    }
  };

  const activeCount = data ? data.rules.filter((r) => r.enabled).length : 0;
  const totalRuns = data ? data.rules.reduce((sum, r) => sum + r.runCount, 0) : 0;
  const queuedJobs = data?.queue || [];
  const scheduledCount = queuedJobs.filter((j) => j.status === 'scheduled').length;

  return (
    <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
      <div className="px-6 py-5 border-b border-[#ECEFF3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-[#111827]">
            Live Automation Triggers
          </h2>
          <p className="text-xs text-[#6B7280] max-w-[68ch]">
            Toggle each event rule on or off, adjust timing, and fire real test triggers. Lead signups, surveys, bookings, and verified payments trigger these automatically and log every execution below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void handleRunAutopilot()}
            disabled={runningAutopilot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            {runningAutopilot ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FastForward className="w-3.5 h-3.5" />
            )}
            <span>{runningAutopilot ? 'Running...' : 'Run Full Sales Autopilot'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadTriggers()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 border-b border-[#ECEFF3] divide-x divide-[#ECEFF3] bg-[#FAFBFC]">
        <div className="px-6 py-3.5 space-y-0.5">
          <p className="text-xs text-[#6B7280]">Active Triggers</p>
          <p className="font-mono text-lg font-medium text-[#111827] tabular-nums">
            {activeCount}/{data?.rules.length ?? 6}
          </p>
        </div>
        <div className="px-6 py-3.5 space-y-0.5">
          <p className="text-xs text-[#6B7280]">Total Executions</p>
          <p className="font-mono text-lg font-medium text-[#111827] tabular-nums">
            {totalRuns}
          </p>
        </div>
        <div className="px-6 py-3.5 space-y-0.5">
          <p className="text-xs text-[#6B7280]">Auto-Email (Resend)</p>
          <p
            className={`text-sm font-medium mt-0.5 ${
              data?.emailConfigured ? 'text-[#047857]' : 'text-[#B45309]'
            }`}
          >
            {data === null ? 'Checking...' : data.emailConfigured ? 'Ready' : 'Needs Setup'}
          </p>
        </div>
      </div>

      {notice && (
        <div className="px-6 py-2.5 bg-[#ECFDF5] border-b border-[#A7F3D0] text-xs font-medium text-[#065F46]">
          {notice}
        </div>
      )}

      {error && (
        <div className="px-6 py-2.5 bg-[#FEF2F2] border-b border-[#FECACA] text-xs font-medium text-[#991B1B]">
          {error}
        </div>
      )}

      {/* Trigger Rules */}
      <div className="overflow-x-auto border-b border-[#ECEFF3]">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="border-b border-[#ECEFF3] bg-[#FAFBFC] text-xs font-medium text-[#6B7280]">
              <th className="py-3 px-6">Event / Rule</th>
              <th className="py-3 px-4">Timing</th>
              <th className="py-3 px-4">Automated Action</th>
              <th className="py-3 px-4 text-right">Runs</th>
              <th className="py-3 px-4">State</th>
              <th className="py-3 px-6 text-right">Test</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFF3] text-xs">
            {(data?.rules || []).map((rule) => (
              <tr key={rule.id} className="hover:bg-[#FAFBFC]">
                <td className="py-3.5 px-6 align-top">
                  <p className="text-sm font-medium text-[#111827]">{rule.name}</p>
                  <p className="font-mono text-[11px] text-[#6B7280] mt-0.5">
                    {rule.eventKey} · {rule.channel}
                  </p>
                </td>
                <td className="py-3.5 px-4 align-top">
                  <input
                    key={`${rule.id}-${rule.delayLabel}`}
                    type="text"
                    defaultValue={rule.delayLabel}
                    maxLength={60}
                    aria-label={`Timing for ${rule.name}`}
                    onBlur={(e) => void handleDelayBlur(rule, e.target.value)}
                    className="w-40 px-2.5 py-1.5 rounded-md border border-[#D8DDE6] bg-white text-xs text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                  />
                </td>
                <td className="py-3.5 px-4 text-[#4B5563] align-top max-w-[260px] leading-relaxed">
                  {rule.actionSummary}
                </td>
                <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums text-[#111827] whitespace-nowrap">
                  {rule.runCount}
                  {rule.lastFiredAt && (
                    <span className="block text-[10px] text-[#6B7280]">
                      {rule.lastFiredAt.slice(0, 10)}
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-4 align-top whitespace-nowrap">
                  <button
                    type="button"
                    disabled={busyId === rule.id}
                    onClick={() => void handleToggleRule(rule)}
                    className={`px-3 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                      rule.enabled
                        ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                        : 'border-[#E2E6EC] bg-white text-[#6B7280]'
                    }`}
                  >
                    {rule.enabled ? 'Active' : 'Paused'}
                  </button>
                </td>
                <td className="py-3.5 px-6 align-top text-right whitespace-nowrap">
                  <button
                    type="button"
                    disabled={busyId === rule.eventKey}
                    onClick={() => void handleTestFire(rule.eventKey, rule.name)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D1D5DB] bg-white text-xs font-medium text-[#1E3A5F] hover:bg-[#F3F4F6] disabled:opacity-50 cursor-pointer"
                  >
                    {busyId === rule.eventKey ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Play className="w-3 h-3" />
                    )}
                    <span>Fire Test</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Scheduled Follow-Up Queue */}
      <div className="px-6 py-3.5 border-b border-[#ECEFF3] flex flex-wrap items-center justify-between gap-2 bg-[#FAFBFC]">
        <h3 className="font-display text-xs font-semibold text-[#111827]">
          Scheduled Follow-Up Queue ({scheduledCount} scheduled · {queuedJobs.length} total)
        </h3>
        <div className="flex items-center gap-3">
          {scheduledCount > 0 && (
            <button
              type="button"
              disabled={processingQueue}
              onClick={() => void handleProcessQueue()}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer disabled:opacity-50"
            >
              {processingQueue ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Play className="w-3 h-3" />
              )}
              <span>Run Due Now</span>
            </button>
          )}
          {queuedJobs.length > 0 && (
            <button
              type="button"
              disabled={clearing}
              onClick={() => void handleClearQueue()}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#B91C1C] cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear Queue</span>
            </button>
          )}
        </div>
      </div>

      {queuedJobs.length === 0 ? (
        <div className="px-6 py-6 text-center text-xs text-[#6B7280] border-b border-[#ECEFF3]">
          No follow-ups queued yet. Capture a live lead or click <strong>Run Full Sales Autopilot</strong> to see automatic Day 0–Day 30 scheduling and paid-buyer suppression in action.
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[260px] overflow-y-auto border-b border-[#ECEFF3]">
          <table className="w-full text-xs text-left">
            <tbody className="divide-y divide-[#ECEFF3]">
              {queuedJobs.slice(0, 30).map((job) => (
                <tr key={job.id} className="hover:bg-[#FAFBFC]">
                  <td className="px-6 py-2.5 font-mono text-[11px] font-medium text-[#111827] whitespace-nowrap">
                    {job.stepLabel}
                  </td>
                  <td className="px-3 py-2.5 text-[#374151] whitespace-nowrap">
                    {job.recipient}
                  </td>
                  <td className="px-3 py-2.5 text-[#4B5563] max-w-[280px] truncate">
                    {job.subject}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-[#6B7280] tabular-nums whitespace-nowrap">
                    Due {job.dueAt.slice(0, 10)}
                  </td>
                  <td
                    className={`px-6 py-2.5 font-medium text-right whitespace-nowrap ${
                      JOB_STATUS_COLOR[job.status] || 'text-[#374151]'
                    }`}
                  >
                    {JOB_STATUS_LABEL[job.status] || job.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Recent Trigger Log */}
      <div className="px-6 py-3.5 border-b border-[#ECEFF3] flex items-center justify-between gap-2 bg-[#FAFBFC]">
        <h3 className="font-display text-xs font-semibold text-[#111827]">
          Recent Trigger Execution Log
        </h3>
        {(data?.logs.length ?? 0) > 0 && (
          <button
            type="button"
            disabled={clearing}
            onClick={() => void handleClearLogs()}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#B91C1C] cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear Log</span>
          </button>
        )}
      </div>

      {!data || data.logs.length === 0 ? (
        <div className="px-6 py-8 text-center text-xs text-[#6B7280]">
          No trigger executions yet. Click <strong>Fire Test</strong> on any rule above, capture a lead, or run a payment sandbox test to watch triggers fire automatically.
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
          <table className="w-full text-xs text-left">
            <tbody className="divide-y divide-[#ECEFF3]">
              {data.logs.slice(0, 25).map((log) => (
                <tr key={log.id} className="hover:bg-[#FAFBFC]">
                  <td className="px-6 py-2.5 font-mono text-[11px] text-[#6B7280] tabular-nums whitespace-nowrap">
                    {log.createdAt.slice(0, 16).replace('T', ' ')}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-[#111827] whitespace-nowrap">
                    {log.eventKey}
                  </td>
                  <td className="px-3 py-2.5 text-[#6B7280] whitespace-nowrap">
                    {log.mode === 'test' ? 'Test' : 'Live'}
                  </td>
                  <td className="px-3 py-2.5 text-[#374151] max-w-[360px] truncate">
                    {log.detail}
                  </td>
                  <td className={`px-6 py-2.5 font-medium text-right whitespace-nowrap ${STATUS_COLOR[log.status] || 'text-[#374151]'}`}>
                    {STATUS_LABEL[log.status] || log.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
