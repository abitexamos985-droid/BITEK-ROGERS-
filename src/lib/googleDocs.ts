import { getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { ProjectPlanState } from '../types';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/documents.readonly',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
] as const;

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
// Strictly in-memory token caching (never persist OAuth access tokens to localStorage or sessionStorage).
let cachedAccessToken: string | null = null;

export function initGoogleAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function googleSignIn(): Promise<{ user: User; accessToken: string } | null> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in did not return an access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function getGoogleAccessToken(): Promise<string | null> {
  return cachedAccessToken;
}

export function clearCachedAccessToken(): void {
  cachedAccessToken = null;
}

export async function googleSignOut(): Promise<void> {
  await auth.signOut();
  cachedAccessToken = null;
}

export class GoogleApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GoogleApiError';
    this.status = status;
  }
}

export interface GoogleDocSummary {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink?: string;
}

export interface GoogleDocBlock {
  style: string;
  text: string;
  isBullet: boolean;
}

export interface GoogleDocDetail {
  documentId: string;
  title: string;
  blocks: GoogleDocBlock[];
  plainText: string;
  endIndex: number;
  webViewLink: string;
}

interface DocsParagraphElement {
  textRun?: { content?: string };
}

interface DocsStructuralElement {
  endIndex?: number;
  paragraph?: {
    paragraphStyle?: { namedStyleType?: string };
    bullet?: Record<string, unknown>;
    elements?: DocsParagraphElement[];
  };
}

interface DocsApiResponse {
  documentId?: string;
  title?: string;
  body?: { content?: DocsStructuralElement[] };
}

async function googleFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    clearCachedAccessToken();
    throw new GoogleApiError('Your Google session expired. Please sign in again.', 401);
  }

  if (!res.ok) {
    let message = `Google API request failed (${res.status}).`;
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      if (typeof errBody?.error?.message === 'string' && errBody.error.message.trim()) {
        message = errBody.error.message.trim();
      }
    } catch {
      // Keep fallback message
    }
    throw new GoogleApiError(message, res.status);
  }

  if (res.status === 204) return {} as T;
  return (await res.json()) as T;
}

export async function listGoogleDocs(
  accessToken: string,
  searchQuery = ''
): Promise<GoogleDocSummary[]> {
  const escaped = searchQuery.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const qParts = ["mimeType='application/vnd.google-apps.document'", 'trashed=false'];
  if (escaped) {
    qParts.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    q: qParts.join(' and '),
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '30',
  });

  const data = await googleFetch<{ files?: GoogleDocSummary[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );

  return Array.isArray(data.files)
    ? data.files.filter((f) => typeof f?.id === 'string' && typeof f?.name === 'string')
    : [];
}

function parseDocResponse(data: DocsApiResponse, fallbackId: string): GoogleDocDetail {
  const content = Array.isArray(data.body?.content) ? data.body!.content! : [];
  const blocks: GoogleDocBlock[] = [];
  let maxEndIndex = 1;

  for (const el of content) {
    if (typeof el.endIndex === 'number' && el.endIndex > maxEndIndex) {
      maxEndIndex = el.endIndex;
    }
    if (!el.paragraph) continue;
    const rawText = (el.paragraph.elements || [])
      .map((pe) => pe.textRun?.content || '')
      .join('');
    const cleaned = rawText.replace(/\n$/, '');
    if (cleaned.length === 0) continue;
    blocks.push({
      style: el.paragraph.paragraphStyle?.namedStyleType || 'NORMAL_TEXT',
      text: cleaned,
      isBullet: Boolean(el.paragraph.bullet),
    });
  }

  const documentId = data.documentId || fallbackId;
  return {
    documentId,
    title: data.title || 'Untitled Document',
    blocks,
    plainText: blocks.map((b) => (b.isBullet ? `• ${b.text}` : b.text)).join('\n'),
    endIndex: maxEndIndex,
    webViewLink: `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit`,
  };
}

