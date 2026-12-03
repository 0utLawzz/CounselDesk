import React, { useMemo, useState } from 'react';
import { FolderSearch, Plus, UserCheck } from 'lucide-react';
import {
  ClientRecord,
  ConversationRecord,
  LetterRecord,
  MediaAttachmentRecord,
  TaskRecord,
  TrademarkCaseRecord,
  UserRole,
} from '../../types/domain';
import { mapAppError } from '../../lib/errors';

interface ClientsViewProps {
  role: UserRole;
  clients: ClientRecord[];
  tasks: TaskRecord[];
  conversations: ConversationRecord[];
  attachments: MediaAttachmentRecord[];
  trademarkCases: TrademarkCaseRecord[];
  letters: LetterRecord[];
  onCreateClient: (input: { clientCode: string; name: string; phone?: string; email?: string; notes?: string }) => Promise<string>;
  onUpdateClient: (clientId: string, input: { clientCode: string; name: string; phone?: string; email?: string; notes?: string }) => Promise<void>;
  onSelectTask: (task: TaskRecord) => void;
  onPreviewAttachment: (att: MediaAttachmentRecord) => void;
}

export const ClientsView: React.FC<ClientsViewProps> = ({
  role,
  clients,
  tasks,
  conversations,
  attachments,
  trademarkCases,
  letters,
  onCreateClient,
  onUpdateClient,
  onSelectTask,
  onPreviewAttachment,
}) => {
  const [search, setSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [clientCode, setClientCode] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nextSuggestedCode = useMemo(() => {
    const nums = clients
      .map((c) => {
        const m = c.clientCode.match(/\d+/);
        return m ? Number(m[0]) : 0;
      })
      .filter((n) => n >= 100);
    const max = nums.length > 0 ? Math.max(...nums) : 99;
    return `Client ${max + 1}`;
  }, [clients]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...clients]
      .filter((c) => {
        if (!q) return true;
        return (
          c.clientCode.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.notes || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.clientCode.localeCompare(b.clientCode));
  }, [clients, search]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || filteredClients[0] || null,
    [clients, filteredClients, selectedClientId]
  );

  const clientDossier = useMemo(() => {
    if (!selectedClient) return null;
    const cTasks = tasks.filter(
      (t) => t.clientId === selectedClient.id || t.clientCode === selectedClient.clientCode
    );
    const cConvs = conversations.filter(
      (c) => c.clientId === selectedClient.id || c.clientCode === selectedClient.clientCode
    );
    const convIds = new Set(cConvs.map((c) => c.id));
    const taskIds = new Set(cTasks.map((t) => t.id));
    const cAttachments = attachments.filter(
      (a) =>
        !a.isDeleted &&
        (a.clientId === selectedClient.id || (a.taskId && taskIds.has(a.taskId)) || (a.conversationId && convIds.has(a.conversationId)))
    );
    const cCases = trademarkCases.filter(
      (tm) => tm.clientId === selectedClient.id || tm.clientCode === selectedClient.clientCode
    );
    const cLetters = letters.filter(
      (l) => l.clientId === selectedClient.id || l.clientCode === selectedClient.clientCode
    );

    return { tasks: cTasks, conversations: cConvs, attachments: cAttachments, cases: cCases, letters: cLetters };
  }, [attachments, conversations, letters, selectedClient, tasks, trademarkCases]);

  const openNewForm = () => {
    setEditingId(null);
    setClientCode(nextSuggestedCode);
    setName('');
    setPhone('');
    setEmail('');
    setNotes('');
    setShowForm(true);
  };

  const openEditForm = (client: ClientRecord) => {
    setEditingId(client.id);
    setClientCode(client.clientCode);
    setName(client.name);
    setPhone(client.phone || '');
    setEmail(client.email || '');
    setNotes(client.notes || '');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientCode.trim() || !name.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingId) {
        await onUpdateClient(editingId, { clientCode, name, phone, email, notes });
      } else {
        const newId = await onCreateClient({ clientCode, name, phone, email, notes });
        setSelectedClientId(newId);
      }
      setShowForm(false);
    } catch (err) {
      setErrorMsg(mapAppError(err, 'Saving client record').userMessage);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Client Registry &amp; Historical Dossiers</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Search any returning client code (e.g., Client 100) to retrieve past tasks, WhatsApp chats, and documents.
          </p>
        </div>

        {role === 'admin' && (
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Client
          </button>
        )}
      </div>

      {showForm && role === 'admin' && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {editingId ? 'Edit Client Record' : 'Register New Client'}
          </h3>
          {errorMsg && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{errorMsg}</p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Client Code</label>
              <input
                type="text"
                required
                value={clientCode}
                onChange={(e) => setClientCode(e.target.value)}
                placeholder="Client 100"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Client Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name or company"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">WhatsApp / Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 0000000"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="client@example.com"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Notes &amp; Background</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
            >
              {saving ? 'Saving...' : 'Save Client'}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Client Directory */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative">
            <FolderSearch className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, name, phone..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="mt-4 max-h-[540px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {filteredClients.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No clients found.</p>
            ) : (
              filteredClients.map((c) => {
                const isSelected = selectedClient?.id === c.id;
                const count = tasks.filter((t) => t.clientId === c.id || t.clientCode === c.clientCode).length;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedClientId(c.id)}
                    className={`flex w-full items-center justify-between px-3 py-3 text-left rounded-lg transition-colors ${
                      isSelected ? 'bg-slate-100 dark:bg-slate-800' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-slate-900 dark:text-white">{c.clientCode}</p>
                      <p className="truncate text-xs text-slate-600 dark:text-slate-300">{c.name}</p>
                    </div>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">{count} tasks</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Client Dossier */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          {!selectedClient || !clientDossier ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Select or add a client to view their full work history, linked WhatsApp chats, and attachments.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <UserCheck className="h-3.5 w-3.5" />
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">{selectedClient.clientCode}</span>
                    {selectedClient.phone && (
                      <>
                        <span>·</span>
                        <span className="font-mono">{selectedClient.phone}</span>
                      </>
                    )}
                    {selectedClient.email && (
                      <>
                        <span>·</span>
                        <span>{selectedClient.email}</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{selectedClient.name}</h3>
                  {selectedClient.notes && (
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{selectedClient.notes}</p>
                  )}
                </div>
                {role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => openEditForm(selectedClient)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Edit Client
                  </button>
                )}
              </div>

              {/* Dossier Tasks */}
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Current &amp; Completed Assignments ({clientDossier.tasks.length})
                </h4>
                {clientDossier.tasks.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No tasks recorded for this client yet.</p>
                ) : (
                  <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                    {clientDossier.tasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTask(t)}
                        className="flex w-full items-center justify-between py-2.5 px-2 text-left hover:bg-slate-50 rounded-lg dark:hover:bg-slate-800/50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-slate-900 dark:text-white">{t.title}</p>
                          <p className="text-xs text-slate-500">
                            {t.categoryName} · {t.priority} · {new Date(t.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{t.status}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Linked WhatsApp Conversations & Trademark Cases */}
              <div className="grid gap-6 border-t border-slate-200 pt-5 sm:grid-cols-2 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Linked WhatsApp Chats ({clientDossier.conversations.length})
                  </h4>
                  {clientDossier.conversations.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">No linked conversations.</p>
                  ) : (
                    <ul className="mt-2 space-y-2 text-xs">
                      {clientDossier.conversations.map((conv) => (
                        <li key={conv.id} className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                          <p className="font-medium text-slate-900 dark:text-white">{conv.contactName}</p>
                          <p className="font-mono text-slate-500">{conv.phoneNumber || 'No number'} · {conv.messageCount} messages</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Trademark Cases &amp; Letters ({clientDossier.cases.length + clientDossier.letters.length})
                  </h4>
                  <ul className="mt-2 space-y-2 text-xs">
                    {clientDossier.cases.map((tm) => (
                      <li key={tm.id} className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                        <p className="font-medium text-slate-900 dark:text-white">TM {tm.caseNumber}: {tm.markName}</p>
                        <p className="text-slate-500">Stage {tm.currentStage} of 4 · {tm.formCode || 'IPO Case'}</p>
                      </li>
                    ))}
                    {clientDossier.letters.map((l) => (
                      <li key={l.id} className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                        <p className="font-medium text-slate-900 dark:text-white">{l.title}</p>
                        <p className="text-slate-500">{l.recordType} · {l.issueDate || 'Undated'}</p>
                      </li>
                    ))}
                    {clientDossier.cases.length === 0 && clientDossier.letters.length === 0 && (
                      <li className="text-slate-500">No trademark cases or official notices recorded.</li>
                    )}
                  </ul>
                </div>
              </div>

              {/* Client Attachments */}
              <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Client Files &amp; Evidence ({clientDossier.attachments.length})
                </h4>
                {clientDossier.attachments.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No files linked to this client.</p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {clientDossier.attachments.map((att) => (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => onPreviewAttachment(att)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {att.fileName}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
