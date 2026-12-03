import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, FileText, Image as ImageIcon, MessageCircle, Search, Upload } from 'lucide-react';
import {
  ClientRecord,
  ConversationRecord,
  MediaAttachmentRecord,
  UserRole,
  WhatsAppMessageRecord,
} from '../../types/domain';
import { parseWhatsAppExport, WhatsAppParseResult } from '../../lib/whatsappParser';
import { prepareMediaForUpload } from '../../lib/mediaUtils';
import { mapAppError } from '../../lib/errors';

interface ConversationsViewProps {
  role: UserRole;
  clients: ClientRecord[];
  conversations: ConversationRecord[];
  messages: WhatsAppMessageRecord[];
  attachments: MediaAttachmentRecord[];
  onImportMessages: (params: {
    existingConversationId?: string;
    contactName: string;
    phoneNumber?: string;
    clientId?: string;
    clientCode?: string;
    parsedMessages: WhatsAppParseResult['messages'];
    mediaFilesMap: Map<string, { fileName: string; mimeType: string; sizeBytes: number; dataUrl: string; fileHash: string }>;
    includeImages: boolean;
  }) => Promise<{
    conversationId: string;
    addedCount: number;
    duplicateCount: number;
    imagesImported: number;
    duplicateImagesSkipped: number;
  }>;
  onPreviewAttachment: (att: MediaAttachmentRecord) => void;
}