export async function readGoogleDoc(
  accessToken: string,
  documentId: string
): Promise<GoogleDocDetail> {
  const data = await googleFetch<DocsApiResponse>(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
    accessToken
  );
  return parseDocResponse(data, documentId);
}

export async function createGoogleDoc(
  accessToken: string,
  title: string,
  initialText = ''
): Promise<GoogleDocDetail> {
  const safeTitle = title.trim().slice(0, 140) || 'Untitled Document';
  const created = await googleFetch<DocsApiResponse>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title: safeTitle }),
    }
  );
  const docId = created.documentId;
  if (!docId) {
    throw new GoogleApiError('Google Docs did not return a document ID.', 500);
  }

  const bodyText = initialText.trim();
  if (bodyText.length > 0) {
    await googleFetch<Record<string, unknown>>(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(docId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: `${bodyText}\n`,
              },
            },
          ],
        }),
      }
    );
  }

  return readGoogleDoc(accessToken, docId);
}

export async function appendToGoogleDoc(
  accessToken: string,
  documentId: string,
  textToAppend: string,
  endIndex: number
): Promise<GoogleDocDetail> {
  const insertAt = Math.max(1, endIndex - 1);
  const payloadText = `\n${textToAppend.trim()}\n`;
  await googleFetch<Record<string, unknown>>(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: insertAt },
              text: payloadText,
            },
          },
        ],
      }),
    }
  );
  return readGoogleDoc(accessToken, documentId);
}

export async function replaceGoogleDocContent(
  accessToken: string,
  documentId: string,
  newText: string,
  endIndex: number
): Promise<GoogleDocDetail> {
  const requests: Array<Record<string, unknown>> = [];
  if (endIndex > 2) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex: endIndex - 1,
        },
      },
    });
  }
  const trimmed = newText.trim();
  if (trimmed.length > 0) {
    requests.push({
      insertText: {
        location: { index: 1 },
        text: `${trimmed}\n`,
      },
    });
  }

  if (requests.length > 0) {
    await googleFetch<Record<string, unknown>>(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      }
    );
  }
  return readGoogleDoc(accessToken, documentId);
}

export async function trashGoogleDoc(accessToken: string, documentId: string): Promise<void> {
  await googleFetch<Record<string, unknown>>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(documentId)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({ trashed: true }),
    }
  );
}

export function buildApexFunnelExportText(plan: ProjectPlanState): string {
  const lines: string[] = [
    plan.meta.title,
    `Exported: ${new Date().toISOString().slice(0, 10)}`,
    '',
    '1. Overview & Vision',
    plan.meta.overview,
    plan.meta.vision,
    '',
    '2. Monetization Strategy',
    `Audience: ${plan.monetization.strategy.targetAudience}`,
    `Core Offer: ${plan.monetization.strategy.coreOffer}`,
    `Positioning: ${plan.monetization.strategy.positioning}`,
    '',
    '3. Pricing Tiers',
    ...plan.monetization.tiers.map(
      (t) => `- ${t.name}: $${t.price} (${t.cadence}) — ${t.description}`
    ),
    '',
    '4. 4-Phase Execution Roadmap',
  ];

  for (const phase of plan.phases) {
    lines.push(`${phase.number}: ${phase.title} [${phase.status}]`);
    lines.push(phase.summary);
    for (const del of phase.deliverables) {
      lines.push(`- [${del.completed ? 'x' : ' '}] ${del.text}`);
    }
    lines.push('');
  }

  lines.push(`5. Funnel Steps (${plan.funnelBuilder.funnelName})`);
  for (const page of plan.funnelBuilder.pages) {
    lines.push(`- ${page.name} (/${page.slug}) — ${page.blocks.length} sections`);
  }
  lines.push('');

  lines.push('6. Follow-Up & Reminder Scripts');
  for (const rem of plan.funnelBuilder.reminders) {
    lines.push(`- ${rem.triggerLabel} (${rem.channel.toUpperCase()}): ${rem.subject}`);
    lines.push(`  ${rem.body}`);
  }

  return lines.join('\n');
}
