import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Loader2, Mail, Send } from 'lucide-react';
import type { FulfillmentProvider, IntegrationsStatusResponse } from '../types';
import { LIVE_APP_URL } from '../lib/funnelTemplates';

interface GatewayGuide {
  id: FulfillmentProvider;
  label: string;
  secrets: string[];
  events: string;
  steps: string[];
}

const GATEWAY_GUIDES: GatewayGuide[] = [
  {
    id: 'paypal',
    label: 'PayPal',
    secrets: ['PAYPAL_MODE', 'PAYPAL_WEBHOOK_ID', 'PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET'],
    events: 'PAYMENT.CAPTURE.COMPLETED, CHECKOUT.ORDER.APPROVED',
    steps: [
      'Open PayPal Developer Dashboard → Apps & Credentials and create or open a REST app.',
      'Under Webhooks, add the public webhook URL below and subscribe to both events listed.',
      'Copy the Webhook ID, Client ID, and Secret into Settings → Secrets (start with PAYPAL_MODE = sandbox, then switch to live).',
    ],
  },
  {
    id: 'stripe',
    label: 'Stripe',
    secrets: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
    events: 'checkout.session.completed',
    steps: [
      'Open Stripe Dashboard → Developers → Webhooks and click Add endpoint.',
      'Paste the public webhook URL below and select checkout.session.completed.',
      'Copy the Signing Secret (whsec_...) and your Secret Key into Settings → Secrets.',
    ],
  },
  {
    id: 'lemonsqueezy',
    label: 'Lemon Squeezy',
    secrets: ['LEMON_SQUEEZY_WEBHOOK_SECRET'],
    events: 'order_created',
    steps: [
      'Open Lemon Squeezy → Settings → Webhooks and create a new webhook.',
      'Paste the public webhook URL below and check the order_created event.',
      'Choose a signing secret and save it as LEMON_SQUEEZY_WEBHOOK_SECRET in Settings → Secrets.',
    ],
  },
];

export function EmailAndGatewaySetupPanel() {
  const [integrations, setIntegrations] = useState<IntegrationsStatusResponse | null>(null);
  const [selectedGateway, setSelectedGateway] = useState<FulfillmentProvider>('paypal');
  const [testEmail, setTestEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/integrations');
      if (!res.ok) return;
      const data = (await res.json()) as IntegrationsStatusResponse;
      setIntegrations(data);
    } catch {
      // Leave status unknown if offline
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const guide = GATEWAY_GUIDES.find((g) => g.id === selectedGateway) || GATEWAY_GUIDES[0];
  const publicWebhookUrl = `${LIVE_APP_URL}/api/webhooks/${guide.id}`;

  const gatewayConfigured =
    guide.id === 'paypal'
      ? Boolean(integrations?.paypalConfigured)
      : guide.id === 'stripe'
        ? Boolean(integrations?.stripeWebhookConfigured && integrations?.stripeSecretConfigured)
        : Boolean(integrations?.lemonSqueezyConfigured);

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(publicWebhookUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTest(true);
    setEmailFeedback(null);
    try {
      const res = await fetch('/api/email/send-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: testEmail.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        setEmailFeedback({
          ok: false,
          text: data.error || 'Could not send test email yet.',
        });
        return;
      }
      setEmailFeedback({
        ok: true,
        text: data.message || `Test email sent to ${testEmail.trim()}.`,
      });
    } catch {
      setEmailFeedback({ ok: false, text: 'Connection error while sending test email.' });
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
      <div className="px-6 py-5 border-b border-[#ECEFF3]">
        <h2 className="font-display text-lg font-semibold text-[#111827]">
          Email Marketing & Payment Gateway Setup
        </h2>
        <p className="text-xs text-[#6B7280] mt-1 max-w-[70ch]">
          Connect Resend for automatic welcome emails, reminders, and receipts, then connect your preferred payment gateway. Add all private keys in <strong>Settings → Secrets</strong> (never pasted into the browser).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#ECEFF3]">
        {/* Left: Email Marketing (Resend) */}
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#1E3A5F]" />
              <h3 className="font-display text-sm font-semibold text-[#111827]">
                1. Email Marketing (Resend)
              </h3>
            </div>
            <span
              className={`text-xs font-medium ${
                integrations?.resendConfigured ? 'text-[#047857]' : 'text-[#B45309]'
              }`}
            >
              {integrations === null
                ? 'Checking...'
                : integrations.resendConfigured
                  ? 'Configured'
                  : 'Needs Setup'}
            </span>
          </div>

          <ol className="space-y-1.5 text-xs text-[#4B5563] list-decimal list-inside leading-relaxed">
            <li>Create a free account at Resend and verify your sender email or domain.</li>
            <li>
              Add <code className="font-mono text-[#111827]">RESEND_API_KEY</code> and{' '}
              <code className="font-mono text-[#111827]">RESEND_FROM_EMAIL</code> in{' '}
              <strong>Settings → Secrets</strong>.
            </li>
            <li>Send a quick test email below to confirm live delivery works.</li>
          </ol>

          <form onSubmit={handleSendTestEmail} className="pt-2 space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="you@yourdomain.com"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] text-xs text-[#111827] focus:outline-none focus:border-[#1E3A5F]"
              />
              <button
                type="submit"
                disabled={sendingTest || !testEmail.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] disabled:opacity-55 whitespace-nowrap cursor-pointer"
              >
                {sendingTest ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{sendingTest ? 'Sending...' : 'Send Test Email'}</span>
              </button>
            </div>
            {emailFeedback && (
              <p
                className={`text-xs font-medium ${
                  emailFeedback.ok ? 'text-[#047857]' : 'text-[#B45309]'
                }`}
              >
                {emailFeedback.text}
              </p>
            )}
          </form>
        </div>

        {/* Right: Payment Gateway Setup */}
        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#111827]">
              2. Payment Gateway Webhook
            </h3>
            <span
              className={`text-xs font-medium ${
                gatewayConfigured ? 'text-[#047857]' : 'text-[#B45309]'
              }`}
            >
              {integrations === null
                ? 'Checking...'
                : gatewayConfigured
                  ? 'Configured'
                  : 'Needs Setup'}
            </span>
          </div>

          <div
            role="group"
            aria-label="Choose payment gateway"
            className="inline-flex items-center p-1 rounded-lg bg-[#ECEFF3]"
          >
            {GATEWAY_GUIDES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setSelectedGateway(g.id);
                  setCopiedUrl(false);
                }}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedGateway === g.id
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-[#6B7280]">
              Public webhook URL (paste into {guide.label})
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 min-w-0 truncate px-3 py-1.5 rounded-lg border border-[#E2E6EC] bg-[#FAFBFC] font-mono text-xs text-[#111827]">
                {publicWebhookUrl}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyWebhook()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] bg-white text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] whitespace-nowrap cursor-pointer"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#047857]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#6B7280] font-mono">
              Events: {guide.events}
            </p>
          </div>

          <ol className="space-y-1.5 text-xs text-[#4B5563] list-decimal list-inside leading-relaxed">
            {guide.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          <p className="text-[11px] text-[#6B7280] pt-1 border-t border-[#ECEFF3]">
            Required secret names:{' '}
            <span className="font-mono text-[#111827]">{guide.secrets.join(', ')}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
