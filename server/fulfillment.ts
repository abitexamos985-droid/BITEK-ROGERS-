import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', '.data');
const LEDGER_FILE = path.resolve(DATA_DIR, 'fulfillment_ledger.json');
const MAX_RECORDS = 300;
const STRIPE_TOLERANCE_SECONDS = 300;

export type PaymentProvider = 'stripe' | 'lemonsqueezy' | 'paypal';
export type PaymentMode = 'live' | 'sandbox';
export type EmailDeliveryStatus = 'sent' | 'preview_only' | 'queued_no_provider' | 'failed';

export interface FulfillmentRecord {
  id: string;
  provider: PaymentProvider;
  mode: PaymentMode;
  eventId: string;
  eventType: string;
  customerEmail: string;
  customerName: string;
  amount: number;
  currency: string;
  accessToken: string;
  assetName: string;
  emailStatus: EmailDeliveryStatus;
  emailNote: string;
  createdAt: string;
}

export interface SandboxCheckResult {
  step: string;
  passed: boolean;
  detail: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function loadFulfillmentLedger(): FulfillmentRecord[] {
  try {
    if (!LEDGER_FILE.startsWith(DATA_DIR + path.sep)) return [];
    if (!fs.existsSync(LEDGER_FILE)) return [];
    const raw = fs.readFileSync(LEDGER_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECORDS) : [];
  } catch {
    return [];
  }
}

export function saveFulfillmentLedger(records: FulfillmentRecord[]): void {
  if (!LEDGER_FILE.startsWith(DATA_DIR + path.sep)) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${LEDGER_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(records.slice(0, MAX_RECORDS), null, 2), 'utf8');
  fs.renameSync(tmpPath, LEDGER_FILE);
}

export function verifyStripeWebhookSignature(
  rawBody: Buffer,
  sigHeader: string,
  secret: string
): boolean {
  if (!sigHeader || !secret) return false;
  const parts = sigHeader.split(',').map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith('t='));
  const signatures = parts
    .filter((p) => p.startsWith('v1='))
    .map((p) => p.slice(3).trim())
    .filter((s) => /^[a-f0-9]{64}$/i.test(s));

  if (!timestampPart || signatures.length === 0) return false;

  const timestamp = Number.parseInt(timestampPart.slice(2), 10);
  if (!Number.isFinite(timestamp)) return false;

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - timestamp) > STRIPE_TOLERANCE_SECONDS) {
    return false;
  }

  const signedPayload = Buffer.concat([Buffer.from(`${timestamp}.`, 'utf8'), rawBody]);
  const expectedHex = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');

  return signatures.some((sigHex) => {
    const candidateBuf = Buffer.from(sigHex, 'hex');
    if (candidateBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(candidateBuf, expectedBuf);
  });
}

