import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Smartphone } from 'lucide-react';
import { LIVE_APP_URL } from '../lib/funnelTemplates';

interface PayoutSettings {
  provider: 'flutterwave' | 'paystack' | 'pesapal' | 'mtn_momo' | 'airtel_money';
  network: 'MTN MoMo' | 'Airtel Money' | 'M-Pesa' | 'Other';
  country: string;
  currency: string;
  accountName: string;
  mobileNumber: string;
  secondaryNetwork: 'MTN MoMo' | 'Airtel Money' | 'M-Pesa' | 'Other';
  secondaryMobileNumber: string;
  updatedAt: string | null;
  flutterwaveWebhookConfigured: boolean;
}

const DEFAULT_SETTINGS: PayoutSettings = {
  provider: 'flutterwave',
  network: 'Airtel Money',
  country: 'Uganda',
  currency: 'UGX',
  accountName: '',
  mobileNumber: '',
  secondaryNetwork: 'MTN MoMo',
  secondaryMobileNumber: '',
  updatedAt: null,
  flutterwaveWebhookConfigured: false,
};

const PROVIDERS = [
  {
    id: 'flutterwave' as const,
    label: 'Flutterwave',
    note: 'Supports MTN MoMo, Airtel Money & M-Pesa collections and direct Mobile Money payouts.',
  },
  {
    id: 'paystack' as const,
    label: 'Paystack',
    note: 'Owned by Stripe; supports Mobile Money in Ghana, Kenya, and expanding African markets.',
  },
  {
    id: 'pesapal' as const,
    label: 'Pesapal',
    note: 'East Africa gateway supporting MTN MoMo, Airtel Money, M-Pesa & bank settlements.',
  },
  {
    id: 'airtel_money' as const,
    label: 'Airtel Money (Direct)',
    note: 'Manual merchant/personal collection reference until a gateway API is connected.',
  },
  {
    id: 'mtn_momo' as const,
    label: 'MTN MoMo (Direct)',
    note: 'Manual merchant/personal collection reference until a gateway API is connected.',
  },
];

