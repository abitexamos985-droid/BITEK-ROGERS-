import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Loader2, Play, RefreshCw, Trash2 } from 'lucide-react';
import type {
  FulfillmentProvider,
  FulfillmentRecordView,
  FulfillmentSummaryResponse,
  IntegrationsStatusResponse,
  SandboxTestResponse,
  StripePaymentRecord,
} from '../types';
import { isSafeHttpUrl } from '../lib/storage';

interface FulfillmentPipelinePanelProps {
  customerEmails?: string[];
  onPaymentsSynced?: (payments: StripePaymentRecord[]) => void;
}

const PROVIDER_META: Record<
  FulfillmentProvider,
  { name: string; events: string; secretHint: string }
> = {
  stripe: {
    name: 'Stripe',
    events: 'checkout.session.completed',
    secretHint: 'STRIPE_WEBHOOK_SECRET',
  },
  lemonsqueezy: {
    name: 'Lemon Squeezy',
    events: 'order_created · subscription_created',
    secretHint: 'LEMON_SQUEEZY_WEBHOOK_SECRET',
  },
  paypal: {
    name: 'PayPal',
    events: 'PAYMENT.CAPTURE.COMPLETED · CHECKOUT.ORDER.APPROVED',
    secretHint: 'PAYPAL_WEBHOOK_ID + CLIENT_ID + CLIENT_SECRET',
  },
};