export function verifyLemonSqueezySignature(
  rawBody: Buffer,
  sigHeader: string,
  secret: string
): boolean {
  if (!sigHeader || !secret) return false;
  const cleaned = sigHeader.trim();
  if (!/^[a-f0-9]{64}$/i.test(cleaned)) return false;
  const expectedHex = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const candidateBuf = Buffer.from(cleaned, 'hex');
  if (expectedBuf.length !== candidateBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}

export function getPayPalConfig(): {
  configured: boolean;
  webhookId: string;
  clientId: string;
  clientSecret: string;
  baseUrl: string;
} {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID?.trim() || '';
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim() || '';
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim() || '';
  const mode = process.env.PAYPAL_MODE?.trim().toLowerCase() === 'live' ? 'live' : 'sandbox';
  const baseUrl =
    mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  return {
    configured: Boolean(webhookId && clientId && clientSecret),
    webhookId,
    clientId,
    clientSecret,
    baseUrl,
  };
}

export async function verifyPayPalWebhookSignature(params: {
  authAlgo: string;
  certUrl: string;
  transmissionId: string;
  transmissionSig: string;
  transmissionTime: string;
  webhookEvent: Record<string, unknown>;
}): Promise<boolean> {
  const cfg = getPayPalConfig();
  if (!cfg.configured) return false;
  if (
    !params.authAlgo ||
    !params.certUrl ||
    !params.transmissionId ||
    !params.transmissionSig ||
    !params.transmissionTime
  ) {
    return false;
  }

  // Allowlist PayPal certificate host pattern before sending to PayPal's verify endpoint.
  try {
    const certParsed = new URL(params.certUrl);
    if (certParsed.protocol !== 'https:' || !certParsed.hostname.endsWith('.paypal.com')) {
      return false;
    }
  } catch {
    return false;
  }

  try {
    const basicAuth = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
    const tokenRes = await fetch(`${cfg.baseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });
    if (!tokenRes.ok) return false;
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) return false;

    const verifyRes = await fetch(`${cfg.baseUrl}/v1/notifications/verify-webhook-signature`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        auth_algo: params.authAlgo,
        cert_url: params.certUrl,
        transmission_id: params.transmissionId,
        transmission_sig: params.transmissionSig,
        transmission_time: params.transmissionTime,
        webhook_id: cfg.webhookId,
        webhook_event: params.webhookEvent,
      }),
    });
    if (!verifyRes.ok) return false;
    const verifyData = (await verifyRes.json()) as { verification_status?: string };
    return verifyData.verification_status === 'SUCCESS';
  } catch {
    return false;
  }
}

export function getPublicAppBaseUrl(fallbackHost?: string): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return configured.replace(/\/+$/, '');
      }
    } catch {
      // Fallback below
    }
  }
  if (fallbackHost && /^[a-z0-9.:-]+$/i.test(fallbackHost)) {
    const proto = fallbackHost.includes('localhost') || fallbackHost.startsWith('127.') ? 'http' : 'https';
    return `${proto}://${fallbackHost}`;
  }
  return 'http://localhost:3000';
}

export async function sendTransactionalReceiptEmail(params: {
  record: FulfillmentRecord;
  baseUrl: string;
  forcePreview?: boolean;
}): Promise<{ status: EmailDeliveryStatus; note: string }> {
  const { record, baseUrl, forcePreview } = params;
  if (forcePreview) {
    return {
      status: 'preview_only',
      note: 'Sandbox dry-run verified receipt template without sending an external email.',
    };
  }

  const resendKey = process.env.RESEND_API_KEY?.trim() || '';
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || '';
  if (!resendKey || !fromEmail) {
    return {
      status: 'queued_no_provider',
      note: 'Set RESEND_API_KEY and RESEND_FROM_EMAIL in Settings > Secrets to dispatch receipts automatically.',
    };
  }

  if (!record.customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.customerEmail)) {
    return {
      status: 'failed',
      note: 'No valid customer email address was provided by the payment event.',
    };
  }

  const accessUrl = `${baseUrl}/api/access/${record.accessToken}`;
  const formattedAmount = `${record.currency} ${record.amount.toFixed(2)}`;
  const providerLabel =
    record.provider === 'lemonsqueezy'
      ? 'Lemon Squeezy'
      : record.provider === 'paypal'
        ? 'PayPal'
        : 'Stripe';
  const greetingName = record.customerName || 'there';

  const textBody = [
    `Hi ${greetingName},`,
    '',
    `Your payment of ${formattedAmount} via ${providerLabel} is confirmed.`,
    `Order Reference: ${record.eventId}`,
    `Digital Asset: ${record.assetName}`,
    '',
    `Access your fulfillment package anytime here:`,
    accessUrl,
    '',
    'Thank you for your order.',
    '— Apex Funnel · Rogers & JARVIS Workspace',
  ].join('\n');

  const htmlBody = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;color:#111827;line-height:1.6;">
      <h2 style="font-size:20px;margin-bottom:8px;">Payment Confirmed</h2>
      <p>Hi ${escapeHtml(greetingName)},</p>
      <p>Your payment of <strong>${escapeHtml(formattedAmount)}</strong> via ${escapeHtml(providerLabel)} is confirmed.</p>
      <p style="font-size:13px;color:#4b5563;">
        Reference: ${escapeHtml(record.eventId)}<br />
        Included Asset: ${escapeHtml(record.assetName)}
      </p>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(accessUrl)}" style="display:inline-block;background:#1e3a5f;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;font-size:14px;">
          Access Your Assets
        </a>
      </p>
      <p style="font-size:12px;color:#6b7280;">If the button does not open, copy this link: ${escapeHtml(accessUrl)}</p>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [record.customerEmail],
        subject: `Receipt & Access Link — ${record.assetName}`,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (!res.ok) {
      return {
        status: 'failed',
        note: `Email provider returned status ${res.status}. Verify RESEND_API_KEY and verified sender domain.`,
      };
    }
    return {
      status: 'sent',
      note: `Receipt and access link dispatched to ${record.customerEmail}.`,
    };
  } catch {
    return {
      status: 'failed',
      note: 'Could not reach transactional email provider.',
    };
  }
}

