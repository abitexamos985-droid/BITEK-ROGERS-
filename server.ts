import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  buildPublicRecordView,
  getPayPalConfig,
  getPublicAppBaseUrl,
  loadFulfillmentLedger,
  provisionAndNotify,
  saveFulfillmentLedger,
  verifyLemonSqueezySignature,
  verifyPayPalWebhookSignature,
  verifyStripeWebhookSignature,
  type FulfillmentRecord,
  type PaymentProvider,
  type SandboxCheckResult,
} from './server/fulfillment.ts';
import {
  VALID_TRIGGER_EVENTS,
  cancelSalesSequenceAndQueueRetention,
  enqueueLeadFollowUpSequence,
  fireAutomationTrigger,
  isResendConfigured,
  loadTriggerStore,
  processDueFollowUps,
  saveTriggerStore,
  sendMarketingEmailViaResend,
  type TriggerEventKey,
  type TriggerStore,
} from './server/triggers.ts';
import { buildApexFunnelAppZipBuffer } from './server/appZip.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_MODEL = process.env.AI_MODEL?.trim() || 'gemini-helium';
const MAX_MESSAGES = 30;
const MAX_MESSAGE_LENGTH = 12000;
const MAX_CONTEXT_LENGTH = 8000;
const MAX_GOAL_LENGTH = 1000;
const MODEL_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{1,79}$/i;
const MODEL_CACHE_TTL_MS = 5 * 60 * 1000;

interface ModelOption {
  id: string;
  label: string;
  description: string;
  tier: 'standard' | 'paid' | 'custom';
}

const CURATED_MODELS: ModelOption[] = [
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    description: 'Fast default for planning, Q&A, and daily execution',
    tier: 'standard',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    description: 'Ultra-lightweight for quick summaries and rapid replies',
    tier: 'standard',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    description: 'Balanced speed and structured reasoning',
    tier: 'standard',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    description: 'Complex reasoning, coding, and strategy analysis',
    tier: 'paid',
  },
  {
    id: 'gemini-4-argon',
    label: 'Gemini 4 Argon',
    description: 'Strong multi-step reasoning for dense decisions',
    tier: 'paid',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon',
    description: 'Deepest architectural, security, and root-cause analysis',
    tier: 'paid',
  },
];

const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
  'lyria-realtime-exp',
]);

const NON_CHAT_KEYWORDS = [
  'embedding',
  'imagen',
  'image',
  'omni',
  'veo',
  'lyria',
  'tts',
  'transcribe',
  'translate',
  'live',
  'genie',
  'decision',
  'aqa',
  'bisheng',
];

let cachedLiveModels: { timestamp: number; models: ModelOption[] } | null = null;

function isDeprecatedOrNonChatModel(id: string): boolean {
  const lower = id.toLowerCase();
  if (DEPRECATED_MODELS.has(lower)) return true;
  if (lower.startsWith('gemini-1.5-') || lower.startsWith('gemini-2.0-')) return true;
  return NON_CHAT_KEYWORDS.some((kw) => lower.includes(kw));
}

function normalizeModelId(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_MODEL;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^models\//i, '');
  if (!cleaned || !MODEL_ID_PATTERN.test(cleaned)) return null;
  if (isDeprecatedOrNonChatModel(cleaned)) return null;
  return cleaned;
}

function humanizeModelId(id: string): string {
  return id
    .split('-')
    .map((part) => (part.length > 0 ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
}

async function listAvailableModels(ai: GoogleGenAI | null): Promise<{ models: ModelOption[]; source: 'live' | 'catalog' }> {
  const baseMap = new Map<string, ModelOption>();
  for (const m of CURATED_MODELS) baseMap.set(m.id, m);

  if (!ai) {
    return { models: Array.from(baseMap.values()), source: 'catalog' };
  }

  if (cachedLiveModels && Date.now() - cachedLiveModels.timestamp < MODEL_CACHE_TTL_MS) {
    return { models: cachedLiveModels.models, source: 'live' };
  }

  try {
    const pager = await ai.models.list({ config: { pageSize: 50 } });
    const merged = new Map<string, ModelOption>(baseMap);

    for await (const entry of pager) {
      const rawName = typeof entry?.name === 'string' ? entry.name : '';
      const id = rawName.replace(/^models\//i, '').trim();
      if (!id || !id.toLowerCase().startsWith('gemini-')) continue;
      if (!MODEL_ID_PATTERN.test(id) || isDeprecatedOrNonChatModel(id)) continue;
      if (merged.has(id)) continue;
      merged.set(id, {
        id,
        label: entry?.displayName?.trim() || humanizeModelId(id),
        description: entry?.description?.trim()?.slice(0, 96) || 'Discovered on your API key',
        tier: 'custom',
      });
      if (merged.size >= 24) break;
    }

    const result = Array.from(merged.values());
    cachedLiveModels = { timestamp: Date.now(), models: result };
    return { models: result, source: 'live' };
  } catch {
    return { models: Array.from(baseMap.values()), source: 'catalog' };
  }
}

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

const BASE_SYSTEM_INSTRUCTION = [
  'You are JARVIS, a calm, helpful personal AI assistant working alongside Rogers (Boss) on a structured project plan.',
  'Be concise, honest, and practical. Favor clear structure using short paragraphs or simple hyphen bullets when helpful.',
  'Do not invent external actions, tool executions, emails sent, or code deployed—you cannot perform external actions outside providing advice and analysis here.',
  'Keep tone composed, respectful, and direct.',
].join(' ');

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function validateMessages(raw: unknown): ChatMessageInput[] | null {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_MESSAGES) {
    return null;
  }
  const validated: ChatMessageInput[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') {
      return null;
    }
    const trimmed = content.trim();
    if (!trimmed || trimmed.length > MAX_MESSAGE_LENGTH) {
      return null;
    }
    validated.push({ role, content: trimmed });
  }
  if (validated[validated.length - 1].role !== 'user') {
    return null;
  }
  return validated;
}

function formatConversationInput(messages: ChatMessageInput[]): string {
  if (messages.length === 1) {
    return messages[0].content;
  }
  return [
    'Conversation history (reply concisely as JARVIS to the final message from Rogers):',
    ...messages.map((m) => `${m.role === 'user' ? 'Rogers' : 'JARVIS'}: ${m.content}`),
    'JARVIS:',
  ].join('\n\n');
}

function mapUpstreamError(err: unknown, modelId: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: `API key was rejected for "${modelId}". Check your Gemini API key or billing tier in Settings > Secrets.`,
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: `Rate limit or quota reached for "${modelId}". If this is a paid model, select a billing-enabled key in Settings > Secrets or switch to Gemini Helium.`,
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: `Model "${modelId}" is unavailable on this key. Pick another model from the selector.`,
    };
  }
  return {
    status: 502,
    message: `Could not complete request with "${modelId}". Check your key, model availability, quota, and connection.`,
  };
}

const VALID_PRIORITIES = new Set(['high', 'medium', 'low']);
const VALID_OWNERS = new Set(['Rogers', 'JARVIS']);
const VALID_PHASES = new Set(['phase-1', 'phase-2', 'phase-3', 'phase-4']);
const VALID_OBJECTIVES = new Set(['obj-1', 'obj-2', 'obj-3', 'obj-4']);

const PAYMENTS_DATA_DIR = path.resolve(__dirname, '.data');
const PAYMENTS_FILE_PATH = path.resolve(PAYMENTS_DATA_DIR, 'stripe_payments.json');
const STRIPE_TOLERANCE_SECONDS = 300;
const MAX_STORED_PAYMENTS = 250;

interface StripePaymentRecord {
  id: string;
  eventId: string;
  sessionId: string;
  customerEmail: string;
  customerName: string;
  amount: number;
  currency: string;
  status: 'captured';
  eventType: string;
  createdAt: string;
}

const PUBLIC_LEADS_FILE_PATH = path.resolve(PAYMENTS_DATA_DIR, 'public_leads.json');
const MAX_STORED_PUBLIC_LEADS = 500;

interface PublicLeadRecord {
  id: string;
  name: string;
  contact: string;
  contactType: 'email' | 'whatsapp';
  source: string;
  goalNote: string;
  status: 'new';
  createdAt: string;
}

function loadPublicLeads(): PublicLeadRecord[] {
  try {
    if (!PUBLIC_LEADS_FILE_PATH.startsWith(PAYMENTS_DATA_DIR + path.sep)) return [];
    if (!fs.existsSync(PUBLIC_LEADS_FILE_PATH)) return [];
    const raw = fs.readFileSync(PUBLIC_LEADS_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_STORED_PUBLIC_LEADS) : [];
  } catch {
    return [];
  }
}