export function MobileMoneyPayoutPanel() {
  const [settings, setSettings] = useState<PayoutSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/payout-settings');
      if (!res.ok) return;
      const data = (await res.json()) as PayoutSettings;
      setSettings((prev) => ({ ...prev, ...data }));
    } catch {
      // Leave defaults if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const webhookUrl = `${LIVE_APP_URL}/api/webhooks/flutterwave`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/payout-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: settings.provider,
          network: settings.network,
          country: settings.country,
          currency: settings.currency,
          accountName: settings.accountName.trim(),
          mobileNumber: settings.mobileNumber.trim(),
          secondaryNetwork: settings.secondaryNetwork,
          secondaryMobileNumber: settings.secondaryMobileNumber.trim(),
        }),
      });
      const data = (await res.json()) as Partial<PayoutSettings> & { error?: string };
      if (!res.ok) {
        setFeedback({ ok: false, text: data.error || 'Could not save payout settings.' });
        return;
      }
      setSettings((prev) => ({ ...prev, ...data }));
      setFeedback({
        ok: true,
        text: 'Mobile Money payout destination saved. Remember to complete verification inside your chosen payout provider.',
      });
    } catch {
      setFeedback({ ok: false, text: 'Connection error while saving payout details.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      window.setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      setCopiedWebhook(false);
    }
  };

  const activeProvider = PROVIDERS.find((p) => p.id === settings.provider) || PROVIDERS[0];

  return (
    <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
      <div className="px-6 py-5 border-b border-[#ECEFF3] flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#1E3A5F]" />
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Mobile Money Payout Setup
            </h2>
          </div>
          <p className="text-xs text-[#6B7280] mt-1 max-w-[74ch] leading-relaxed">
            <strong>Important:</strong> Standard <strong>Stripe</strong> does not natively send direct payouts to MTN MoMo or Airtel Money in most African countries. Use a Mobile Money-enabled provider like <strong>Flutterwave</strong>, <strong>Paystack</strong>, or <strong>Pesapal</strong> instead. Never enter your Mobile Money PIN or API secret here.
          </p>
        </div>

        <span
          className={`text-xs font-medium ${
            settings.flutterwaveWebhookConfigured ? 'text-[#047857]' : 'text-[#B45309]'
          }`}
        >
          {settings.flutterwaveWebhookConfigured ? 'Flutterwave webhook ready' : 'Webhook awaiting secret'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#ECEFF3]">
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mm-provider" className="block text-xs font-medium text-[#374151] mb-1">
                Payout service
              </label>
              <select
                id="mm-provider"
                value={settings.provider}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    provider: e.target.value as PayoutSettings['provider'],
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] text-xs text-[#111827] focus:outline-none focus:border-[#1E3A5F]"
              >
                {PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="mm-network" className="block text-xs font-medium text-[#374151] mb-1">
                Mobile Money network
              </label>
              <select
                id="mm-network"
                value={settings.network}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    network: e.target.value as PayoutSettings['network'],
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] text-xs text-[#111827] focus:outline-none focus:border-[#1E3A5F]"
              >
                <option value="Airtel Money">Airtel Money</option>
                <option value="MTN MoMo">MTN MoMo</option>
                <option value="M-Pesa">M-Pesa</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mm-country" className="block text-xs font-medium text-[#374151] mb-1">
                Country
              </label>
              <input
                id="mm-country"
                type="text"
                value={settings.country}
                onChange={(e) => setSettings((prev) => ({ ...prev, country: e.target.value }))}
                placeholder="Uganda"
                className="w-full px-3 py-2 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] text-xs text-[#111827] focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="mm-currency" className="block text-xs font-medium text-[#374151] mb-1">
                Payout currency
              </label>
              <select
                id="mm-currency"
                value={settings.currency}
                onChange={(e) => setSettings((prev) => ({ ...prev, currency: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] text-xs text-[#111827] focus:outline-none focus:border-[#1E3A5F]"
              >
                <option value="UGX">UGX</option>
                <option value="KES">KES</option>
                <option value="GHS">GHS</option>
                <option value="RWF">RWF</option>
                <option value="TZS">TZS</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mm-name" className="block text-xs font-medium text-[#374151] mb-1">
                Registered account name
              </label>
              <input
                id="mm-name"
                type="text"
                required
                value={settings.accountName}
                onChange={(e) => setSettings((prev) => ({ ...prev, accountName: e.target.value }))}
                placeholder="Full name on Mobile Money"
                className="w-full px-3 py-2 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] text-xs text-[#111827] focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="mm-number" className="block text-xs font-medium text-[#374151] mb-1">
                Primary Mobile Money number
              </label>
              <input
                id="mm-number"
                type="tel"
                required
                value={settings.mobileNumber}
                onChange={(e) => setSettings((prev) => ({ ...prev, mobileNumber: e.target.value }))}
                placeholder="+256 7XX XXX XXX"
                className="w-full px-3 py-2 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] font-mono text-xs text-[#111827] focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mm-sec-network" className="block text-xs font-medium text-[#374151] mb-1">
                Backup network
              </label>
              <select
                id="mm-sec-network"
                value={settings.secondaryNetwork}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    secondaryNetwork: e.target.value as PayoutSettings['secondaryNetwork'],
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] text-xs text-[#111827] focus:outline-none focus:border-[#1E3A5F]"
              >
                <option value="MTN MoMo">MTN MoMo</option>
                <option value="Airtel Money">Airtel Money</option>
                <option value="M-Pesa">M-Pesa</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="mm-sec-number" className="block text-xs font-medium text-[#374151] mb-1">
                Backup Mobile Money number
              </label>
              <input
                id="mm-sec-number"
                type="tel"
                value={settings.secondaryMobileNumber}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, secondaryMobileNumber: e.target.value }))
                }
                placeholder="+256 7XX XXX XXX"
                className="w-full px-3 py-2 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] font-mono text-xs text-[#111827] focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving || loading}
              className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] disabled:opacity-55 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Payout Destination'}
            </button>
            {settings.updatedAt && (
              <span className="text-[11px] text-[#6B7280] font-mono">
                Last saved {settings.updatedAt.slice(0, 10)}
              </span>
            )}
          </div>

          {feedback && (
            <p
              className={`text-xs font-medium ${
                feedback.ok ? 'text-[#047857]' : 'text-[#B91C1C]'
              }`}
              role="status"
            >
              {feedback.text}
            </p>
          )}
        </form>

        <div className="p-6 space-y-4">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#111827]">
              How to receive earnings as Mobile Money
            </h3>
            <p className="text-xs text-[#4B5563] mt-1">{activeProvider.note}</p>
          </div>

          <ol className="space-y-1.5 text-xs text-[#4B5563] list-decimal list-inside leading-relaxed">
            <li>Create a merchant account on Flutterwave, Paystack, or Pesapal and complete KYC verification.</li>
            <li>Inside your provider dashboard, add your verified Mobile Money number or linked local bank account as your settlement destination.</li>
            <li>
              Paste the webhook URL below into your provider settings and save your webhook hash as{' '}
              <code className="font-mono text-[#111827]">FLUTTERWAVE_SECRET_HASH</code> in{' '}
              <strong>Settings → Secrets</strong>.
            </li>
            <li>Note: Saving your number here stores a payout record inside your workspace; actual transfers happen through your verified provider account.</li>
          </ol>

          <div className="space-y-1.5 pt-2 border-t border-[#ECEFF3]">
            <p className="text-[11px] font-medium text-[#6B7280]">
              Flutterwave Mobile Money webhook URL
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 min-w-0 truncate px-3 py-1.5 rounded-lg border border-[#E2E6EC] bg-[#FAFBFC] font-mono text-xs text-[#111827]">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyWebhook()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] bg-white text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] whitespace-nowrap cursor-pointer"
              >
                {copiedWebhook ? <Check className="w-3.5 h-3.5 text-[#047857]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