export function buildPublicRecordView(record: FulfillmentRecord, baseUrl: string) {
  return {
    id: record.id,
    provider: record.provider,
    mode: record.mode,
    eventId: record.eventId,
    eventType: record.eventType,
    customerEmail: record.customerEmail,
    customerName: record.customerName,
    amount: record.amount,
    currency: record.currency,
    assetName: record.assetName,
    emailStatus: record.emailStatus,
    emailNote: record.emailNote,
    tokenPreview: `${record.accessToken.slice(0, 6)}...${record.accessToken.slice(-4)}`,
    accessPath: `/api/access/${record.accessToken}`,
    accessUrl: `${baseUrl}/api/access/${record.accessToken}`,
    createdAt: record.createdAt,
  };
}

export async function provisionAndNotify(params: {
  ledger: FulfillmentRecord[];
  provider: PaymentProvider;
  mode: PaymentMode;
  eventId: string;
  eventType: string;
  customerEmail: string;
  customerName: string;
  amount: number;
  currency: string;
  assetName?: string;
  baseUrl: string;
  forcePreviewEmail?: boolean;
}): Promise<{ duplicate: boolean; record: FulfillmentRecord }> {
  const existing = params.ledger.find(
    (r) => r.provider === params.provider && r.eventId === params.eventId
  );
  if (existing) {
    return { duplicate: true, record: existing };
  }

  const record: FulfillmentRecord = {
    id: `ent-${crypto.randomUUID().slice(0, 8)}`,
    provider: params.provider,
    mode: params.mode,
    eventId: params.eventId.trim().slice(0, 120),
    eventType: params.eventType.trim().slice(0, 100),
    customerEmail: params.customerEmail.trim().slice(0, 160),
    customerName: params.customerName.trim().slice(0, 120),
    amount: Math.round(Math.max(0, Number.isFinite(params.amount) ? params.amount : 0) * 100) / 100,
    currency: /^[a-z]{3}$/i.test(params.currency.trim())
      ? params.currency.trim().toUpperCase()
      : 'USD',
    accessToken: crypto.randomBytes(24).toString('hex'),
    assetName: params.assetName?.trim().slice(0, 120) || 'Apex Funnel Launch Kit',
    emailStatus: 'queued_no_provider',
    emailNote: '',
    createdAt: new Date().toISOString(),
  };

  const delivery = await sendTransactionalReceiptEmail({
    record,
    baseUrl: params.baseUrl,
    forcePreview: params.forcePreviewEmail,
  });
  record.emailStatus = delivery.status;
  record.emailNote = delivery.note;

  params.ledger.unshift(record);
  if (params.ledger.length > MAX_RECORDS) {
    params.ledger.length = MAX_RECORDS;
  }
  try {
    saveFulfillmentLedger(params.ledger);
  } catch {
    // Retain record in memory if filesystem write is restricted.
  }

  return { duplicate: false, record };
}