const EMAIL_STATUS_LABEL: Record<FulfillmentRecordView['emailStatus'], string> = {
  sent: 'Sent',
  preview_only: 'Dry-run verified',
  queued_no_provider: 'Awaiting email key',
  failed: 'Send failed',
};

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency || 'USD'} ${amount.toFixed(2)}`;
  }
}

export function FulfillmentPipelinePanel({
  customerEmails = [],
  onPaymentsSynced,
}: FulfillmentPipelinePanelProps) {
  const [summary, setSummary] = useState<FulfillmentSummaryResponse | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationsStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  // Sandbox runner state
  const [sandboxProvider, setSandboxProvider] = useState<FulfillmentProvider>('stripe');
  const [sandboxEmail, setSandboxEmail] = useState('sandbox.buyer@example.com');
  const [sandboxAmount, setSandboxAmount] = useState(49);
  const [runningTest, setRunningTest] = useState(false);
  const [testResult, setTestResult] = useState<SandboxTestResponse | null>(null);
  const [clearingSandbox, setClearingSandbox] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [fulRes, intRes, payRes] = await Promise.all([
        fetch('/api/fulfillment'),
        fetch('/api/integrations'),
        fetch('/api/payments'),
      ]);
      if (!fulRes.ok) {
        setError('Could not load fulfillment pipeline status from the server.');
        return;
      }
      const fulData = (await fulRes.json()) as FulfillmentSummaryResponse;
      setSummary(fulData);

      if (intRes.ok) {
        setIntegrations((await intRes.json()) as IntegrationsStatusResponse);
      }
      if (payRes.ok && onPaymentsSynced) {
        const payData = (await payRes.json()) as { payments?: StripePaymentRecord[] };
        if (Array.isArray(payData.payments) && payData.payments.length > 0) {
          onPaymentsSynced(payData.payments);
        }
      }
    } catch {
      setError('Connection error while checking fulfillment pipeline.');
    } finally {
      setLoading(false);
    }
  }, [onPaymentsSynced]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 2200);
    } catch {
      setCopiedKey('');
    }
  };

  const handleRunSandbox = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunningTest(true);
    setError('');
    setTestResult(null);
    try {
      const response = await fetch('/api/sandbox/test-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: sandboxProvider,
          customerEmail: sandboxEmail.trim(),
          customerName: 'Sandbox Buyer',
          amount: Number(sandboxAmount) || 49,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error || 'Could not run sandbox test.');
        return;
      }
      setTestResult(data as SandboxTestResponse);
      await loadData();
    } catch {
      setError('Connection error while running sandbox test.');
    } finally {
      setRunningTest(false);
    }
  };

  const handleClearSandbox = async () => {
    setClearingSandbox(true);
    setError('');
    try {
      await fetch('/api/sandbox/clear', { method: 'DELETE' });
      setTestResult(null);
      await loadData();
    } catch {
      setError('Could not clear sandbox records.');
    } finally {
      setClearingSandbox(false);
    }
  };

  const matchedCustomerCount = summary
    ? summary.records.filter(
        (r) =>
          r.mode === 'live' &&
          r.customerEmail.trim().length > 0 &&
          customerEmails.includes(r.customerEmail.trim().toLowerCase())
      ).length
    : 0;

  return (
    <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 border-b border-[#ECEFF3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-[#111827]">
            Payment-to-Fulfillment Pipeline
          </h2>
          <p className="text-xs text-[#6B7280] max-w-[70ch]">
            Configure Stripe, Lemon Squeezy, or PayPal webhooks, provision instant token-guarded access links, dispatch transactional receipts via Resend, and run end-to-end sandbox tests without affecting live revenue.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Live vs Sandbox Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-[#ECEFF3] divide-y lg:divide-y-0 lg:divide-x divide-[#ECEFF3] bg-[#FAFBFC]">
        <div className="px-6 py-4 space-y-0.5">
          <p className="text-xs text-[#6B7280]">Live Revenue (USD)</p>
          <p className="font-mono text-lg font-medium text-[#111827] tabular-nums">
            {formatMoney(summary?.totalLiveUsd ?? 0, 'USD')}
          </p>
        </div>
        <div className="px-6 py-4 space-y-0.5">
          <p className="text-xs text-[#6B7280]">Live Orders Provisioned</p>
          <p className="font-mono text-lg font-medium text-[#111827] tabular-nums">
            {summary?.liveCount ?? 0}
          </p>
        </div>
        <div className="px-6 py-4 space-y-0.5">
          <p className="text-xs text-[#6B7280]">Sandbox Test Runs</p>
          <p className="font-mono text-lg font-medium text-[#111827] tabular-nums">
            {summary?.sandboxCount ?? 0}
          </p>
        </div>
        <div className="px-6 py-4 space-y-0.5">
          <p className="text-xs text-[#6B7280]">Receipt Email (Resend)</p>
          <p
            className={`text-sm font-medium mt-0.5 ${
              summary?.emailConfigured ? 'text-[#047857]' : 'text-[#B45309]'
            }`}
          >
            {summary === null ? 'Checking...' : summary.emailConfigured ? 'Configured' : 'Needs Setup'}
          </p>
        </div>
      </div>

      {error && (
        <div className="px-6 py-3 bg-[#FEF2F2] border-b border-[#FECACA] text-xs font-medium text-[#991B1B]">
          {error}
        </div>
      )}

      {matchedCustomerCount > 0 && (
        <div className="px-6 py-3 bg-[#ECFDF5] border-b border-[#A7F3D0] text-xs font-medium text-[#065F46]">
          {matchedCustomerCount} live verified order{matchedCustomerCount === 1 ? '' : 's'} matched and promoted to Customer status in your pipeline.
        </div>
      )}

      {/* 1. Payment Gateway Webhooks */}
      <div className="px-6 py-5 border-b border-[#ECEFF3] space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-[#111827]">
            1. Payment Gateway Webhooks
          </h3>
          <span className="text-xs text-[#6B7280]">
            Add signing secrets in Settings → Secrets
          </span>
        </div>

        {(summary?.baseUrl?.includes('://ais-dev-') ||
          summary?.baseUrl?.includes('://ais-pre-')) && (
          <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E] space-y-1">
            <p className="font-medium">
              Publish your app before adding webhook URLs
            </p>
            <p>
              Both <code className="font-mono">ais-dev-</code> and unpublished{' '}
              <code className="font-mono">ais-pre-</code> links sit behind an AI Studio sign-in check, so Stripe, PayPal, Lemon Squeezy, and Flutterwave get redirected instead of reaching your server. Publish the app first (or deploy the backend to a public host), then paste <code className="font-mono">https://your-public-domain/api/webhooks/...</code> into each gateway dashboard (all gateways share the same ledger automatically).
            </p>
          </div>
        )}

        <div className="divide-y divide-[#ECEFF3] border border-[#E2E6EC] rounded-lg overflow-hidden">
          {(['stripe', 'lemonsqueezy', 'paypal'] as FulfillmentProvider[]).map((prov) => {
            const meta = PROVIDER_META[prov];
            const info = summary?.providers[prov];
            const url = info?.webhookUrl || '';
            return (
              <div
                key={prov}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white"
              >
                <div className="space-y-1 min-w-0 lg:w-64 shrink-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[#111827] text-sm">{meta.name}</span>
                    <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                    <span
                      className={`font-medium ${
                        info?.configured ? 'text-[#047857]' : 'text-[#B45309]'
                      }`}
                    >
                      {info?.configured ? 'Configured' : 'Needs Setup'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B7280] font-mono truncate">{meta.events}</p>
                  <p className="text-[11px] text-[#6B7280] truncate">{meta.secretHint}</p>
                </div>

                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <code className="flex-1 min-w-0 truncate px-3 py-1.5 rounded-md border border-[#E2E6EC] bg-[#FAFBFC] font-mono text-xs text-[#111827]">
                    {url || `/api/webhooks/${prov}`}
                  </code>
                  <button
                    type="button"
                    disabled={!url}
                    onClick={() => void handleCopy(url, prov)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D1D5DB] bg-white text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === prov ? (
                      <Check className="w-3.5 h-3.5 text-[#047857]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === prov ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2 & 3. Sandbox End-to-End Test Runner */}
      <div className="px-6 py-5 border-b border-[#ECEFF3] space-y-4 bg-[#FAFBFC]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#111827]">
              2. Sandbox End-to-End Test Runner
            </h3>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Verifies webhook signature matching, 192-bit access-token provisioning, duplicate replay protection, and receipt email readiness. Marked strictly as Sandbox.
            </p>
          </div>
          {summary && summary.sandboxCount > 0 && (
            <button
              type="button"
              onClick={() => void handleClearSandbox()}
              disabled={clearingSandbox}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D1D5DB] bg-white text-xs font-medium text-[#4B5563] hover:text-[#B91C1C] hover:border-[#FCA5A5] whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Sandbox Tests</span>
            </button>
          )}
        </div>

        <form onSubmit={handleRunSandbox} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <label className="md:col-span-3 block space-y-1">
            <span className="text-xs font-medium text-[#4B5563]">Gateway</span>
            <select
              value={sandboxProvider}
              onChange={(e) => setSandboxProvider(e.target.value as FulfillmentProvider)}
              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] bg-white text-sm focus:border-[#1E3A5F] focus:outline-none"
            >
              <option value="stripe">Stripe</option>
              <option value="lemonsqueezy">Lemon Squeezy</option>
              <option value="paypal">PayPal</option>
            </select>
          </label>
          <label className="md:col-span-4 block space-y-1">
            <span className="text-xs font-medium text-[#4B5563]">Test Buyer Email</span>
            <input
              type="email"
              required
              value={sandboxEmail}
              onChange={(e) => setSandboxEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] bg-white text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>
          <label className="md:col-span-2 block space-y-1">
            <span className="text-xs font-medium text-[#4B5563]">Amount ($)</span>
            <input
              type="number"
              min={1}
              max={100000}
              value={sandboxAmount}
              onChange={(e) => setSandboxAmount(Math.max(1, Number(e.target.value) || 49))}
              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] bg-white text-sm font-mono tabular-nums focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={runningTest}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {runningTest ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              <span>{runningTest ? 'Testing...' : 'Run Sandbox Test'}</span>
            </button>
          </div>
        </form>

        {testResult && (
          <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#065F46]">
                {testResult.ok
                  ? 'All 4 end-to-end checks passed'
                  : 'Sandbox test completed with warnings'}
              </p>
              <a
                href={testResult.record.accessPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] underline"
              >
                <span>Verify Provisioned Asset Link</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <ul className="space-y-1.5 text-xs text-[#065F46]">
              {testResult.checks.map((c) => (
                <li key={c.step} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    <strong>{c.step}:</strong> {c.detail}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* 3. Provisioned Entitlements & Receipt Ledger */}
      <div className="px-6 py-4 border-b border-[#ECEFF3] flex items-center justify-between gap-3">
        <h3 className="font-display text-sm font-semibold text-[#111827]">
          3. Provisioned Access & Receipt Log
        </h3>
        <span className="font-mono text-xs text-[#6B7280] tabular-nums">
          {summary?.records.length ?? 0} entries
        </span>
      </div>

      {!summary || summary.records.length === 0 ? (
        <div className="px-6 py-10 text-center space-y-1">
          <p className="text-sm font-medium text-[#111827]">No entitlements provisioned yet</p>
          <p className="text-xs text-[#6B7280] max-w-[56ch] mx-auto">
            Click <strong>Run Sandbox Test</strong> above to verify your webhook, access-token provisioning, and receipt flow right now — or connect live Stripe, Lemon Squeezy, or PayPal keys in Settings → Secrets.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAFBFC] border-b border-[#ECEFF3] text-xs text-[#6B7280]">
              <tr>
                <th className="px-6 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Mode / Gateway</th>
                <th className="px-4 py-3 font-medium">Buyer</th>
                <th className="px-4 py-3 font-medium">Receipt Email</th>
                <th className="px-4 py-3 font-medium text-right">Amount</th>
                <th className="px-6 py-3 font-medium text-right">Access Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEFF3]">
              {summary.records.map((rec) => (
                <tr key={rec.id} className="hover:bg-[#FAFBFC]">
                  <td className="px-6 py-3 font-mono text-xs tabular-nums text-[#4B5563] whitespace-nowrap">
                    {rec.createdAt.slice(0, 10)}
                  </td>
                  <td className="px-4 py-3 text-xs whitespace-nowrap">
                    <span className="font-medium text-[#111827]">
                      {PROVIDER_META[rec.provider].name}
                    </span>
                    <span aria-hidden="true" className="text-[#CBD5E1] mx-1.5">·</span>
                    <span className={rec.mode === 'live' ? 'text-[#047857]' : 'text-[#6B7280]'}>
                      {rec.mode === 'live' ? 'Live' : 'Sandbox'}
                    </span>
                  </td>
                  <td className="px-4 py-3 min-w-0">
                    <p className="text-sm font-medium text-[#111827] truncate">
                      {rec.customerEmail || 'No email'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4B5563] whitespace-nowrap">
                    {EMAIL_STATUS_LABEL[rec.emailStatus]}
                  </td>
                  <td className="px-4 py-3 font-mono text-sm font-medium text-[#111827] tabular-nums text-right whitespace-nowrap">
                    {formatMoney(rec.amount, rec.currency)}
                  </td>
                  <td className="px-6 py-3 text-right whitespace-nowrap">
                    <a
                      href={rec.accessPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs text-[#1E3A5F] hover:underline"
                    >
                      <span>{rec.tokenPreview}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Server Environment Checklist */}
      {integrations && (
        <div className="px-6 py-4 bg-[#FAFBFC] border-t border-[#ECEFF3] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#374151]">
              Server Environment Checklist (set secret values in Settings → Secrets)
            </p>
            {integrations.calComUrl && isSafeHttpUrl(integrations.calComUrl) && (
              <a
                href={integrations.calComUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline"
              >
                <span>Open Cal.com Link</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          {integrations.variables && integrations.variables.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-[#E2E6EC] bg-white">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAFBFC] border-b border-[#ECEFF3] text-[#6B7280]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Variable</th>
                    <th className="px-3 py-2.5 font-medium">Scope</th>
                    <th className="px-3 py-2.5 font-medium">Value</th>
                    <th className="px-4 py-2.5 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFF3]">
                  {integrations.variables.map((item) => (
                    <tr key={item.name} className="hover:bg-[#FAFBFC]">
                      <td className="px-4 py-2 font-mono text-[#111827] whitespace-nowrap">
                        {item.name}
                      </td>
                      <td className="px-3 py-2 text-[#6B7280] whitespace-nowrap">
                        {item.scope === 'secret' ? 'Secret' : 'Public'}
                      </td>
                      <td className="px-3 py-2 font-mono text-[#4B5563] max-w-[320px] truncate">
                        {item.scope === 'secret'
                          ? 'Hidden (server-only)'
                          : item.value || 'Not set'}
                      </td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            item.configured ? 'text-[#047857]' : 'text-[#B45309]'
                          }`}
                        >
                          {item.configured ? 'Configured' : 'Needs Setup'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
              {(
                [
                  { label: 'Gemini API', ok: integrations.geminiConfigured },
                  { label: 'Stripe Key', ok: integrations.stripeSecretConfigured },
                  { label: 'Stripe Hook', ok: integrations.stripeWebhookConfigured },
                  { label: 'Lemon Squeezy', ok: Boolean(integrations.lemonSqueezyConfigured) },
                  { label: 'PayPal Hook', ok: Boolean(integrations.paypalConfigured) },
                  { label: 'Resend Email', ok: Boolean(integrations.resendConfigured) },
                  { label: 'Cal.com User', ok: integrations.calComConfigured },
                ] as Array<{ label: string; ok: boolean }>
              ).map((item) => (
                <div key={item.label} className="space-y-0.5">
                  <p className="text-[#6B7280] truncate">{item.label}</p>
                  <p className={`font-medium ${item.ok ? 'text-[#047857]' : 'text-[#B45309]'}`}>
                    {item.ok ? 'Configured' : 'Needs Setup'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