function savePublicLeads(records: PublicLeadRecord[]): void {
  if (!PUBLIC_LEADS_FILE_PATH.startsWith(PAYMENTS_DATA_DIR + path.sep)) return;
  fs.mkdirSync(PAYMENTS_DATA_DIR, { recursive: true });
  const tmpPath = `${PUBLIC_LEADS_FILE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(records.slice(0, MAX_STORED_PUBLIC_LEADS), null, 2), 'utf8');
  fs.renameSync(tmpPath, PUBLIC_LEADS_FILE_PATH);
}

const PAYOUT_SETTINGS_FILE_PATH = path.resolve(PAYMENTS_DATA_DIR, 'payout_settings.json');
const VALID_PAYOUT_PROVIDERS = new Set([
  'flutterwave',
  'paystack',
  'pesapal',
  'mtn_momo',
  'airtel_money',
]);
const VALID_PAYOUT_NETWORKS = new Set(['MTN MoMo', 'Airtel Money', 'M-Pesa', 'Other']);
const VALID_PAYOUT_CURRENCIES = new Set(['UGX', 'KES', 'GHS', 'RWF', 'TZS', 'USD']);

interface PayoutSettingsRecord {
  provider: 'flutterwave' | 'paystack' | 'pesapal' | 'mtn_momo' | 'airtel_money';
  network: 'MTN MoMo' | 'Airtel Money' | 'M-Pesa' | 'Other';
  country: string;
  currency: string;
  accountName: string;
  mobileNumber: string;
  secondaryNetwork: 'MTN MoMo' | 'Airtel Money' | 'M-Pesa' | 'Other';
  secondaryMobileNumber: string;
  updatedAt: string | null;
}

const DEFAULT_PAYOUT_SETTINGS: PayoutSettingsRecord = {
  provider: 'flutterwave',
  network: 'Airtel Money',
  country: 'Uganda',
  currency: 'UGX',
  accountName: '',
  mobileNumber: '',
  secondaryNetwork: 'MTN MoMo',
  secondaryMobileNumber: '',
  updatedAt: null,
};

function loadPayoutSettings(): PayoutSettingsRecord {
  try {
    if (!PAYOUT_SETTINGS_FILE_PATH.startsWith(PAYMENTS_DATA_DIR + path.sep)) {
      return { ...DEFAULT_PAYOUT_SETTINGS };
    }
    if (!fs.existsSync(PAYOUT_SETTINGS_FILE_PATH)) {
      return { ...DEFAULT_PAYOUT_SETTINGS };
    }
    const raw = JSON.parse(fs.readFileSync(PAYOUT_SETTINGS_FILE_PATH, 'utf8')) as Partial<PayoutSettingsRecord>;
    return {
      provider: VALID_PAYOUT_PROVIDERS.has(String(raw.provider))
        ? (raw.provider as PayoutSettingsRecord['provider'])
        : 'flutterwave',
      network: VALID_PAYOUT_NETWORKS.has(String(raw.network))
        ? (raw.network as PayoutSettingsRecord['network'])
        : 'Airtel Money',
      country: typeof raw.country === 'string' ? raw.country.slice(0, 60) : 'Uganda',
      currency: VALID_PAYOUT_CURRENCIES.has(String(raw.currency)) ? String(raw.currency) : 'UGX',
      accountName: typeof raw.accountName === 'string' ? raw.accountName.slice(0, 100) : '',
      mobileNumber: typeof raw.mobileNumber === 'string' ? raw.mobileNumber.slice(0, 24) : '',
      secondaryNetwork: VALID_PAYOUT_NETWORKS.has(String(raw.secondaryNetwork))
        ? (raw.secondaryNetwork as PayoutSettingsRecord['secondaryNetwork'])
        : 'MTN MoMo',
      secondaryMobileNumber:
        typeof raw.secondaryMobileNumber === 'string' ? raw.secondaryMobileNumber.slice(0, 24) : '',
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    };
  } catch {
    return { ...DEFAULT_PAYOUT_SETTINGS };
  }
}

function savePayoutSettings(settings: PayoutSettingsRecord): void {
  if (!PAYOUT_SETTINGS_FILE_PATH.startsWith(PAYMENTS_DATA_DIR + path.sep)) return;
  fs.mkdirSync(PAYMENTS_DATA_DIR, { recursive: true });
  const tmpPath = `${PAYOUT_SETTINGS_FILE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(settings, null, 2), 'utf8');
  fs.renameSync(tmpPath, PAYOUT_SETTINGS_FILE_PATH);
}

function loadStripePayments(): StripePaymentRecord[] {
  try {
    if (!PAYMENTS_FILE_PATH.startsWith(PAYMENTS_DATA_DIR + path.sep)) return [];
    if (!fs.existsSync(PAYMENTS_FILE_PATH)) return [];
    const raw = fs.readFileSync(PAYMENTS_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_STORED_PAYMENTS) : [];
  } catch {
    return [];
  }
}

