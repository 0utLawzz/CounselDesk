import React, { useState } from 'react';
import { Plus, Shield, Trash2 } from 'lucide-react';
import {
  ApplicationSettingsRecord,
  AuditLogRecord,
  AuthorizedEmail,
  BackupVerificationRecord,
  TagRecord,
  TaskCategoryRecord,
} from '../../types/domain';
import { mapAppError } from '../../lib/errors';

interface SettingsViewProps {
  adminEmail: string;
  reviewerEmail: string;
  authorizedEmails: AuthorizedEmail[];
  categories: TaskCategoryRecord[];
  tags: TagRecord[];
  settings: ApplicationSettingsRecord | null;
  auditLogs: AuditLogRecord[];
  onAuthorizeReviewer: (email: string, label: string) => Promise<void>;
  onSaveCategory: (categoryId: string | null, name: string, subcategories: string[], isActive?: boolean) => Promise<void>;
  onCreateTag: (name: string, kind: TagRecord['kind']) => Promise<void>;
  onRenameTag: (tagId: string, newName: string) => Promise<void>;
  onDeleteTag: (tagId: string) => Promise<void>;
  onUpdateSettings: (patch: Partial<ApplicationSettingsRecord>) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  adminEmail,
  reviewerEmail,
  categories,
  tags,
  settings,
  auditLogs,
  onAuthorizeReviewer,
  onSaveCategory,
  onCreateTag,
  onRenameTag,
  onDeleteTag,
  onUpdateSettings,
}) => {
  const [revInput, setRevInput] = useState(reviewerEmail);
  const [revLabel, setRevLabel] = useState('Supervisor / Reviewer');
  const [retentionDays, setRetentionDays] = useState(String(settings?.defaultRetentionDays ?? 365));
  const [priorityText, setPriorityText] = useState((settings?.priorityLevels || ['Urgent', 'High', 'Normal', 'Low']).join(', '));

  const [newCatName, setNewCatName] = useState('');
  const [newCatSubs, setNewCatSubs] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatSubs, setEditCatSubs] = useState('');

  const [newTagName, setNewTagName] = useState('');
  const [newTagKind, setNewTagKind] = useState<TagRecord['kind']>('reference');

  const [backupType, setBackupType] = useState('Firestore + GitHub Snapshot');
  const [backupSource, setBackupSource] = useState('Production Workspace');
  const [backupStatus, setBackupStatus] = useState<BackupVerificationRecord['status']>('Verified');
  const [backupResult, setBackupResult] = useState('Restoration verified');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSaveReviewer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revInput.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      await onAuthorizeReviewer(revInput, revLabel);
      setMessage(`Authorized reviewer "${revInput.toLowerCase().trim()}" and synced workspace access.`);
    } catch (err) {
      setMessage(mapAppError(err, 'Authorizing reviewer').userMessage);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGeneralSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const levels = priorityText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await onUpdateSettings({
        defaultRetentionDays: Math.max(1, Number(retentionDays) || 365),
        priorityLevels: levels.length > 0 ? levels : ['Urgent', 'High', 'Normal', 'Low'],
      });
      setMessage('Retention policy and priority levels updated.');
    } catch (err) {
      setMessage(mapAppError(err, 'Updating settings').userMessage);
    } finally {
      setBusy(false);
    }
  };

  const handleLogBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const existing = settings?.backupRecords || [];
      const next: BackupVerificationRecord[] = [
        {
          id: `bkp_${Date.now().toString(36)}`,
          date: new Date().toISOString().slice(0, 10),
          backupType,
          source: backupSource,
          status: backupStatus,
          restorationResult: backupResult,
        },
        ...existing,
      ].slice(0, 50);
      await onUpdateSettings({ backupRecords: next });
      setMessage('Backup verification entry recorded.');
    } catch (err) {
      setMessage(mapAppError(err, 'Recording backup verification').userMessage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Workspace Administration &amp; Security</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage the two authorized accounts, editable work categories, reusable tags, retention policy, and audit records.
        </p>
      </div>

      {message && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          {message}
        </div>
      )}

      {/* Two-User Access Control */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-slate-600 dark:text-slate-300" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Authorized Two-User Accounts</h3>
        </div>
        <div className="text-xs text-slate-600 dark:text-slate-300">
          User A (Admin / Operator): <span className="font-mono font-medium text-slate-900 dark:text-white">{adminEmail}</span>
        </div>

        <form onSubmit={(e) => void handleSaveReviewer(e)} className="grid gap-3 sm:grid-cols-3">
          <input
            type="email"
            required
            value={revInput}
            onChange={(e) => setRevInput(e.target.value)}
            placeholder="User B Google email (Reviewer / Supervisor)"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <input
            type="text"
            value={revLabel}
            onChange={(e) => setRevLabel(e.target.value)}
            placeholder="Role label"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            Authorize User B (Reviewer)
          </button>
        </form>
      </section>

      {/* Media Retention & Priorities */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Media Retention &amp; Priority Configuration</h3>
        <form onSubmit={(e) => void handleSaveGeneralSettings(e)} className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Image Retention Period (Days)</label>
            <input
              type="number"
              min={1}
              max={3650}
              value={retentionDays}
              onChange={(e) => setRetentionDays(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Priority Levels (comma-separated)</label>
            <input
              type="text"
              value={priorityText}
              onChange={(e) => setPriorityText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
            >
              Save Policy
            </button>
          </div>
        </form>
      </section>

      {/* Editable Categories & Subcategories */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Editable Work Categories &amp; Subcategories</h3>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {categories.map((cat) => (
            <div key={cat.id} className="py-3 text-xs">
              {editingCatId === cat.id ? (
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    value={editCatName}
                    onChange={(e) => setEditCatName(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    value={editCatSubs}
                    onChange={(e) => setEditCatSubs(e.target.value)}
                    placeholder="Comma-separated subcategories"
                    className="rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await onSaveCategory(cat.id, editCatName, editCatSubs.split(','));
                        setEditingCatId(null);
                      }}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-white dark:bg-slate-100 dark:text-slate-900"
                    >
                      Save
                    </button>
                    <button type="button" onClick={() => setEditingCatId(null)} className="rounded-lg border px-3 py-1.5">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{cat.name}</p>
                    <p className="mt-0.5 text-slate-500">{cat.subcategories.join(' · ')}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(cat.id);
                      setEditCatName(cat.name);
                      setEditCatSubs(cat.subcategories.join(', '));
                    }}
                    className="text-slate-700 hover:underline dark:text-slate-300"
                  >
                    Edit
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="grid gap-2 border-t border-slate-200 pt-4 sm:grid-cols-3 dark:border-slate-800">
          <input
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category name"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            value={newCatSubs}
            onChange={(e) => setNewCatSubs(e.target.value)}
            placeholder="Subcategories (comma-separated)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="button"
            onClick={async () => {
              if (!newCatName.trim()) return;
              await onSaveCategory(null, newCatName, newCatSubs.split(','));
              setNewCatName('');
              setNewCatSubs('');
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Category
          </button>
        </div>
      </section>

      {/* Reusable Tags Management */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Task Type &amp; Reference Tags ({tags.length})</h3>
        <div className="flex flex-wrap gap-2">
          <input
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            placeholder="New tag name..."
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <select
            value={newTagKind}
            onChange={(e) => setNewTagKind(e.target.value as TagRecord['kind'])}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="reference">Reference Tag</option>
            <option value="task_type">Main Task Type</option>
          </select>
          <button
            type="button"
            onClick={async () => {
              if (!newTagName.trim()) return;
              await onCreateTag(newTagName, newTagKind);
              setNewTagName('');
            }}
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900"
          >
            Add Tag
          </button>
        </div>
        <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
          {tags.map((tg) => (
            <div key={tg.id} className="flex items-center justify-between py-2">
              <div>
                <span className="font-medium text-slate-900 dark:text-white">{tg.name}</span>
                <span className="ml-2 text-slate-500">({tg.kind === 'task_type' ? 'Task Type' : 'Reference'})</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const next = window.prompt('Rename tag:', tg.name);
                    if (next && next.trim()) void onRenameTag(tg.id, next);
                  }}
                  className="text-slate-600 hover:underline dark:text-slate-300"
                >
                  Rename
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteTag(tg.id)}
                  aria-label={`Delete ${tg.name}`}
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Backup Verification & Audit Trail */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Backup &amp; Recovery Verification Log</h3>
          <form onSubmit={(e) => void handleLogBackup(e)} className="grid gap-2 sm:grid-cols-2">
            <input value={backupType} onChange={(e) => setBackupType(e.target.value)} placeholder="Backup Type" className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input value={backupSource} onChange={(e) => setBackupSource(e.target.value)} placeholder="Source" className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <select value={backupStatus} onChange={(e) => setBackupStatus(e.target.value as BackupVerificationRecord['status'])} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="Verified">Verified</option>
              <option value="Warning">Warning</option>
              <option value="Failed">Failed</option>
            </select>
            <input value={backupResult} onChange={(e) => setBackupResult(e.target.value)} placeholder="Restoration Test Result" className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <button type="submit" disabled={busy} className="sm:col-span-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900">
              Record Backup Verification
            </button>
          </form>
          <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
            {(settings?.backupRecords || []).map((b) => (
              <div key={b.id} className="py-2">
                <p className="font-medium text-slate-900 dark:text-white">{b.backupType} · {b.status}</p>
                <p className="font-mono text-slate-500">{b.date} · {b.source} · {b.restorationResult}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Immutable Audit Log ({auditLogs.length})</h3>
          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
            {[...auditLogs]
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .slice(0, 40)
              .map((log) => (
                <div key={log.id} className="py-2">
                  <p className="font-medium text-slate-900 dark:text-white">{log.summary}</p>
                  <p className="font-mono text-slate-500">
                    {log.action} · {log.actorEmail} · {new Date(log.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
          </div>
        </section>
      </div>
    </div>
  );
};
