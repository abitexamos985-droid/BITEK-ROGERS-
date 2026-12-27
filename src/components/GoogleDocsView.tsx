import { useState, useEffect, useCallback } from 'react';
import type { User } from 'firebase/auth';
import {
  ExternalLink,
  FilePlus2,
  FileText,
  Loader2,
  LogOut,
  PencilLine,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ProjectPlanState } from '../types';
import {
  GoogleApiError,
  appendToGoogleDoc,
  buildApexFunnelExportText,
  createGoogleDoc,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
  listGoogleDocs,
  readGoogleDoc,
  replaceGoogleDocContent,
  trashGoogleDoc,
  type GoogleDocDetail,
  type GoogleDocSummary,
} from '../lib/googleDocs';

interface GoogleDocsViewProps {
  plan: ProjectPlanState;
}

type PendingMutation =
  | { kind: 'replace'; docId: string; docTitle: string; newText: string; endIndex: number }
  | { kind: 'append'; docId: string; docTitle: string; textToAppend: string; endIndex: number }
  | { kind: 'trash'; docId: string; docTitle: string };

function GoogleLogoSvg() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="w-4 h-4 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
  );
}

export function GoogleDocsView({ plan }: GoogleDocsViewProps) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [docs, setDocs] = useState<GoogleDocSummary[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [listError, setListError] = useState<string | null>(null);

  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<GoogleDocDetail | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const [editMode, setEditMode] = useState(false);
  const [editDraft, setEditDraft] = useState('');
  const [appendDraft, setAppendDraft] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocBody, setNewDocBody] = useState('');
  const [creating, setCreating] = useState(false);

  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(null);
  const [mutating, setMutating] = useState(false);

  const handleAuthExpired = useCallback((message: string) => {
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice(message);
    setDocs([]);
    setActiveDoc(null);
    setSelectedDocId(null);
  }, []);

  const fetchDocs = useCallback(
    async (accessToken: string, query = '') => {
      setLoadingDocs(true);
      setListError(null);
      try {
        const files = await listGoogleDocs(accessToken, query);
        setDocs(files);
      } catch (err) {
        if (err instanceof GoogleApiError && err.status === 401) {
          handleAuthExpired(err.message);
          return;
        }
        setListError(err instanceof Error ? err.message : 'Unable to load Google Docs.');
      } finally {
        setLoadingDocs(false);
      }
    },
    [handleAuthExpired]
  );

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        void fetchDocs(accessToken);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [fetchDocs]);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        setStatusMessage(null);
        await fetchDocs(result.accessToken, searchQuery);
      }
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await googleSignOut();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setDocs([]);
    setActiveDoc(null);
    setSelectedDocId(null);
    setEditMode(false);
    setStatusMessage(null);
  };

  const handleOpenDoc = async (docId: string) => {
    if (!token) return;
    setSelectedDocId(docId);
    setLoadingDoc(true);
    setDocError(null);
    setEditMode(false);
    setAppendDraft('');
    setStatusMessage(null);
    try {
      const detail = await readGoogleDoc(token, docId);
      setActiveDoc(detail);
      setEditDraft(detail.plainText);
    } catch (err) {
      if (err instanceof GoogleApiError && err.status === 401) {
        handleAuthExpired(err.message);
        return;
      }
      setDocError(err instanceof Error ? err.message : 'Unable to open this document.');
      setActiveDoc(null);
    } finally {
      setLoadingDoc(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    void fetchDocs(token, searchQuery);
  };

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newDocTitle.trim()) return;
    setCreating(true);
    setDocError(null);
    setStatusMessage(null);
    try {
      const created = await createGoogleDoc(token, newDocTitle, newDocBody);
      setCreateOpen(false);
      setNewDocTitle('');
      setNewDocBody('');
      setActiveDoc(created);
      setSelectedDocId(created.documentId);
      setEditDraft(created.plainText);
      setStatusMessage(`Created "${created.title}" in Google Docs.`);
      await fetchDocs(token, searchQuery);
    } catch (err) {
      if (err instanceof GoogleApiError && err.status === 401) {
        handleAuthExpired(err.message);
        return;
      }
      setDocError(err instanceof Error ? err.message : 'Failed to create document.');
    } finally {
      setCreating(false);
    }
  };

  const handleExportApexFunnelDoc = async () => {
    if (!token) return;
    setCreating(true);
    setDocError(null);
    setStatusMessage(null);
    try {
      const dateStr = new Date().toISOString().slice(0, 10);
      const title = `${plan.funnelBuilder.funnelName || 'Apex Funnel'} — Brief & Scripts (${dateStr})`;
      const body = buildApexFunnelExportText(plan);
      const created = await createGoogleDoc(token, title, body);
      setActiveDoc(created);
      setSelectedDocId(created.documentId);
      setEditDraft(created.plainText);
      setStatusMessage(`Exported your Apex Funnel plan to "${created.title}".`);
      await fetchDocs(token, searchQuery);
    } catch (err) {
      if (err instanceof GoogleApiError && err.status === 401) {
        handleAuthExpired(err.message);
        return;
      }
      setDocError(err instanceof Error ? err.message : 'Failed to export plan to Google Docs.');
    } finally {
      setCreating(false);
    }
  };

  const executeConfirmedMutation = async () => {
    if (!pendingMutation || !token) return;
    setMutating(true);
    setDocError(null);
    setStatusMessage(null);
    try {
      if (pendingMutation.kind === 'replace') {
        const updated = await replaceGoogleDocContent(
          token,
          pendingMutation.docId,
          pendingMutation.newText,
          pendingMutation.endIndex
        );
        setActiveDoc(updated);
        setEditDraft(updated.plainText);
        setEditMode(false);
        setStatusMessage(`Updated "${updated.title}".`);
      } else if (pendingMutation.kind === 'append') {
        const updated = await appendToGoogleDoc(
          token,
          pendingMutation.docId,
          pendingMutation.textToAppend,
          pendingMutation.endIndex
        );
        setActiveDoc(updated);
        setEditDraft(updated.plainText);
        setAppendDraft('');
        setStatusMessage(`Appended text to "${updated.title}".`);
      } else if (pendingMutation.kind === 'trash') {
        await trashGoogleDoc(token, pendingMutation.docId);
        setStatusMessage(`Moved "${pendingMutation.docTitle}" to Trash in Google Drive.`);
        setActiveDoc(null);
        setSelectedDocId(null);
        await fetchDocs(token, searchQuery);
      }
    } catch (err) {
      if (err instanceof GoogleApiError && err.status === 401) {
        handleAuthExpired(err.message);
        return;
      }
      setDocError(err instanceof Error ? err.message : 'Google Docs update failed.');
    } finally {
      setMutating(false);
      setPendingMutation(null);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-12 flex items-center justify-center gap-3 text-sm text-[#6B7280]">
        <Loader2 className="w-4 h-4 animate-spin text-[#1E3A5F]" />
        <span>Checking Google Docs connection...</span>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <section className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
            Google Docs
          </h1>
          <p className="text-sm text-[#4B5563] max-w-[65ch]">
            Connect your Google account to browse, read, edit, and export your Apex Funnel briefs, scripts, and roadmaps directly in Google Docs.
          </p>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-xl p-8 sm:p-10 max-w-xl space-y-6">
          <div className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Connect Google Docs & Google Drive
            </h2>
            <p className="text-sm text-[#4B5563] leading-relaxed">
              With your permission, Apex Funnel accesses your Google Docs and Google Drive files so you can open existing documents, save new drafts, update content with confirmation, or move documents to Trash.
            </p>
          </div>

          <ul className="space-y-2 text-xs text-[#4B5563] border-t border-b border-[#ECEFF3] py-4">
            <li>• Browse and search your real Google Docs documents</li>
            <li>• Create new docs or export your Apex Funnel plan and scripts in one click</li>
            <li>• Update, append, or trash documents only after explicit confirmation</li>
          </ul>

          {authNotice && (
            <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]">
              {authNotice}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleSignIn()}
            disabled={isLoggingIn}
            className="inline-flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg border border-[#747775] bg-white text-sm font-medium text-[#1F1F1F] hover:bg-[#F8F9FA] active:bg-[#EFEFEF] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {isLoggingIn ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" />
            ) : (
              <GoogleLogoSvg />
            )}
            <span>{isLoggingIn ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
            Google Docs
          </h1>
          <p className="text-xs text-[#6B7280] truncate">
            Connected as {user?.email || user?.displayName || 'Google Account'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleExportApexFunnelDoc()}
            disabled={creating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>Export Apex Funnel</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setNewDocTitle('');
              setNewDocBody('');
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] whitespace-nowrap cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>New Doc</span>
          </button>
          <button
            type="button"
            onClick={() => token && void fetchDocs(token, searchQuery)}
            disabled={loadingDocs}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDocs ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#4B5563] hover:text-[#111827] hover:bg-[#F7F8FA] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#065F46] flex items-center justify-between gap-2">
          <span>{statusMessage}</span>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setStatusMessage(null)}
            className="text-[#065F46] hover:opacity-75 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {(listError || docError) && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs font-medium text-[#991B1B]">
          {docError || listError}
        </div>
      )}

      {/* Split Browser & Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Document List */}
        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
          <form onSubmit={handleSearchSubmit} className="p-3 border-b border-[#ECEFF3] flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Google Docs by title..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] cursor-pointer"
            >
              Search
            </button>
          </form>

          {loadingDocs ? (
            <div className="p-4 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse space-y-1.5">
                  <div className="h-3.5 bg-[#ECEFF3] rounded w-3/4" />
                  <div className="h-3 bg-[#F3F4F6] rounded w-1/3" />
                </div>
              ))}
            </div>
          ) : docs.length === 0 ? (
            <div className="px-6 py-10 text-center space-y-1.5">
              <FileText className="w-6 h-6 text-[#9CA3AF] mx-auto" />
              <p className="text-sm font-medium text-[#111827]">No Google Docs found</p>
              <p className="text-xs text-[#6B7280]">
                {searchQuery.trim()
                  ? 'Try another search term or clear your filter.'
                  : 'Create a new doc or click Export Apex Funnel above.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#ECEFF3] max-h-[560px] overflow-y-auto">
              {docs.map((doc) => {
                const isSelected = selectedDocId === doc.id;
                return (
                  <li key={doc.id}>
                    <button
                      type="button"
                      onClick={() => void handleOpenDoc(doc.id)}
                      className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#EEF2F6]' : 'hover:bg-[#FAFBFC]'
                      }`}
                    >
                      <FileText
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isSelected ? 'text-[#1E3A5F]' : 'text-[#6B7280]'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#111827] truncate">{doc.name}</p>
                        <p className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                          Updated {doc.modifiedTime ? doc.modifiedTime.slice(0, 10) : '—'}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Document Reader & Editor */}
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-xl overflow-hidden min-h-[400px] flex flex-col">
          {loadingDoc ? (
            <div className="p-8 space-y-3 flex-1">
              <div className="animate-pulse h-5 bg-[#ECEFF3] rounded w-1/2" />
              <div className="animate-pulse h-3.5 bg-[#F3F4F6] rounded w-full" />
              <div className="animate-pulse h-3.5 bg-[#F3F4F6] rounded w-5/6" />
              <div className="animate-pulse h-3.5 bg-[#F3F4F6] rounded w-4/6" />
            </div>
          ) : !activeDoc ? (
            <div className="p-12 text-center flex-1 flex flex-col items-center justify-center space-y-2">
              <FileText className="w-7 h-7 text-[#9CA3AF]" />
              <p className="text-sm font-medium text-[#111827]">Select a document to view</p>
              <p className="text-xs text-[#6B7280] max-w-[40ch]">
                Pick any Google Doc from the list on the left, create a blank document, or export your Apex Funnel workspace into a new doc.
              </p>
            </div>
          ) : (
            <>
              <div className="px-6 py-4 border-b border-[#ECEFF3] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-base font-semibold text-[#111827] truncate">
                    {activeDoc.title}
                  </h2>
                  <a
                    href={activeDoc.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline mt-0.5"
                  >
                    <span>Open in Google Docs</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditDraft(activeDoc.plainText);
                      setEditMode((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] cursor-pointer"
                  >
                    <PencilLine className="w-3.5 h-3.5" />
                    <span>{editMode ? 'Cancel Edit' : 'Edit Content'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingMutation({
                        kind: 'trash',
                        docId: activeDoc.documentId,
                        docTitle: activeDoc.title,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FECACA] bg-white text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Trash</span>
                  </button>
                </div>
              </div>

              {editMode ? (
                <div className="p-6 space-y-4 flex-1 flex flex-col">
                  <textarea
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    rows={14}
                    className="w-full flex-1 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] p-3 text-sm text-[#111827] font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditMode(false)}
                      className="px-3.5 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingMutation({
                          kind: 'replace',
                          docId: activeDoc.documentId,
                          docTitle: activeDoc.title,
                          newText: editDraft,
                          endIndex: activeDoc.endIndex,
                        })
                      }
                      className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] cursor-pointer"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-6 space-y-6 flex-1 flex flex-col justify-between">
                  <div className="space-y-2.5 text-sm text-[#1F2937] leading-relaxed">
                    {activeDoc.blocks.length === 0 ? (
                      <p className="text-xs text-[#6B7280] italic">This document is empty.</p>
                    ) : (
                      activeDoc.blocks.map((block, idx) => {
                        if (block.style === 'HEADING_1' || block.style === 'TITLE') {
                          return (
                            <h3 key={idx} className="font-display text-lg font-semibold text-[#111827] pt-1">
                              {block.text}
                            </h3>
                          );
                        }
                        if (block.style === 'HEADING_2' || block.style === 'HEADING_3') {
                          return (
                            <h4 key={idx} className="font-display text-sm font-semibold text-[#111827] pt-1">
                              {block.text}
                            </h4>
                          );
                        }
                        return (
                          <p key={idx} className={block.isBullet ? 'pl-4 relative' : ''}>
                            {block.isBullet && (
                              <span className="absolute left-1 text-[#6B7280]" aria-hidden="true">
                                •
                              </span>
                            )}
                            {block.text}
                          </p>
                        );
                      })
                    )}
                  </div>

                  {/* Append Quick Note */}
                  <div className="pt-4 border-t border-[#ECEFF3] space-y-2">
                    <label htmlFor="gdoc-append-note" className="block text-xs font-medium text-[#374151]">
                      Append text to the end of this document
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="gdoc-append-note"
                        type="text"
                        value={appendDraft}
                        onChange={(e) => setAppendDraft(e.target.value)}
                        placeholder="Add a note, link, or follow-up update..."
                        className="flex-1 rounded-lg border border-[#D8DDE6] bg-[#FAFBFC] px-3 py-2 text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                      />
                      <button
                        type="button"
                        disabled={!appendDraft.trim()}
                        onClick={() =>
                          setPendingMutation({
                            kind: 'append',
                            docId: activeDoc.documentId,
                            docTitle: activeDoc.title,
                            textToAppend: appendDraft,
                            endIndex: activeDoc.endIndex,
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Append</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create New Doc Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close modal backdrop"
            onClick={() => setCreateOpen(false)}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] cursor-pointer"
          />
          <form
            onSubmit={handleCreateDoc}
            className="relative w-full max-w-lg rounded-xl border border-[#E2E6EC] bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#111827]">
                Create New Google Doc
              </h3>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setCreateOpen(false)}
                className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="new-gdoc-title" className="block text-xs font-medium text-[#374151]">
                Document Title
              </label>
              <input
                id="new-gdoc-title"
                type="text"
                required
                value={newDocTitle}
                onChange={(e) => setNewDocTitle(e.target.value)}
                placeholder="Apex Funnel Offer Notes"
                className="w-full rounded-lg border border-[#D8DDE6] px-3 py-2 text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="new-gdoc-body" className="block text-xs font-medium text-[#374151]">
                Initial Content (optional)
              </label>
              <textarea
                id="new-gdoc-body"
                rows={6}
                value={newDocBody}
                onChange={(e) => setNewDocBody(e.target.value)}
                placeholder="Write your draft here..."
                className="w-full rounded-lg border border-[#D8DDE6] px-3 py-2 text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating || !newDocTitle.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] disabled:opacity-60 cursor-pointer"
              >
                {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Create Document</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Explicit Confirmation Modal for Mutations & Destructive Actions */}
      {pendingMutation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Cancel action backdrop"
            onClick={() => !mutating && setPendingMutation(null)}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] cursor-pointer"
          />
          <div className="relative w-full max-w-md rounded-xl border border-[#E2E6EC] bg-white p-6 shadow-xl space-y-4">
            <h3 className="font-display text-base font-semibold text-[#111827]">
              {pendingMutation.kind === 'trash'
                ? 'Move Google Doc to Trash?'
                : pendingMutation.kind === 'replace'
                  ? 'Overwrite Document Content?'
                  : 'Append Text to Google Doc?'}
            </h3>
            <p className="text-sm text-[#4B5563] leading-relaxed">
              {pendingMutation.kind === 'trash'
                ? `This will move "${pendingMutation.docTitle}" to your Google Drive Trash. You can restore it from Drive later if needed.`
                : pendingMutation.kind === 'replace'
                  ? `This will replace the current text inside "${pendingMutation.docTitle}" with your edited draft.`
                  : `This will add your new text to the end of "${pendingMutation.docTitle}".`}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={mutating}
                onClick={() => setPendingMutation(null)}
                className="px-3.5 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] disabled:opacity-60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => void executeConfirmedMutation()}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white disabled:opacity-60 cursor-pointer ${
                  pendingMutation.kind === 'trash'
                    ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                    : 'bg-[#1E3A5F] hover:bg-[#162C47]'
                }`}
              >
                {mutating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {pendingMutation.kind === 'trash' ? 'Move to Trash' : 'Confirm Update'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