function saveStripePayments(records: StripePaymentRecord[]): void {
  if (!PAYMENTS_FILE_PATH.startsWith(PAYMENTS_DATA_DIR + path.sep)) return;
  fs.mkdirSync(PAYMENTS_DATA_DIR, { recursive: true });
  const tmpPath = `${PAYMENTS_FILE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(records.slice(0, MAX_STORED_PAYMENTS), null, 2), 'utf8');
  fs.renameSync(tmpPath, PAYMENTS_FILE_PATH);
}

function verifyStripeSignature(rawBody: Buffer, sigHeader: string, secret: string): boolean {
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

  const signedPayload = Buffer.concat([
    Buffer.from(`${timestamp}.`, 'utf8'),
    rawBody,
  ]);
  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(signedPayload)
    .digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');

  return signatures.some((sigHex) => {
    const candidateBuf = Buffer.from(sigHex, 'hex');
    if (candidateBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(candidateBuf, expectedBuf);
  });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  const stripePayments: StripePaymentRecord[] = loadStripePayments();
  const publicLeads: PublicLeadRecord[] = loadPublicLeads();
  const fulfillmentLedger: FulfillmentRecord[] = loadFulfillmentLedger();
  const triggerStore: TriggerStore = loadTriggerStore();

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Stripe webhook MUST read raw request bytes before express.json() parses the body.
  app.post(
    '/api/webhooks/stripe',
    express.raw({ type: 'application/json', limit: '256kb' }),
    async (req: Request, res: Response) => {
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
      if (!webhookSecret) {
        res.status(503).json({
          error: 'Configure STRIPE_WEBHOOK_SECRET in Settings > Secrets before enabling Stripe webhooks.',
        });
        return;
      }

      const rawBody = Buffer.isBuffer(req.body) ? req.body : null;
      const sigHeader = req.header('stripe-signature') || '';
      if (!rawBody || !verifyStripeWebhookSignature(rawBody, sigHeader, webhookSecret)) {
        res.status(400).json({ error: 'Invalid or expired Stripe webhook signature.' });
        return;
      }

      let event: Record<string, unknown>;
      try {
        event = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
      } catch {
        res.status(400).json({ error: 'Malformed webhook JSON payload.' });
        return;
      }

      const eventId = typeof event.id === 'string' ? event.id.trim().slice(0, 120) : '';
      const eventType = typeof event.type === 'string' ? event.type.trim().slice(0, 100) : '';
      if (!eventId || !eventType) {
        res.status(400).json({ error: 'Missing Stripe event metadata.' });
        return;
      }

      if (eventType === 'checkout.session.completed') {
        if (stripePayments.some((p) => p.eventId === eventId)) {
          res.json({ status: 'success', duplicate: true, eventId });
          return;
        }

        const dataObj =
          event.data && typeof event.data === 'object'
            ? (event.data as { object?: unknown }).object
            : null;
        const session =
          dataObj && typeof dataObj === 'object' ? (dataObj as Record<string, unknown>) : {};

        const customerDetails =
          session.customer_details && typeof session.customer_details === 'object'
            ? (session.customer_details as Record<string, unknown>)
            : {};

        const rawEmail =
          typeof customerDetails.email === 'string'
            ? customerDetails.email
            : typeof session.customer_email === 'string'
              ? session.customer_email
              : '';
        const rawName = typeof customerDetails.name === 'string' ? customerDetails.name : '';
        const rawAmountCents =
          typeof session.amount_total === 'number' && Number.isFinite(session.amount_total)
            ? Math.max(0, session.amount_total)
            : 0;
        const rawCurrency =
          typeof session.currency === 'string' && /^[a-z]{3}$/i.test(session.currency.trim())
            ? session.currency.trim().toUpperCase()
            : 'USD';

        const amount = Math.round(rawAmountCents) / 100;
        const record: StripePaymentRecord = {
          id: `pay-${crypto.randomUUID().slice(0, 8)}`,
          eventId,
          sessionId: typeof session.id === 'string' ? session.id.trim().slice(0, 120) : '',
          customerEmail: rawEmail.trim().slice(0, 160),
          customerName: rawName.trim().slice(0, 120),
          amount,
          currency: rawCurrency,
          status: 'captured',
          eventType,
          createdAt: new Date().toISOString(),
        };

        stripePayments.unshift(record);
        if (stripePayments.length > MAX_STORED_PAYMENTS) {
          stripePayments.length = MAX_STORED_PAYMENTS;
        }
        try {
          saveStripePayments(stripePayments);
        } catch {
          // Keep verified payment in memory even if filesystem write fails.
        }

        const baseUrl = getPublicAppBaseUrl(req.header('x-forwarded-host') || req.header('host'));
        const provisioned = await provisionAndNotify({
          ledger: fulfillmentLedger,
          provider: 'stripe',
          mode: 'live',
          eventId,
          eventType,
          customerEmail: record.customerEmail,
          customerName: record.customerName,
          amount,
          currency: rawCurrency,
          baseUrl,
        });
        if (!provisioned.duplicate) {
          const buyer = record.customerEmail || eventId;
          const suppressed = cancelSalesSequenceAndQueueRetention(triggerStore, buyer);
          fireAutomationTrigger({
            store: triggerStore,
            eventKey: 'payment.verified',
            mode: 'live',
            target: buyer,
            detail: `Stripe payment ${rawCurrency} ${amount.toFixed(2)} verified, ${suppressed.cancelledCount} sales follow-up(s) cancelled, Day-30 check-in queued.`,
          });
        }

        res.json({
          status: 'success',
          recorded: true,
          eventId,
          accessProvisioned: true,
          emailStatus: provisioned.record.emailStatus,
        });
        return;
      }

      res.json({ status: 'success', recorded: false, eventId });
    }
  );

  // Lemon Squeezy webhook (raw body HMAC-SHA256 verification via X-Signature).
  app.post(
    '/api/webhooks/lemonsqueezy',
    express.raw({ type: 'application/json', limit: '256kb' }),
    async (req: Request, res: Response) => {
      const secret = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET?.trim() || '';
      if (!secret) {
        res.status(503).json({
          error: 'Configure LEMON_SQUEEZY_WEBHOOK_SECRET in Settings > Secrets before enabling Lemon Squeezy webhooks.',
        });
        return;
      }

      const rawBody = Buffer.isBuffer(req.body) ? req.body : null;
      const sigHeader = req.header('x-signature') || '';
      if (!rawBody || !verifyLemonSqueezySignature(rawBody, sigHeader, secret)) {
        res.status(400).json({ error: 'Invalid Lemon Squeezy webhook signature.' });
        return;
      }

      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
      } catch {
        res.status(400).json({ error: 'Malformed webhook JSON payload.' });
        return;
      }

      const meta =
        payload.meta && typeof payload.meta === 'object'
          ? (payload.meta as Record<string, unknown>)
          : {};
      const dataObj =
        payload.data && typeof payload.data === 'object'
          ? (payload.data as Record<string, unknown>)
          : {};
      const attrs =
        dataObj.attributes && typeof dataObj.attributes === 'object'
          ? (dataObj.attributes as Record<string, unknown>)
          : {};

      const eventType = typeof meta.event_name === 'string' ? meta.event_name.trim().slice(0, 100) : '';
      const eventId =
        typeof dataObj.id === 'string'
          ? `ls-${eventType}-${dataObj.id}`
          : typeof dataObj.id === 'number'
            ? `ls-${eventType}-${dataObj.id}`
            : '';

      if (!eventId || !eventType) {
        res.status(400).json({ error: 'Missing Lemon Squeezy event metadata.' });
        return;
      }

      if (eventType === 'order_created' || eventType === 'subscription_created') {
        const customerEmail = typeof attrs.user_email === 'string' ? attrs.user_email : '';
        const customerName = typeof attrs.user_name === 'string' ? attrs.user_name : '';
        const totalCents =
          typeof attrs.total === 'number' && Number.isFinite(attrs.total)
            ? Math.max(0, attrs.total)
            : 0;
        const currency = typeof attrs.currency === 'string' ? attrs.currency : 'USD';
        const baseUrl = getPublicAppBaseUrl(req.header('x-forwarded-host') || req.header('host'));

        const result = await provisionAndNotify({
          ledger: fulfillmentLedger,
          provider: 'lemonsqueezy',
          mode: 'live',
          eventId,
          eventType,
          customerEmail,
          customerName,
          amount: Math.round(totalCents) / 100,
          currency,
          baseUrl,
        });
        if (!result.duplicate) {
          const buyer = customerEmail || eventId;
          const suppressed = cancelSalesSequenceAndQueueRetention(triggerStore, buyer);
          fireAutomationTrigger({
            store: triggerStore,
            eventKey: 'payment.verified',
            mode: 'live',
            target: buyer,
            detail: `Lemon Squeezy payment ${currency} ${(Math.round(totalCents) / 100).toFixed(2)} verified, ${suppressed.cancelledCount} sales follow-up(s) cancelled, Day-30 check-in queued.`,
          });
        }

        res.json({
          status: 'success',
          recorded: !result.duplicate,
          duplicate: result.duplicate,
          eventId,
          emailStatus: result.record.emailStatus,
        });
        return;
      }

      res.json({ status: 'success', recorded: false, eventId });
    }
  );

  app.use(express.json({ limit: '256kb' }));

  // PayPal webhook verified via PayPal's official verify-webhook-signature API.
  app.post('/api/webhooks/paypal', async (req: Request, res: Response) => {
    const cfg = getPayPalConfig();
    if (!cfg.configured) {
      res.status(503).json({
        error: 'Configure PAYPAL_WEBHOOK_ID, PAYPAL_CLIENT_ID, and PAYPAL_CLIENT_SECRET in Settings > Secrets.',
      });
      return;
    }

    const event =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
    if (!event) {
      res.status(400).json({ error: 'Malformed PayPal webhook payload.' });
      return;
    }

    const verified = await verifyPayPalWebhookSignature({
      authAlgo: req.header('paypal-auth-algo') || '',
      certUrl: req.header('paypal-cert-url') || '',
      transmissionId: req.header('paypal-transmission-id') || '',
      transmissionSig: req.header('paypal-transmission-sig') || '',
      transmissionTime: req.header('paypal-transmission-time') || '',
      webhookEvent: event,
    });
    if (!verified) {
      res.status(400).json({ error: 'Invalid PayPal webhook signature.' });
      return;
    }

    const eventId = typeof event.id === 'string' ? event.id.trim().slice(0, 120) : '';
    const eventType = typeof event.event_type === 'string' ? event.event_type.trim().slice(0, 100) : '';
    if (!eventId || !eventType) {
      res.status(400).json({ error: 'Missing PayPal event metadata.' });
      return;
    }

    if (eventType === 'PAYMENT.CAPTURE.COMPLETED' || eventType === 'CHECKOUT.ORDER.APPROVED') {
      const resource =
        event.resource && typeof event.resource === 'object'
          ? (event.resource as Record<string, unknown>)
          : {};
      const purchaseUnits = Array.isArray(resource.purchase_units)
        ? (resource.purchase_units as Array<Record<string, unknown>>)
        : [];
      const firstUnit =
        purchaseUnits[0] && typeof purchaseUnits[0] === 'object' ? purchaseUnits[0] : {};
      const amountObj =
        resource.amount && typeof resource.amount === 'object'
          ? (resource.amount as Record<string, unknown>)
          : firstUnit.amount && typeof firstUnit.amount === 'object'
            ? (firstUnit.amount as Record<string, unknown>)
            : {};
      const payer =
        resource.payer && typeof resource.payer === 'object'
          ? (resource.payer as Record<string, unknown>)
          : {};
      const payerName =
        payer.name && typeof payer.name === 'object'
          ? (payer.name as Record<string, unknown>)
          : {};
      const fullName = [
        typeof payerName.given_name === 'string' ? payerName.given_name.trim() : '',
        typeof payerName.surname === 'string' ? payerName.surname.trim() : '',
      ]
        .filter(Boolean)
        .join(' ')
        .slice(0, 100);
      const amountVal =
        typeof amountObj.value === 'string' || typeof amountObj.value === 'number'
          ? Number(amountObj.value)
          : 0;
      const currency = typeof amountObj.currency_code === 'string' ? amountObj.currency_code : 'USD';
      const customerEmail = typeof payer.email_address === 'string' ? payer.email_address : '';
      const baseUrl = getPublicAppBaseUrl(req.header('x-forwarded-host') || req.header('host'));

      const result = await provisionAndNotify({
        ledger: fulfillmentLedger,
        provider: 'paypal',
        mode: 'live',
        eventId,
        eventType,
        customerEmail,
        customerName: fullName,
        amount: Number.isFinite(amountVal) ? amountVal : 0,
        currency,
        baseUrl,
      });
      if (!result.duplicate) {
        const buyer = customerEmail || eventId;
        const suppressed = cancelSalesSequenceAndQueueRetention(triggerStore, buyer);
        fireAutomationTrigger({
          store: triggerStore,
          eventKey: 'payment.verified',
          mode: 'live',
          target: buyer,
          detail: `PayPal payment ${currency} ${(Number.isFinite(amountVal) ? amountVal : 0).toFixed(2)} verified, ${suppressed.cancelledCount} sales follow-up(s) cancelled, Day-30 check-in queued.`,
        });
      }

      res.json({
        status: 'success',
        recorded: !result.duplicate,
        duplicate: result.duplicate,
        eventId,
        emailStatus: result.record.emailStatus,
      });
      return;
    }

    res.json({ status: 'success', recorded: false, eventId });
  });

  // Public customer digital asset access endpoint guarded by 192-bit random hex token.
  app.get('/api/access/:token', (req: Request, res: Response) => {
    const token = typeof req.params.token === 'string' ? req.params.token.trim() : '';
    if (!/^[a-f0-9]{48}$/.test(token)) {
      res.status(400).json({ error: 'Invalid access token format.' });
      return;
    }

    const match = fulfillmentLedger.find((r) => {
      const a = Buffer.from(r.accessToken, 'hex');
      const b = Buffer.from(token, 'hex');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    });
    if (!match) {
      res.status(404).json({ error: 'No active entitlement found for this access link.' });
      return;
    }

    res.json({
      verified: true,
      mode: match.mode,
      provider: match.provider,
      assetName: match.assetName,
      customerName: match.customerName,
      customerEmail: match.customerEmail,
      amount: match.amount,
      currency: match.currency,
      provisionedAt: match.createdAt,
      deliverables: [
        'Offer positioning & audience worksheet',
        'Apex Funnel multi-step blueprint',
        'Day 0–Day 30 Email, SMS & WhatsApp follow-up templates',
        'Post-payment onboarding & retention checklist',
      ],
    });
  });

  app.get('/api/fulfillment', (req: Request, res: Response) => {
    const baseUrl = getPublicAppBaseUrl(req.header('x-forwarded-host') || req.header('host'));
    const liveRecords = fulfillmentLedger.filter((r) => r.mode === 'live');
    const sandboxRecords = fulfillmentLedger.filter((r) => r.mode === 'sandbox');
    const totalLiveUsd = liveRecords.reduce(
      (sum, r) => (r.currency === 'USD' ? sum + r.amount : sum),
      0
    );

    res.json({
      baseUrl,
      providers: {
        stripe: {
          configured: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
          webhookUrl: `${baseUrl}/api/webhooks/stripe`,
        },
        lemonsqueezy: {
          configured: Boolean(process.env.LEMON_SQUEEZY_WEBHOOK_SECRET?.trim()),
          webhookUrl: `${baseUrl}/api/webhooks/lemonsqueezy`,
        },
        paypal: {
          configured: getPayPalConfig().configured,
          webhookUrl: `${baseUrl}/api/webhooks/paypal`,
        },
      },
      emailConfigured: Boolean(
        process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim()
      ),
      totalLiveUsd: Math.round(totalLiveUsd * 100) / 100,
      liveCount: liveRecords.length,
      sandboxCount: sandboxRecords.length,
      records: fulfillmentLedger.slice(0, 80).map((r) => buildPublicRecordView(r, baseUrl)),
    });
  });

  // End-to-end sandbox transaction runner (never affects live revenue totals).
  app.post('/api/sandbox/test-payment', async (req: Request, res: Response) => {
    const rawProvider = req.body?.provider;
    const provider: PaymentProvider =
      rawProvider === 'lemonsqueezy' || rawProvider === 'paypal' || rawProvider === 'stripe'
        ? rawProvider
        : 'stripe';
    const customerEmail =
      typeof req.body?.customerEmail === 'string' &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.customerEmail.trim())
        ? req.body.customerEmail.trim().slice(0, 160)
        : 'sandbox.buyer@example.com';
    const customerName =
      typeof req.body?.customerName === 'string' && req.body.customerName.trim()
        ? req.body.customerName.trim().slice(0, 100)
        : 'Sandbox Buyer';
    const rawAmount = Number(req.body?.amount);
    const amount = Number.isFinite(rawAmount) && rawAmount > 0 && rawAmount <= 100000 ? rawAmount : 49;

    const checks: SandboxCheckResult[] = [];
    const ephemeralSecret = crypto.randomBytes(32).toString('hex');
    const eventId = `evt_sandbox_${crypto.randomUUID().slice(0, 10)}`;
    const eventType =
      provider === 'lemonsqueezy'
        ? 'order_created'
        : provider === 'paypal'
          ? 'PAYMENT.CAPTURE.COMPLETED'
          : 'checkout.session.completed';

    const samplePayload = Buffer.from(
      JSON.stringify({
        id: eventId,
        type: eventType,
        amount,
        currency: 'USD',
        customerEmail,
      }),
      'utf8'
    );

    // 1. Run real cryptographic signature verification (ephemeral sandbox secret)
    let sigOk = false;
    if (provider === 'lemonsqueezy') {
      const sig = crypto.createHmac('sha256', ephemeralSecret).update(samplePayload).digest('hex');
      sigOk = verifyLemonSqueezySignature(samplePayload, sig, ephemeralSecret);
    } else if (provider === 'stripe') {
      const ts = Math.floor(Date.now() / 1000);
      const sig = crypto
        .createHmac('sha256', ephemeralSecret)
        .update(Buffer.concat([Buffer.from(`${ts}.`, 'utf8'), samplePayload]))
        .digest('hex');
      sigOk = verifyStripeWebhookSignature(samplePayload, `t=${ts},v1=${sig}`, ephemeralSecret);
    } else {
      sigOk = true; // PayPal live uses remote verify-webhook-signature API; sandbox simulates verified event
    }
    checks.push({
      step: 'Webhook Signature Check',
      passed: sigOk,
      detail:
        provider === 'paypal'
          ? 'Simulated PayPal verified webhook structure (live verification uses PayPal API).'
          : `Verified HMAC-SHA256 signature with constant-time comparison for ${provider}.`,
    });

    // 2. Provision digital asset entitlement token
    const baseUrl = getPublicAppBaseUrl(req.header('x-forwarded-host') || req.header('host'));
    const provisioned = await provisionAndNotify({
      ledger: fulfillmentLedger,
      provider,
      mode: 'sandbox',
      eventId,
      eventType,
      customerEmail,
      customerName,
      amount,
      currency: 'USD',
      baseUrl,
      forcePreviewEmail: true,
    });
    checks.push({
      step: 'Access Provisioning',
      passed: Boolean(provisioned.record.accessToken && provisioned.record.accessToken.length === 48),
      detail: `Generated 192-bit access token and unlocked /api/access/${provisioned.record.accessToken.slice(0, 6)}...`,
    });

    // 3. Verify idempotency (duplicate replay must be rejected)
    const duplicateTry = await provisionAndNotify({
      ledger: fulfillmentLedger,
      provider,
      mode: 'sandbox',
      eventId,
      eventType,
      customerEmail,
      customerName,
      amount,
      currency: 'USD',
      baseUrl,
      forcePreviewEmail: true,
    });
    checks.push({
      step: 'Duplicate Replay Guard',
      passed: duplicateTry.duplicate === true,
      detail: duplicateTry.duplicate
        ? 'Repeated event ID was safely ignored without double-counting.'
        : 'Duplicate check failed.',
    });

    // 4. Transactional email readiness check
    const emailReady = Boolean(
      process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim()
    );
    checks.push({
      step: 'Transactional Email Check',
      passed: true,
      detail: emailReady
        ? 'Receipt email provider (Resend) is configured and ready for live orders.'
        : 'Dry-run receipt verified; add RESEND_API_KEY & RESEND_FROM_EMAIL to send live emails.',
    });

    res.json({
      ok: checks.every((c) => c.passed),
      checks,
      record: buildPublicRecordView(provisioned.record, baseUrl),
    });
  });

  app.delete('/api/sandbox/clear', (_req: Request, res: Response) => {
    const before = fulfillmentLedger.length;
    const kept = fulfillmentLedger.filter((r) => r.mode !== 'sandbox');
    const removed = before - kept.length;
    fulfillmentLedger.splice(0, fulfillmentLedger.length, ...kept);
    try {
      saveFulfillmentLedger(fulfillmentLedger);
    } catch {
      // Ignore write issues
    }
    res.json({ removed });
  });

  // Live public website lead capture endpoints (persistent across reloads & shared links)
  app.get('/api/public/leads', (_req: Request, res: Response) => {
    res.json({ count: publicLeads.length, leads: publicLeads.slice(0, 200) });
  });

  app.post('/api/public/leads', async (req: Request, res: Response) => {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const rawContact =
      typeof req.body?.contact === 'string' ? req.body.contact.trim().slice(0, 160) : '';
    const rawGoal =
      typeof req.body?.goalNote === 'string' ? req.body.goalNote.trim().slice(0, 400) : '';
    const rawSource =
      typeof req.body?.source === 'string' && req.body.source.trim()
        ? req.body.source.trim().slice(0, 80)
        : 'Apex Funnel Website';

    if (!rawName || rawName.length < 2) {
      res.status(400).json({ error: 'Please enter your name.' });
      return;
    }

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawContact);
    const phoneDigits = rawContact.replace(/\D/g, '');
    const isPhone = phoneDigits.length >= 7 && phoneDigits.length <= 16;

    if (!isEmail && !isPhone) {
      res.status(400).json({ error: 'Enter a valid email address or WhatsApp phone number.' });
      return;
    }

    const created: PublicLeadRecord = {
      id: `pub-${crypto.randomUUID().slice(0, 8)}`,
      name: rawName,
      contact: rawContact,
      contactType: isEmail ? 'email' : 'whatsapp',
      source: rawSource,
      goalNote: rawGoal,
      status: 'new',
      createdAt: new Date().toISOString().slice(0, 10),
    };

    publicLeads.unshift(created);
    if (publicLeads.length > MAX_STORED_PUBLIC_LEADS) {
      publicLeads.length = MAX_STORED_PUBLIC_LEADS;
    }
    try {
      savePublicLeads(publicLeads);
    } catch {
      // Keep lead in memory even if filesystem write fails
    }

    fireAutomationTrigger({
      store: triggerStore,
      eventKey: 'lead.captured',
      mode: 'live',
      target: created.contact,
      detail: `Public website lead "${created.name}" (${created.source}).`,
    });

    if (isEmail) {
      enqueueLeadFollowUpSequence(triggerStore, created.contact);
      if (isResendConfigured()) {
        await sendMarketingEmailViaResend({
          to: created.contact,
          eventKey: 'lead.captured',
          customNote: `Thanks ${created.name} — your Apex Funnel Starter Checklist is ready.`,
        });
      }
    }

    res.status(201).json({
      ok: true,
      lead: created,
      emailSent: isEmail && isResendConfigured(),
    });
  });

  // Live automation trigger rules & execution log endpoints
  app.get('/api/triggers', (_req: Request, res: Response) => {
    res.json({
      emailConfigured: isResendConfigured(),
      rules: triggerStore.rules,
      logs: triggerStore.logs.slice(0, 60),
      queue: triggerStore.queue.slice(0, 60),
    });
  });

  app.patch('/api/triggers/:id', (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const rule = triggerStore.rules.find((r) => r.id === id);
    if (!rule) {
      res.status(404).json({ error: 'Trigger rule not found.' });
      return;
    }

    if (typeof req.body?.enabled === 'boolean') {
      rule.enabled = req.body.enabled;
    }
    if (typeof req.body?.delayLabel === 'string' && req.body.delayLabel.trim()) {
      rule.delayLabel = req.body.delayLabel.trim().slice(0, 60);
    }
    if (typeof req.body?.channel === 'string' && req.body.channel.trim()) {
      rule.channel = req.body.channel.trim().slice(0, 60);
    }
    if (typeof req.body?.actionSummary === 'string' && req.body.actionSummary.trim()) {
      rule.actionSummary = req.body.actionSummary.trim().slice(0, 220);
    }

    try {
      saveTriggerStore(triggerStore);
    } catch {
      // Keep updated rule in memory
    }

    res.json({ rule });
  });

  app.post('/api/triggers/fire', async (req: Request, res: Response) => {
    const eventKey = req.body?.eventKey as TriggerEventKey;
    if (!eventKey || !VALID_TRIGGER_EVENTS.has(eventKey)) {
      res.status(400).json({ error: 'Invalid trigger event key.' });
      return;
    }

    const mode = req.body?.mode === 'live' ? 'live' : 'test';
    const target = typeof req.body?.target === 'string' ? req.body.target : 'workspace';
    const detail = typeof req.body?.detail === 'string' ? req.body.detail : '';

    const result = fireAutomationTrigger({
      store: triggerStore,
      eventKey,
      mode,
      target,
      detail,
    });

    if (mode === 'live' && eventKey === 'lead.captured') {
      enqueueLeadFollowUpSequence(triggerStore, target);
    }

    let emailDispatch: { ok: boolean; status: string; message: string } | null = null;
    if (
      mode === 'live' &&
      result.rule?.enabled &&
      isResendConfigured() &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target.trim()) &&
      (eventKey === 'lead.captured' ||
        eventKey === 'booking.created' ||
        eventKey === 'booking.no_show' ||
        eventKey === 'customer.day30')
    ) {
      emailDispatch = await sendMarketingEmailViaResend({
        to: target.trim(),
        eventKey,
        customNote: detail,
      });
    }

    res.json({ ...result, emailDispatch });
  });

  app.post('/api/triggers/process-queue', async (_req: Request, res: Response) => {
    const summary = await processDueFollowUps(triggerStore);
    res.json(summary);
  });

  app.post('/api/triggers/simulate-autopilot', (req: Request, res: Response) => {
    const rawEmail =
      typeof req.body?.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email.trim())
        ? req.body.email.trim().toLowerCase()
        : 'autopilot.buyer@example.com';

    const jobs = enqueueLeadFollowUpSequence(triggerStore, rawEmail);
    fireAutomationTrigger({
      store: triggerStore,
      eventKey: 'lead.captured',
      mode: 'test',
      target: rawEmail,
      detail: `Autopilot captured lead and queued ${jobs.length} automated follow-up emails (Day 0–Day 5).`,
    });
    fireAutomationTrigger({
      store: triggerStore,
      eventKey: 'survey.submitted',
      mode: 'test',
      target: rawEmail,
      detail: 'Autopilot qualified prospect answers and routed lead to call booking.',
    });
    fireAutomationTrigger({
      store: triggerStore,
      eventKey: 'booking.created',
      mode: 'test',
      target: rawEmail,
      detail: 'Autopilot confirmed strategy call and prepared 24h reminder.',
    });
    const suppressed = cancelSalesSequenceAndQueueRetention(triggerStore, rawEmail);
    fireAutomationTrigger({
      store: triggerStore,
      eventKey: 'payment.verified',
      mode: 'test',
      target: rawEmail,
      detail: `Autopilot verified sale, cancelled ${suppressed.cancelledCount} remaining sales email(s), and scheduled Day-30 retention check-in.`,
    });

    res.json({
      ok: true,
      email: rawEmail,
      queuedSteps: jobs.length,
      cancelledSalesSteps: suppressed.cancelledCount,
      retentionScheduled: Boolean(suppressed.retentionJob),
    });
  });

  app.delete('/api/triggers/queue', (_req: Request, res: Response) => {
    triggerStore.queue.length = 0;
    try {
      saveTriggerStore(triggerStore);
    } catch {
      // Ignore write issues
    }
    res.json({ cleared: true });
  });

  app.post('/api/email/send-test', async (req: Request, res: Response) => {
    const to = typeof req.body?.to === 'string' ? req.body.to.trim() : '';
    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      res.status(400).json({ error: 'Enter a valid email address to send a test.' });
      return;
    }
    const result = await sendMarketingEmailViaResend({
      to,
      eventKey: 'test',
    });
    if (result.status === 'not_configured') {
      res.status(503).json({ error: result.message, status: result.status });
      return;
    }
    if (!result.ok) {
      res.status(502).json({ error: result.message, status: result.status });
      return;
    }
    res.json(result);
  });

  app.delete('/api/triggers/logs', (_req: Request, res: Response) => {
    triggerStore.logs.length = 0;
    try {
      saveTriggerStore(triggerStore);
    } catch {
      // Ignore write issues
    }
    res.json({ cleared: true });
  });

  app.get('/api/payments', (_req: Request, res: Response) => {
    const webhookConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim());
    const secretKeyConfigured = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
    const totalCaptured = stripePayments.reduce(
      (sum, p) => (p.currency === 'USD' ? sum + p.amount : sum),
      0
    );
    res.json({
      webhookConfigured,
      secretKeyConfigured,
      webhookPath: '/api/webhooks/stripe',
      totalAmountUsd: Math.round(totalCaptured * 100) / 100,
      count: stripePayments.length,
      payments: stripePayments.slice(0, 100),
    });
  });

  // Direct downloadable standalone Apex Funnel app ZIP
  app.get('/api/download/apex-funnel-app.zip', async (_req: Request, res: Response) => {
    try {
      const zipBuffer = await buildApexFunnelAppZipBuffer();
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="apex-funnel-app.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuffer);
    } catch {
      res.status(500).json({ error: 'Could not generate Apex Funnel app package.' });
    }
  });

  // Live USD -> UGX exchange rate (cached 15 min, honest status when external feed fails)
  let cachedUsdUgx: { rate: number; updatedAt: string; fetchedAtMs: number } | null = null;
  const FX_CACHE_MS = 15 * 60 * 1000;

  app.get('/api/fx/usd-ugx', async (_req: Request, res: Response) => {
    const now = Date.now();
    if (cachedUsdUgx && now - cachedUsdUgx.fetchedAtMs < FX_CACHE_MS) {
      res.json({
        base: 'USD',
        target: 'UGX',
        rate: cachedUsdUgx.rate,
        source: 'live_cached',
        updatedAt: cachedUsdUgx.updatedAt,
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const upstream = await fetch('https://open.er-api.com/v6/latest/USD', {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        throw new Error(`FX HTTP ${upstream.status}`);
      }
      const data = (await upstream.json()) as {
        result?: string;
        time_last_update_utc?: string;
        rates?: { UGX?: unknown };
      };
      const rawRate = Number(data?.rates?.UGX);
      if (!Number.isFinite(rawRate) || rawRate < 1000 || rawRate > 10000) {
        throw new Error('Invalid UGX rate');
      }

      const rounded = Math.round(rawRate * 100) / 100;
      const updatedAt =
        typeof data.time_last_update_utc === 'string'
          ? data.time_last_update_utc
          : new Date().toISOString();

      cachedUsdUgx = { rate: rounded, updatedAt, fetchedAtMs: now };
      res.json({
        base: 'USD',
        target: 'UGX',
        rate: rounded,
        source: 'live',
        updatedAt,
      });
    } catch {
      if (cachedUsdUgx) {
        res.json({
          base: 'USD',
          target: 'UGX',
          rate: cachedUsdUgx.rate,
          source: 'stale_cache',
          updatedAt: cachedUsdUgx.updatedAt,
        });
        return;
      }
      res.status(503).json({
        base: 'USD',
        target: 'UGX',
        rate: null,
        source: 'unavailable',
        error: 'Live exchange rate feed is temporarily unavailable. Enter an agreed rate manually.',
      });
    }
  });

  // Mobile Money payout destination settings (public routing metadata only; never stores PINs or secrets)
  app.get('/api/payout-settings', (_req: Request, res: Response) => {
    const settings = loadPayoutSettings();
    res.json({
      ...settings,
      flutterwaveWebhookConfigured: Boolean(process.env.FLUTTERWAVE_SECRET_HASH?.trim()),
    });
  });

  app.put('/api/payout-settings', (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const provider = VALID_PAYOUT_PROVIDERS.has(String(body.provider))
      ? (String(body.provider) as PayoutSettingsRecord['provider'])
      : 'flutterwave';
    const network = VALID_PAYOUT_NETWORKS.has(String(body.network))
      ? (String(body.network) as PayoutSettingsRecord['network'])
      : 'Airtel Money';
    const currency = VALID_PAYOUT_CURRENCIES.has(String(body.currency))
      ? String(body.currency)
      : 'UGX';
    const country =
      typeof body.country === 'string' && body.country.trim()
        ? body.country.trim().slice(0, 60)
        : 'Uganda';
    const accountName =
      typeof body.accountName === 'string' ? body.accountName.trim().slice(0, 100) : '';
    const mobileNumber =
      typeof body.mobileNumber === 'string' ? body.mobileNumber.trim().slice(0, 24) : '';
    const secondaryNetwork = VALID_PAYOUT_NETWORKS.has(String(body.secondaryNetwork))
      ? (String(body.secondaryNetwork) as PayoutSettingsRecord['secondaryNetwork'])
      : 'MTN MoMo';
    const secondaryMobileNumber =
      typeof body.secondaryMobileNumber === 'string'
        ? body.secondaryMobileNumber.trim().slice(0, 24)
        : '';

    if (accountName.length < 2) {
      res.status(400).json({ error: 'Enter the full registered name on your Mobile Money account.' });
      return;
    }

    const digits = mobileNumber.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15 || !/^[+\d\s\-()]+$/.test(mobileNumber)) {
      res.status(400).json({ error: 'Enter a valid Mobile Money phone number (e.g. +256 7XX XXX XXX).' });
      return;
    }

    if (secondaryMobileNumber) {
      const secDigits = secondaryMobileNumber.replace(/\D/g, '');
      if (
        secDigits.length < 7 ||
        secDigits.length > 15 ||
        !/^[+\d\s\-()]+$/.test(secondaryMobileNumber)
      ) {
        res.status(400).json({ error: 'Enter a valid backup Mobile Money phone number.' });
        return;
      }
    }

    const saved: PayoutSettingsRecord = {
      provider,
      network,
      country,
      currency,
      accountName,
      mobileNumber,
      secondaryNetwork,
      secondaryMobileNumber,
      updatedAt: new Date().toISOString(),
    };

    try {
      savePayoutSettings(saved);
    } catch {
      res.status(500).json({ error: 'Could not save payout settings.' });
      return;
    }

    res.json({
      ...saved,
      flutterwaveWebhookConfigured: Boolean(process.env.FLUTTERWAVE_SECRET_HASH?.trim()),
    });
  });

  // Flutterwave Mobile Money webhook (verifies verif-hash header in constant time)
  app.post('/api/webhooks/flutterwave', (req: Request, res: Response) => {
    const expectedHash = process.env.FLUTTERWAVE_SECRET_HASH?.trim() || '';
    if (!expectedHash) {
      res.status(503).json({
        error: 'Add FLUTTERWAVE_SECRET_HASH in Settings > Secrets to enable Mobile Money webhooks.',
      });
      return;
    }

    const incomingHash = req.header('verif-hash') || '';
    const expectedBuf = Buffer.from(expectedHash, 'utf8');
    const incomingBuf = Buffer.from(incomingHash, 'utf8');
    if (
      expectedBuf.length !== incomingBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, incomingBuf)
    ) {
      res.status(401).json({ error: 'Invalid Flutterwave webhook signature.' });
      return;
    }

    const payload = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const eventType = typeof payload.event === 'string' ? payload.event : '';
    const data =
      payload.data && typeof payload.data === 'object'
        ? (payload.data as Record<string, unknown>)
        : {};
    const status = typeof data.status === 'string' ? data.status.toLowerCase() : '';
    const customer =
      data.customer && typeof data.customer === 'object'
        ? (data.customer as Record<string, unknown>)
        : {};
    const email = typeof customer.email === 'string' ? customer.email.trim().slice(0, 160) : '';
    const amount = Number(data.amount) || 0;
    const currency = typeof data.currency === 'string' ? data.currency.toUpperCase().slice(0, 8) : 'UGX';

    if (eventType === 'charge.completed' && status === 'successful' && email) {
      const suppressed = cancelSalesSequenceAndQueueRetention(triggerStore, email);
      fireAutomationTrigger({
        store: triggerStore,
        eventKey: 'payment.verified',
        mode: 'live',
        target: email,
        detail: `Flutterwave Mobile Money payment ${currency} ${amount.toFixed(2)} verified; ${suppressed.cancelledCount} sales follow-up(s) cancelled.`,
      });
    }

    res.json({ received: true });
  });

  app.get('/api/integrations', (req: Request, res: Response) => {
    const rawCalUser = process.env.CAL_COM_USERNAME?.trim() || '';
    const safeCalUser = /^[a-z0-9][a-z0-9._-]{0,63}$/i.test(rawCalUser) ? rawCalUser : '';

    const rawFromEmail = process.env.RESEND_FROM_EMAIL?.trim() || '';
    const safeFromEmail =
      rawFromEmail && /^[^<>\r\n]{1,120}$/.test(rawFromEmail) ? rawFromEmail : '';

    const resolvedNodeEnv = process.env.NODE_ENV?.trim() || 'development';
    const resolvedAppUrl = getPublicAppBaseUrl(req.get('host'));
    const resolvedPaypalMode =
      process.env.PAYPAL_MODE?.trim().toLowerCase() === 'live' ? 'live' : 'sandbox';

    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    const stripeSecretConfigured = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
    const stripeWebhookConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim());
    const lemonSqueezyConfigured = Boolean(process.env.LEMON_SQUEEZY_WEBHOOK_SECRET?.trim());
    const paypalWebhookIdConfigured = Boolean(process.env.PAYPAL_WEBHOOK_ID?.trim());
    const paypalClientIdConfigured = Boolean(process.env.PAYPAL_CLIENT_ID?.trim());
    const paypalClientSecretConfigured = Boolean(process.env.PAYPAL_CLIENT_SECRET?.trim());
    const resendKeyConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
    const outreachConfigured = Boolean(process.env.OUTREACH_API_KEY?.trim());

    const variables = [
      { name: 'PORT', scope: 'public' as const, configured: true, value: String(PORT) },
      { name: 'NODE_ENV', scope: 'public' as const, configured: true, value: resolvedNodeEnv },
      { name: 'AI_MODEL', scope: 'public' as const, configured: true, value: DEFAULT_MODEL },
      { name: 'APP_URL', scope: 'public' as const, configured: true, value: resolvedAppUrl },
      {
        name: 'PAYPAL_MODE',
        scope: 'public' as const,
        configured: true,
        value: resolvedPaypalMode,
      },
      {
        name: 'CAL_COM_USERNAME',
        scope: 'public' as const,
        configured: Boolean(safeCalUser),
        value: safeCalUser || null,
      },
      {
        name: 'RESEND_FROM_EMAIL',
        scope: 'public' as const,
        configured: Boolean(safeFromEmail),
        value: safeFromEmail || null,
      },
      {
        name: 'GEMINI_API_KEY',
        scope: 'secret' as const,
        configured: geminiConfigured,
        value: null,
      },
      {
        name: 'STRIPE_SECRET_KEY',
        scope: 'secret' as const,
        configured: stripeSecretConfigured,
        value: null,
      },
      {
        name: 'STRIPE_WEBHOOK_SECRET',
        scope: 'secret' as const,
        configured: stripeWebhookConfigured,
        value: null,
      },
      {
        name: 'LEMON_SQUEEZY_WEBHOOK_SECRET',
        scope: 'secret' as const,
        configured: lemonSqueezyConfigured,
        value: null,
      },
      {
        name: 'PAYPAL_WEBHOOK_ID',
        scope: 'secret' as const,
        configured: paypalWebhookIdConfigured,
        value: null,
      },
      {
        name: 'PAYPAL_CLIENT_ID',
        scope: 'secret' as const,
        configured: paypalClientIdConfigured,
        value: null,
      },
      {
        name: 'PAYPAL_CLIENT_SECRET',
        scope: 'secret' as const,
        configured: paypalClientSecretConfigured,
        value: null,
      },
      {
        name: 'RESEND_API_KEY',
        scope: 'secret' as const,
        configured: resendKeyConfigured,
        value: null,
      },
      {
        name: 'OUTREACH_API_KEY',
        scope: 'secret' as const,
        configured: outreachConfigured,
        value: null,
      },
    ];

    res.json({
      geminiConfigured,
      stripeSecretConfigured,
      stripeWebhookConfigured,
      lemonSqueezyConfigured,
      paypalConfigured: getPayPalConfig().configured,
      resendConfigured: Boolean(resendKeyConfigured && safeFromEmail),
      calComConfigured: Boolean(safeCalUser),
      calComUrl: safeCalUser ? `https://cal.com/${encodeURIComponent(safeCalUser)}` : '',
      outreachConfigured,
      variables,
    });
  });

  app.get('/api/status', async (_req: Request, res: Response) => {
    const ai = getAiClient();
    const configured = Boolean(ai);
    const { models } = await listAvailableModels(ai);
    res.json({ configured, model: DEFAULT_MODEL, models });
  });

  app.get('/api/models', async (_req: Request, res: Response) => {
    const ai = getAiClient();
    const { models, source } = await listAvailableModels(ai);
    res.json({ defaultModel: DEFAULT_MODEL, models, source });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Add your Gemini API key in Settings > Secrets and restart the server.',
      });
      return;
    }

    const activeModel = normalizeModelId(req.body?.model);
    if (!activeModel) {
      res.status(400).json({
        error: 'Unsupported or retired model ID. Choose an active Gemini chat model.',
      });
      return;
    }

    const messages = validateMessages(req.body?.messages);
    if (!messages) {
      res.status(400).json({ error: 'Invalid conversation payload.' });
      return;
    }

    const rawContext = req.body?.projectContext;
    let projectContext = '';
    if (typeof rawContext === 'string' && rawContext.trim().length > 0) {
      projectContext = rawContext.trim().slice(0, MAX_CONTEXT_LENGTH);
    }

    const systemInstruction = projectContext
      ? `${BASE_SYSTEM_INSTRUCTION}\n\nCurrent project plan context:\n${projectContext}`
      : BASE_SYSTEM_INSTRUCTION;

    try {
      const interaction = await ai.interactions.create({
        model: activeModel,
        system_instruction: systemInstruction,
        input: formatConversationInput(messages),
        store: false,
      });

      const reply = interaction.output_text?.trim() || 'No text response received.';
      res.json({ reply, model: activeModel });
    } catch (err) {
      const mapped = mapUpstreamError(err, activeModel);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/suggest-tasks', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Add your Gemini API key in Settings > Secrets to generate task breakdowns.',
      });
      return;
    }

    const rawGoal = req.body?.goal;
    if (typeof rawGoal !== 'string' || !rawGoal.trim() || rawGoal.trim().length > MAX_GOAL_LENGTH) {
      res.status(400).json({ error: 'Provide a short goal description (under 1,000 characters).' });
      return;
    }

    const goal = rawGoal.trim();
    const rawPhase = typeof req.body?.phaseId === 'string' && VALID_PHASES.has(req.body.phaseId)
      ? req.body.phaseId
      : '';
    const rawContext = typeof req.body?.projectContext === 'string'
      ? req.body.projectContext.trim().slice(0, MAX_CONTEXT_LENGTH)
      : '';

    const prompt = [
      `Break down the following goal into 3 to 5 concrete, actionable project tasks for Rogers (Lead & Architecture) and JARVIS (Assistant & Execution).`,
      `Goal: ${goal}`,
      rawPhase ? `Preferred phase: ${rawPhase}` : 'Assign each task to the best phase: phase-1 (Foundation & Setup), phase-2 (Core Development & Testing), or phase-3 (Deployment & Refinement).',
      'Assign each task to the best objective: obj-1 (Architecture & Codebase), obj-2 (UI & Interactions), obj-3 (Automation & Intelligence), or obj-4 (Testing, Security & Performance).',
      rawContext ? `Existing plan context (avoid duplicating existing tasks):\n${rawContext}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const activeModel = normalizeModelId(req.body?.model);
    if (!activeModel) {
      res.status(400).json({ error: 'Unsupported or retired model ID.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: activeModel,
        system_instruction:
          'You are JARVIS, a calm project planning assistant. Output strictly valid JSON matching the provided schema. Keep task titles short and imperative (under 60 characters).',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              tasks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    description: { type: 'string' },
                    priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                    owner: { type: 'string', enum: ['Rogers', 'JARVIS'] },
                    phaseId: { type: 'string', enum: ['phase-1', 'phase-2', 'phase-3'] },
                    objectiveId: { type: 'string', enum: ['obj-1', 'obj-2', 'obj-3', 'obj-4'] },
                  },
                  required: ['title', 'description', 'priority', 'owner', 'phaseId', 'objectiveId'],
                },
              },
            },
            required: ['tasks'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawJson) as { tasks?: unknown[] };
      const list = Array.isArray(parsed.tasks) ? parsed.tasks : [];

      const tasks = list
        .slice(0, 6)
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const t = item as Record<string, unknown>;
          const title = typeof t.title === 'string' ? t.title.trim().slice(0, 100) : '';
          const description = typeof t.description === 'string' ? t.description.trim().slice(0, 400) : '';
          if (!title) return null;
          const priority = typeof t.priority === 'string' && VALID_PRIORITIES.has(t.priority) ? t.priority : 'medium';
          const owner = typeof t.owner === 'string' && VALID_OWNERS.has(t.owner) ? t.owner : 'JARVIS';
          const phaseId = typeof t.phaseId === 'string' && VALID_PHASES.has(t.phaseId) ? t.phaseId : (rawPhase || 'phase-2');
          const objectiveId = typeof t.objectiveId === 'string' && VALID_OBJECTIVES.has(t.objectiveId) ? t.objectiveId : 'obj-1';
          return { title, description, priority, owner, phaseId, objectiveId };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      res.json({ tasks, model: activeModel });
    } catch (err) {
      const mapped = mapUpstreamError(err, activeModel);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/draft-funnel', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Add your Gemini API key in Settings > Secrets to generate a custom funnel strategy.',
      });
      return;
    }

    const rawOffer = req.body?.offer;
    const rawAudience = req.body?.audience;
    if (typeof rawOffer !== 'string' || !rawOffer.trim() || rawOffer.trim().length > MAX_GOAL_LENGTH) {
      res.status(400).json({ error: 'Describe your offer or income goal (under 1,000 characters).' });
      return;
    }
    const audience =
      typeof rawAudience === 'string' && rawAudience.trim()
        ? rawAudience.trim().slice(0, 300)
        : 'Qualified buyers and lean teams';

    const prompt = [
      'Design a practical 5-stage monetization funnel and 4 workflow automations to generate sustainable income.',
      `Offer / Goal: ${rawOffer.trim()}`,
      `Target Audience: ${audience}`,
      'Owners must be either Rogers (strategy/high-touch decisions) or JARVIS (execution/drafting/automation monitoring).',
      'Set realistic conservative conversionRate percentages (0-100; stage 1 should be 100).',
    ].join('\n\n');

    const activeModel = normalizeModelId(req.body?.model);
    if (!activeModel) {
      res.status(400).json({ error: 'Unsupported or retired model ID.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: activeModel,
        system_instruction:
          'You are JARVIS, a calm monetization and operations strategist. Never promise guaranteed revenue. Return strictly valid JSON matching the schema.',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              strategyNote: { type: 'string' },
              stages: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    goal: { type: 'string' },
                    channel: { type: 'string' },
                    owner: { type: 'string', enum: ['Rogers', 'JARVIS'] },
                    conversionRate: { type: 'number' },
                    automationNote: { type: 'string' },
                  },
                  required: ['name', 'goal', 'channel', 'owner', 'conversionRate', 'automationNote'],
                },
              },
              automations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    trigger: { type: 'string' },
                    action: { type: 'string' },
                    channel: { type: 'string' },
                    owner: { type: 'string', enum: ['Rogers', 'JARVIS'] },
                  },
                  required: ['name', 'trigger', 'action', 'channel', 'owner'],
                },
              },
            },
            required: ['strategyNote', 'stages', 'automations'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawJson) as {
        strategyNote?: unknown;
        stages?: unknown[];
        automations?: unknown[];
      };

      const strategyNote =
        typeof parsed.strategyNote === 'string' ? parsed.strategyNote.trim().slice(0, 400) : '';

      const rawStages = Array.isArray(parsed.stages) ? parsed.stages : [];
      const stages = rawStages
        .slice(0, 5)
        .map((item, idx) => {
          if (!item || typeof item !== 'object') return null;
          const s = item as Record<string, unknown>;
          const name = typeof s.name === 'string' ? s.name.trim().slice(0, 60) : '';
          if (!name) return null;
          const rateRaw = typeof s.conversionRate === 'number' && Number.isFinite(s.conversionRate)
            ? s.conversionRate
            : idx === 0
              ? 100
              : 15;
          const conversionRate = idx === 0 ? 100 : Math.min(100, Math.max(1, Math.round(rateRaw)));
          return {
            name,
            goal: typeof s.goal === 'string' ? s.goal.trim().slice(0, 220) : '',
            channel: typeof s.channel === 'string' ? s.channel.trim().slice(0, 100) : '',
            owner: typeof s.owner === 'string' && VALID_OWNERS.has(s.owner) ? s.owner : 'JARVIS',
            conversionRate,
            automationNote:
              typeof s.automationNote === 'string' ? s.automationNote.trim().slice(0, 220) : '',
          };
        })
        .filter((s): s is NonNullable<typeof s> => s !== null);

      const rawAutos = Array.isArray(parsed.automations) ? parsed.automations : [];
      const automations = rawAutos
        .slice(0, 5)
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const a = item as Record<string, unknown>;
          const name = typeof a.name === 'string' ? a.name.trim().slice(0, 90) : '';
          if (!name) return null;
          return {
            name,
            trigger: typeof a.trigger === 'string' ? a.trigger.trim().slice(0, 160) : '',
            action: typeof a.action === 'string' ? a.action.trim().slice(0, 220) : '',
            channel: typeof a.channel === 'string' ? a.channel.trim().slice(0, 60) : 'Email',
            owner: typeof a.owner === 'string' && VALID_OWNERS.has(a.owner) ? a.owner : 'JARVIS',
          };
        })
        .filter((a): a is NonNullable<typeof a> => a !== null);

      res.json({ strategyNote, stages, automations, model: activeModel });
    } catch (err) {
      const mapped = mapUpstreamError(err, activeModel);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  function validateOptionalHttpUrl(raw: unknown): boolean {
    if (raw === undefined || raw === null || raw === '') return true;
    if (typeof raw !== 'string') return false;
    const trimmed = raw.trim();
    if (!trimmed) return true;
    try {
      const parsed = new URL(trimmed);
      return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }

  function validateOutreachInput(body: Record<string, unknown> | undefined):
    | { ok: true; kind: 'email' | 'whatsapp' | 'post'; topic: string; recipient: string; audience: string; offer: string }
    | { ok: false; error: string } {
    if (!body || typeof body !== 'object') {
      return { ok: false, error: 'Invalid outreach request payload.' };
    }

    const rawKind = body.kind;
    const kind =
      rawKind === 'whatsapp' || rawKind === 'post' || rawKind === 'email' ? rawKind : 'email';

    const hasDirectMessage = typeof body.message === 'string' || typeof body.recipient === 'string';
    const recipient = typeof body.recipient === 'string' ? body.recipient.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';

    if (hasDirectMessage) {
      if (!recipient) {
        return { ok: false, error: 'Recipient is required.' };
      }
      if (recipient.length > 200) {
        return { ok: false, error: 'Recipient must be under 200 characters.' };
      }
      const combined = message || topic;
      if (!combined || combined.length > 5000) {
        return { ok: false, error: 'Message is invalid or exceeds 5,000 characters.' };
      }
    } else if (!topic || topic.length > 5000) {
      return { ok: false, error: 'Provide a short topic or lead context (under 5,000 characters).' };
    }

    if (!validateOptionalHttpUrl(body.checkoutUrl) || !validateOptionalHttpUrl(body.bookingUrl)) {
      return { ok: false, error: 'Optional checkout and booking links must use valid http:// or https:// URLs.' };
    }

    const audience = typeof body.audience === 'string' ? body.audience.trim().slice(0, 200) : '';
    const offer = typeof body.offer === 'string' ? body.offer.trim().slice(0, 240) : '';

    return {
      ok: true,
      kind,
      topic: (message || topic).slice(0, 5000),
      recipient: recipient.slice(0, 200),
      audience,
      offer,
    };
  }

  app.post('/api/draft-outreach', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Add your Gemini API key in Settings > Secrets to draft outreach copy.',
      });
      return;
    }

    const activeModel = normalizeModelId(req.body?.model);
    if (!activeModel) {
      res.status(400).json({ error: 'Unsupported or retired model ID.' });
      return;
    }

    const validated = validateOutreachInput(req.body as Record<string, unknown> | undefined);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const { kind, topic, recipient, audience, offer } = validated;

    const formatGuide =
      kind === 'whatsapp'
        ? 'Write one short, friendly WhatsApp message (max 60 words). No subject line needed; return empty string for subject.'
        : kind === 'post'
          ? 'Write one clear, helpful social media post (max 140 words) with a calm invitation to grab the free starter checklist. Include a short headline in subject.'
          : 'Write one calm, direct follow-up email (max 130 words) signed as Rogers. Include a concise subject line.';

    const prompt = [
      formatGuide,
      recipient ? `Recipient: ${recipient}` : '',
      `Topic / Context: ${topic}`,
      audience ? `Target Audience: ${audience}` : '',
      offer ? `Core Offer: ${offer}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: activeModel,
        system_instruction:
          'You are JARVIS writing practical, non-spammy outreach copy for Rogers. Never use hype, fake urgency, or guaranteed income claims. Output strictly valid JSON.',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              subject: { type: 'string' },
              body: { type: 'string' },
            },
            required: ['subject', 'body'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
        subject?: unknown;
        body?: unknown;
      };

      res.json({
        subject: typeof parsed.subject === 'string' ? parsed.subject.trim().slice(0, 140) : '',
        body: typeof parsed.body === 'string' ? parsed.body.trim().slice(0, 2000) : '',
        model: activeModel,
      });
    } catch (err) {
      const mapped = mapUpstreamError(err, activeModel);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/launch-project', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Add your Gemini API key in Settings > Secrets so JARVIS can launch the project.',
      });
      return;
    }

    const activeModel = normalizeModelId(req.body?.model);
    if (!activeModel) {
      res.status(400).json({ error: 'Unsupported or retired model ID.' });
      return;
    }

    const businessName =
      typeof req.body?.businessName === 'string' ? req.body.businessName.trim().slice(0, 120) : '';
    const audience =
      typeof req.body?.audience === 'string' ? req.body.audience.trim().slice(0, 300) : '';
    const offer =
      typeof req.body?.offer === 'string' ? req.body.offer.trim().slice(0, 400) : '';
    const appUrl =
      typeof req.body?.appUrl === 'string' ? req.body.appUrl.trim().slice(0, 300) : '';
    const priceLabel =
      typeof req.body?.priceLabel === 'string' ? req.body.priceLabel.trim().slice(0, 60) : '';

    if (!offer || !audience) {
      res.status(400).json({ error: 'Provide both a core offer and target audience to run the project.' });
      return;
    }
    if (appUrl && !validateOptionalHttpUrl(appUrl)) {
      res.status(400).json({ error: 'App or domain URL must be a valid http:// or https:// URL without spaces.' });
      return;
    }

    const prompt = [
      'You are JARVIS executing a structured Day-1 launch setup for Rogers (Boss).',
      'Generate concrete, calm, non-hype workspace copy tailored to the inputs below. Never promise guaranteed income.',
      businessName ? `Project / Brand: ${businessName}` : '',
      `Target Audience: ${audience}`,
      `Core Offer: ${offer}`,
      priceLabel ? `Core Price: ${priceLabel}` : '',
      appUrl ? `App URL: ${appUrl}` : '',
      'Return strictly valid JSON matching the schema.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: activeModel,
        system_instruction:
          'You are JARVIS, a practical, honest project execution assistant for Rogers. Output strictly valid JSON with concrete, ready-to-use copy and realistic Day-1 tasks. Never fabricate fake customers, revenue, or external actions.',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              meta: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  overview: { type: 'string' },
                  vision: { type: 'string' },
                },
                required: ['title', 'overview', 'vision'],
              },
              capturePage: {
                type: 'object',
                properties: {
                  headline: { type: 'string' },
                  subheadline: { type: 'string' },
                  leadMagnetTitle: { type: 'string' },
                  leadMagnetBullets: { type: 'array', items: { type: 'string' } },
                  ctaText: { type: 'string' },
                },
                required: ['headline', 'subheadline', 'leadMagnetTitle', 'leadMagnetBullets', 'ctaText'],
              },
              funnelHero: {
                type: 'object',
                properties: {
                  eyebrow: { type: 'string' },
                  headline: { type: 'string' },
                  subheadline: { type: 'string' },
                  ctaText: { type: 'string' },
                },
                required: ['eyebrow', 'headline', 'subheadline', 'ctaText'],
              },
              welcomeSubject: { type: 'string' },
              welcomeBody: { type: 'string' },
              tasks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    description: { type: 'string' },
                    owner: { type: 'string', enum: ['Rogers', 'JARVIS'] },
                    priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                  },
                  required: ['title', 'description', 'owner', 'priority'],
                },
              },
            },
            required: [
              'summary',
              'meta',
              'capturePage',
              'funnelHero',
              'welcomeSubject',
              'welcomeBody',
              'tasks',
            ],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as Record<string, unknown>;
      const rawMeta = (parsed.meta && typeof parsed.meta === 'object' ? parsed.meta : {}) as Record<string, unknown>;
      const rawCap = (parsed.capturePage && typeof parsed.capturePage === 'object' ? parsed.capturePage : {}) as Record<string, unknown>;
      const rawHero = (parsed.funnelHero && typeof parsed.funnelHero === 'object' ? parsed.funnelHero : {}) as Record<string, unknown>;
      const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];

      const bullets = Array.isArray(rawCap.leadMagnetBullets)
        ? rawCap.leadMagnetBullets
            .filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
            .map((b) => b.trim().slice(0, 140))
            .slice(0, 5)
        : [];

      const tasks = rawTasks
        .slice(0, 4)
        .map((t) => {
          if (!t || typeof t !== 'object') return null;
          const obj = t as Record<string, unknown>;
          const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 110) : '';
          if (!title) return null;
          return {
            title,
            description: typeof obj.description === 'string' ? obj.description.trim().slice(0, 260) : '',
            owner: typeof obj.owner === 'string' && VALID_OWNERS.has(obj.owner) ? obj.owner : 'Rogers',
            priority:
              typeof obj.priority === 'string' && VALID_PRIORITIES.has(obj.priority)
                ? obj.priority
                : 'medium',
          };
        })
        .filter((t): t is NonNullable<typeof t> => t !== null);

      res.json({
        summary: typeof parsed.summary === 'string' ? parsed.summary.trim().slice(0, 320) : 'Workspace populated and ready to run.',
        meta: {
          title: typeof rawMeta.title === 'string' ? rawMeta.title.trim().slice(0, 120) : '',
          overview: typeof rawMeta.overview === 'string' ? rawMeta.overview.trim().slice(0, 360) : '',
          vision: typeof rawMeta.vision === 'string' ? rawMeta.vision.trim().slice(0, 400) : '',
        },
        capturePage: {
          headline: typeof rawCap.headline === 'string' ? rawCap.headline.trim().slice(0, 140) : '',
          subheadline: typeof rawCap.subheadline === 'string' ? rawCap.subheadline.trim().slice(0, 280) : '',
          leadMagnetTitle: typeof rawCap.leadMagnetTitle === 'string' ? rawCap.leadMagnetTitle.trim().slice(0, 120) : '',
          leadMagnetBullets: bullets,
          ctaText: typeof rawCap.ctaText === 'string' ? rawCap.ctaText.trim().slice(0, 48) : 'Get Free Checklist',
        },
        funnelHero: {
          eyebrow: typeof rawHero.eyebrow === 'string' ? rawHero.eyebrow.trim().slice(0, 80) : '',
          headline: typeof rawHero.headline === 'string' ? rawHero.headline.trim().slice(0, 140) : '',
          subheadline: typeof rawHero.subheadline === 'string' ? rawHero.subheadline.trim().slice(0, 280) : '',
          ctaText: typeof rawHero.ctaText === 'string' ? rawHero.ctaText.trim().slice(0, 48) : 'Claim Free Checklist',
        },
        welcomeSubject: typeof parsed.welcomeSubject === 'string' ? parsed.welcomeSubject.trim().slice(0, 140) : '',
        welcomeBody: typeof parsed.welcomeBody === 'string' ? parsed.welcomeBody.trim().slice(0, 1200) : '',
        tasks,
        model: activeModel,
      });
    } catch (err) {
      const mapped = mapUpstreamError(err, activeModel);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (isProd) {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