export const ConversationsView: React.FC<ConversationsViewProps> = ({
  role,
  clients,
  conversations,
  messages,
  attachments,
  onImportMessages,
  onPreviewAttachment,
}) => {
  const [selectedConvId, setSelectedConvId] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [showImporter, setShowImporter] = useState(false);

  const [importMode, setImportMode] = useState<'text_only' | 'text_with_images'>('text_with_images');
  const [parseResult, setParseResult] = useState<WhatsAppParseResult | null>(null);
  const [mediaMap, setMediaMap] = useState<
    Map<string, { fileName: string; mimeType: string; sizeBytes: number; dataUrl: string; fileHash: string }>
  >(new Map());

  const [targetConvId, setTargetConvId] = useState<string>('new');
  const [contactName, setContactName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [clientId, setClientId] = useState('');
  const [identityConfirmed, setIdentityConfirmed] = useState(false);

  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) || conversations[0] || null,
    [conversations, selectedConvId]
  );

  const activeMessages = useMemo(() => {
    if (!selectedConversation) return [];
    const q = chatSearch.trim().toLowerCase();
    return messages
      .filter((m) => m.conversationId === selectedConversation.id)
      .filter((m) => (!q ? true : m.body.toLowerCase().includes(q) || m.sender.toLowerCase().includes(q)))
      .sort((a, b) => a.timestampIso.localeCompare(b.timestampIso));
  }, [chatSearch, messages, selectedConversation]);

  const attachmentsByMessageId = useMemo(() => {
    const map = new Map<string, MediaAttachmentRecord>();
    attachments.forEach((a) => {
      if (a.messageId) map.set(a.messageId, a);
    });
    return map;
  }, [attachments]);

  const duplicatePreview = useMemo(() => {
    if (!parseResult) return { newCount: 0, dupCount: 0 };
    if (targetConvId === 'new') return { newCount: parseResult.messages.length, dupCount: 0 };
    const existingHashes = new Set(
      messages.filter((m) => m.conversationId === targetConvId).map((m) => m.messageHash)
    );
    let dup = 0;
    for (const m of parseResult.messages) {
      if (existingHashes.has(m.messageHash)) dup++;
    }
    return { newCount: parseResult.messages.length - dup, dupCount: dup };
  }, [messages, parseResult, targetConvId]);

  const uncertainIdentityMatch = useMemo(() => {
    if (!parseResult || targetConvId !== 'new') return null;
    const sendersLower = parseResult.detectedSenders.map((s) => s.toLowerCase());
    return (
      conversations.find(
        (c) =>
          sendersLower.includes(c.contactName.toLowerCase()) ||
          (c.phoneNumber && sendersLower.some((s) => s.includes(c.phoneNumber!)))
      ) || null
    );
  }, [conversations, parseResult, targetConvId]);

  const handleTxtUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setImportFeedback(null);
    try {
      const text = await file.text();
      const parsed = parseWhatsAppExport(text);
      setParseResult(parsed);
      setIdentityConfirmed(false);

      const defaultSender = parsed.detectedSenders[0] || file.name.replace(/\.txt$/i, '');
      const matched = conversations.find((c) =>
        parsed.detectedSenders.some((s) => s.toLowerCase() === c.contactName.toLowerCase())
      );
      if (matched) {
        setTargetConvId(matched.id);
        setContactName(matched.contactName);
        setPhoneNumber(matched.phoneNumber || '');
        setClientId(matched.clientId || '');
      } else {
        setTargetConvId('new');
        setContactName(defaultSender);
      }
    } catch (err) {
      setErrorMsg(mapAppError(err, 'Parsing WhatsApp .txt file').userMessage);
    }
  };

  const handleImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    setErrorMsg(null);
    const nextMap = new Map(mediaMap);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const prepared = await prepareMediaForUpload(file);
        nextMap.set(file.name.toLowerCase(), prepared);
      }
      setMediaMap(nextMap);
    } catch (err) {
      setErrorMsg(mapAppError(err, 'Processing export images').userMessage);
    }
  };

  const handleCommitImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parseResult || parseResult.messages.length === 0) return;
    if (uncertainIdentityMatch && !identityConfirmed) {
      setErrorMsg('Potential existing conversation detected. Confirm whether to create a new chat or select the existing conversation.');
      return;
    }

    setImporting(true);
    setErrorMsg(null);
    try {
      const client = clients.find((c) => c.id === clientId);
      const res = await onImportMessages({
        existingConversationId: targetConvId === 'new' ? undefined : targetConvId,
        contactName: contactName.trim() || 'WhatsApp Contact',
        phoneNumber: phoneNumber.trim(),
        clientId: client?.id,
        clientCode: client?.clientCode,
        parsedMessages: parseResult.messages,
        mediaFilesMap: mediaMap,
        includeImages: importMode === 'text_with_images',
      });
      setSelectedConvId(res.conversationId);
      setImportFeedback(
        `Import complete: ${res.addedCount} new messages added, ${res.duplicateCount} duplicates skipped, ${res.imagesImported} images stored (${res.duplicateImagesSkipped} duplicate images skipped).`
      );
      setParseResult(null);
      setMediaMap(new Map());
    } catch (err) {
      setErrorMsg(mapAppError(err, 'Importing WhatsApp messages').userMessage);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">WhatsApp Import &amp; Chat Archives</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Incremental imports append only new messages and preserve historical records verbatim.
          </p>
        </div>

        {role === 'admin' && (
          <button
            type="button"
            onClick={() => setShowImporter((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" />
            {showImporter ? 'Hide Importer' : 'Import WhatsApp Export'}
          </button>
        )}
      </div>

      {importFeedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          <span>{importFeedback}</span>
        </div>
      )}

      {showImporter && role === 'admin' && (
        <form
          onSubmit={(e) => void handleCommitImport(e)}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Import WhatsApp Export (.txt &amp; optional images)</h3>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setImportMode('text_only')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  importMode === 'text_only'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Text Only
              </button>
              <button
                type="button"
                onClick={() => setImportMode('text_with_images')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  importMode === 'text_with_images'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Text with Images
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 p-5 text-center hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/40">
              <FileText className="h-6 w-6 text-slate-400" />
              <span className="mt-2 text-xs font-medium text-slate-900 dark:text-white">
                Select WhatsApp Chat Export (.txt)
              </span>
              <span className="mt-0.5 text-xs text-slate-500">Videos, audio, and other media are ignored</span>
              <input type="file" accept=".txt,text/plain" onChange={(e) => void handleTxtUpload(e)} className="hidden" />
            </label>

            {importMode === 'text_with_images' && (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 p-5 text-center hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/40">
                <ImageIcon className="h-6 w-6 text-slate-400" />
                <span className="mt-2 text-xs font-medium text-slate-900 dark:text-white">
                  Select Exported Images ({mediaMap.size} loaded)
                </span>
                <span className="mt-0.5 text-xs text-slate-500">Matched automatically to message filenames &amp; timestamps</span>
                <input type="file" accept="image/*" multiple onChange={(e) => void handleImagesUpload(e)} className="hidden" />
              </label>
            )}
          </div>

          {parseResult && (
            <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                <span>Parsed: <strong className="text-slate-900 dark:text-white">{parseResult.messages.length}</strong> messages</span>
                <span>·</span>
                <span>New to add: <strong className="text-emerald-600 dark:text-emerald-400">{duplicatePreview.newCount}</strong></span>
                <span>·</span>
                <span>Duplicates skipped: <strong>{duplicatePreview.dupCount}</strong></span>
                <span>·</span>
                <span>Referenced images: <strong>{parseResult.referencedMediaFiles.length}</strong></span>
              </div>

              {parseResult.warnings.length > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-400">{parseResult.warnings.join(' ')}</p>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Target Conversation</label>
                  <select
                    value={targetConvId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTargetConvId(val);
                      const found = conversations.find((c) => c.id === val);
                      if (found) {
                        setContactName(found.contactName);
                        setPhoneNumber(found.phoneNumber || '');
                        setClientId(found.clientId || '');
                      }
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="new">Create New Conversation Identity</option>
                    {conversations.map((c) => (
                      <option key={c.id} value={c.id}>
                        Append to: {c.contactName} ({c.clientCode || c.phoneNumber || 'No code'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Contact / Chat Name</label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">WhatsApp Phone</label>
                  <input
                    type="text"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+92 300 ..."
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Internal Client Code</label>
                  <select
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">Optional — Link client...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.clientCode} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {uncertainIdentityMatch && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  <div className="flex items-center gap-2 font-medium">
                    <AlertTriangle className="h-4 w-4" />
                    Uncertain Chat Identity: Matches existing chat &ldquo;{uncertainIdentityMatch.contactName}&rdquo;
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setTargetConvId(uncertainIdentityMatch.id);
                        setContactName(uncertainIdentityMatch.contactName);
                        setPhoneNumber(uncertainIdentityMatch.phoneNumber || '');
                        setClientId(uncertainIdentityMatch.clientId || '');
                      }}
                      className="rounded-md bg-amber-700 px-3 py-1 text-white hover:bg-amber-800"
                    >
                      Use Existing Chat ({uncertainIdentityMatch.contactName})
                    </button>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={identityConfirmed}
                        onChange={(e) => setIdentityConfirmed(e.target.checked)}
                      />
                      Confirm creating a separate new conversation
                    </label>
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={importing || duplicatePreview.newCount === 0}
                  className="rounded-lg bg-slate-900 px-5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
                >
                  {importing ? 'Importing Messages...' : `Import ${duplicatePreview.newCount} New Message(s)`}
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {/* Conversations List + Immutable Chat Transcript */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Saved Chat Identities ({conversations.length})</h3>
          <div className="mt-3 max-h-[540px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {conversations.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">No conversations imported yet.</p>
            ) : (
              conversations.map((conv) => {
                const active = selectedConversation?.id === conv.id;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedConvId(conv.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-3 text-left transition-colors ${
                      active ? 'bg-slate-100 dark:bg-slate-800' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{conv.contactName}</p>
                      <p className="text-xs text-slate-500">
                        {conv.clientCode || 'Unlinked'}{conv.phoneNumber ? ` · ${conv.phoneNumber}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">{conv.messageCount}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          {!selectedConversation ? (
            <div className="py-16 text-center text-sm text-slate-500">
              <MessageCircle className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2">Select a conversation to view preserved WhatsApp messages and linked images.</p>
            </div>
          ) : (
            <div className="flex flex-col h-[580px]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{selectedConversation.contactName}</h3>
                  <p className="text-xs text-slate-500">
                    {selectedConversation.clientCode || 'No Client Code'} · {selectedConversation.phoneNumber || 'No phone'} · {activeMessages.length} visible
                  </p>
                </div>
                <div className="relative w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={chatSearch}
                    onChange={(e) => setChatSearch(e.target.value)}
                    placeholder="Filter transcript..."
                    className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
                {activeMessages.map((msg) => {
                  const att = msg.mediaId ? attachmentsByMessageId.get(msg.id) : undefined;
                  return (
                    <div key={msg.id} className="rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs dark:border-slate-800">
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="font-semibold text-slate-900 dark:text-white">{msg.sender}</span>
                        <span className="font-mono tabular-nums">{msg.displayTimestamp || new Date(msg.timestampIso).toLocaleString()}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-300">{msg.body}</p>
                      {att && (
                        <button
                          type="button"
                          onClick={() => onPreviewAttachment(att)}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                          {att.isDeleted ? `${att.fileName} (Deleted)` : att.fileName}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
