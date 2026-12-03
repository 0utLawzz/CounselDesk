import React, { useMemo, useState } from 'react';
import { FileText, Plus, Search } from 'lucide-react';
import { ClientRecord, LetterRecord, LetterRecordType, TaskRecord, TrademarkCaseRecord, UserRole } from '../../types/domain';
import { mapAppError } from '../../lib/errors';

interface LettersViewProps {
  role: UserRole;
  letters: LetterRecord[];
  clients: ClientRecord[];
  tasks: TaskRecord[];
  trademarkCases: TrademarkCaseRecord[];
  onCreateLetter: (input: {
    recordType: LetterRecordType;
    title: string;
    referenceNo?: string;
    body: string;
    clientId?: string;
    clientCode?: string;
    taskId?: string;
    caseId?: string;
    issueDate?: string;
  }) => Promise<string | undefined>;
}

const RECORD_TYPE_LABELS: Record<LetterRecordType, string> = {
  letter: 'Letter',
  communication: 'Official Communication',
  announcement: 'Announcement',
  notice: 'Client Notice',
  internal_note: 'Internal Note',
};

export const LettersView: React.FC<LettersViewProps> = ({
  role,
  letters,
  clients,
  tasks,
  trademarkCases,
  onCreateLetter,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showCreate, setShowCreate] = useState(false);

  const [recordType, setRecordType] = useState<LetterRecordType>('letter');
  const [title, setTitle] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [body, setBody] = useState('');
  const [clientId, setClientId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [caseId, setCaseId] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...letters]
      .filter((l) => (typeFilter === 'all' ? true : l.recordType === typeFilter))
      .filter((l) => {
        if (!q) return true;
        return (
          l.title.toLowerCase().includes(q) ||
          l.body.toLowerCase().includes(q) ||
          (l.referenceNo || '').toLowerCase().includes(q) ||
          (l.clientCode || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [letters, search, typeFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const client = clients.find((c) => c.id === clientId);
      await onCreateLetter({
        recordType,
        title,
        referenceNo,
        body,
        clientId: client?.id,
        clientCode: client?.clientCode,
        taskId,
        caseId,
        issueDate,
      });
      setTitle('');
      setReferenceNo('');
      setBody('');
      setShowCreate(false);
    } catch (err) {
      setErrorMsg(mapAppError(err, 'Saving official record').userMessage);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Letters, Announcements &amp; Database Records</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Searchable archive of official correspondence, announcements, client notices, and internal notes.
          </p>
        </div>

        {role === 'admin' && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            {showCreate ? 'Close Form' : 'New Record'}
          </button>
        )}
      </div>

      {showCreate && role === 'admin' && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Create Official Record / Notice</h3>
          {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Record Type</label>
              <select
                value={recordType}
                onChange={(e) => setRecordType(e.target.value as LetterRecordType)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {Object.entries(RECORD_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Reference Number</label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="LTR-2026-014"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Issue Date</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Client Reference</label>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">General / No Client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.clientCode} — {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Title / Subject</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Linked Task (Optional)</label>
              <select
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">None</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.clientCode ? `${t.clientCode} · ` : ''}{t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Linked Trademark Case</label>
              <select
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">None</option>
                {trademarkCases.map((tm) => (
                  <option key={tm.id} value={tm.id}>
                    {tm.caseNumber} — {tm.markName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Body / Content</label>
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900">
              {saving ? 'Saving...' : 'Save Record'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search letters, reference numbers, client codes, or content..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="all">All Record Types</option>
          {Object.entries(RECORD_TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            <FileText className="mx-auto h-7 w-7 text-slate-300" />
            <p className="mt-2">No letters, notices, or announcements found.</p>
          </div>
        ) : (
          filtered.map((item) => (
            <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div>
                  <span className="font-medium text-slate-800 dark:text-slate-200">{RECORD_TYPE_LABELS[item.recordType]}</span>
                  {item.referenceNo && (
                    <>
                      <span className="mx-1.5">·</span>
                      <span className="font-mono">{item.referenceNo}</span>
                    </>
                  )}
                  {item.clientCode && (
                    <>
                      <span className="mx-1.5">·</span>
                      <span className="font-mono">{item.clientCode}</span>
                    </>
                  )}
                </div>
                <span className="font-mono">{item.issueDate || item.createdAt.slice(0, 10)}</span>
              </div>
              <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h3>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-slate-300">{item.body}</p>
            </article>
          ))
        )}
      </div>
    </div>
  );
};
