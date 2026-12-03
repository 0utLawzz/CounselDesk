import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileUp, Link2, MessageSquare, RotateCcw, Send, X } from 'lucide-react';
import {
  ConversationRecord,
  MediaAttachmentRecord,
  TASK_STATUSES,
  TaskCommentRecord,
  TaskRecord,
  TaskStatus,
  TaskStatusHistoryRecord,
  UserRole,
  WhatsAppMessageRecord,
} from '../../types/domain';
import { prepareMediaForUpload } from '../../lib/mediaUtils';
import { mapAppError } from '../../lib/errors';

interface TaskDetailModalProps {
  task: TaskRecord | null;
  role: UserRole;
  isPreviewReviewer: boolean;
  attachments: MediaAttachmentRecord[];
  comments: TaskCommentRecord[];
  statusHistory: TaskStatusHistoryRecord[];
  conversations: ConversationRecord[];
  messages: WhatsAppMessageRecord[];
  onClose: () => void;
  onStatusChange: (task: TaskRecord, status: TaskStatus, note?: string) => Promise<void>;
  onAddComment: (taskId: string, body: string, actionType?: string) => Promise<void>;
  onUpdateDetails: (taskId: string, patch: Partial<TaskRecord>) => Promise<void>;
  onUploadAttachment: (params: {
    ownerType: 'task';
    ownerId: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    dataUrl: string;
    fileHash: string;
    taskId: string;
    clientId?: string;
  }) => Promise<string>;
  onPreviewAttachment: (att: MediaAttachmentRecord) => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  role,
  isPreviewReviewer,
  attachments,
  comments,
  statusHistory,
  conversations,
  messages,
  onClose,
  onStatusChange,
  onAddComment,
  onUpdateDetails,
  onUploadAttachment,
  onPreviewAttachment,
}) => {
  const [commentText, setCommentText] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [selectedConvId, setSelectedConvId] = useState('');
  const [showEvidencePicker, setShowEvidencePicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveRole: UserRole = isPreviewReviewer ? 'reviewer' : role;
  const isAdmin = effectiveRole === 'admin';

  const taskAttachments = useMemo(
    () => (task ? attachments.filter((a) => a.taskId === task.id || a.ownerId === task.id) : []),
    [attachments, task]
  );

  const taskComments = useMemo(
    () =>
      task
        ? comments
            .filter((c) => c.taskId === task.id)
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        : [],
    [comments, task]
  );

  const taskHistory = useMemo(
    () =>
      task
        ? statusHistory
            .filter((h) => h.taskId === task.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [],
    [statusHistory, task]
  );

  const linkedMessages = useMemo(() => {
    if (!task || !task.linkedMessageIds || task.linkedMessageIds.length === 0) return [];
    const set = new Set(task.linkedMessageIds);
    return messages.filter((m) => set.has(m.id)).sort((a, b) => a.timestampIso.localeCompare(b.timestampIso));
  }, [messages, task]);

  const pickerMessages = useMemo(() => {
    const cid = selectedConvId || task?.linkedConversationId || '';
    if (!cid) return [];
    return messages.filter((m) => m.conversationId === cid).sort((a, b) => a.timestampIso.localeCompare(b.timestampIso));
  }, [messages, selectedConvId, task]);

  if (!task) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      for (const file of Array.from(files)) {
        const prepared = await prepareMediaForUpload(file);
        await onUploadAttachment({
          ownerType: 'task',
          ownerId: task.id,
          taskId: task.id,
          clientId: task.clientId,
          ...prepared,
        });
      }
    } catch (err) {
      setErrorMsg(mapAppError(err, 'Attachment upload').userMessage);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleToggleMessageEvidence = async (messageId: string, convId: string) => {
    const current = new Set(task.linkedMessageIds || []);
    if (current.has(messageId)) {
      current.delete(messageId);
    } else {
      current.add(messageId);
    }
    setBusy(true);
    try {
      await onUpdateDetails(task.id, {
        linkedConversationId: convId,
        linkedMessageIds: Array.from(current).slice(0, 30),
      });
    } catch (err) {
      setErrorMsg(mapAppError(err, 'Linking WhatsApp evidence').userMessage);
    } finally {
      setBusy(false);
    }
  };

  const handleReviewerAction = async (nextStatus: TaskStatus) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await onStatusChange(task, nextStatus, reviewNote.trim() || undefined);
      setReviewNote('');
    } catch (err) {
      setErrorMsg(mapAppError(err, 'Updating review status').userMessage);
    } finally {
      setBusy(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onAddComment(task.id, commentText.trim());
      setCommentText('');
    } catch (err) {
      setErrorMsg(mapAppError(err, 'Posting comment').userMessage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                {task.clientCode || task.referenceTag || 'General'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{task.categoryName}{task.subcategoryName ? ` / ${task.subcategoryName}` : ''}</span>
              <span aria-hidden="true">·</span>
              <span>Priority: {task.priority}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-900 dark:text-white">Status: {task.status}</span>
            </div>
            <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{task.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {/* Description & Metadata */}
          <div className="grid gap-6 md:grid-cols-3">
            <div className="md:col-span-2 space-y-3">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Purpose &amp; Description</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {task.description || 'No description provided.'}
                </p>
              </div>
              {task.notes && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Operational Notes</h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{task.notes}</p>
                </div>
              )}
              {task.tags && task.tags.length > 0 && (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Tags: <span className="text-slate-800 dark:text-slate-200">{task.tags.join(' · ')}</span>
                </div>
              )}
            </div>

            <div className="space-y-2.5 border-t border-slate-200 pt-4 text-xs md:border-l md:border-t-0 md:pl-5 md:pt-0 dark:border-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-500">Assigned To</span>
                <span className="font-medium text-slate-900 dark:text-white">{task.assignedTo || 'Unassigned'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Created</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{new Date(task.createdAt).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Due Date</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{task.dueDate || 'None'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Reminder</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {task.reminderAt ? new Date(task.reminderAt).toLocaleString() : 'None'}
                </span>
              </div>

              {isAdmin && (
                <div className="pt-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Update Status</label>
                  <select
                    value={task.status}
                    disabled={busy}
                    onChange={(e) => void onStatusChange(task, e.target.value as TaskStatus)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {TASK_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Supervisor Review Panel */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Supervisor Review &amp; Approval</h3>
            {task.reviewerComment && (
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                Latest review note: <span className="font-medium text-slate-900 dark:text-white">{task.reviewerComment}</span>
                {task.reviewedAt ? ` (${new Date(task.reviewedAt).toLocaleString()})` : ''}
              </p>
            )}
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Add supervisor remark or revision instruction..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy || isPreviewReviewer}
                  onClick={() => void handleReviewerAction('Approved')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve / Done
                </button>
                <button
                  type="button"
                  disabled={busy || isPreviewReviewer}
                  onClick={() => void handleReviewerAction('Revision Required')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Request Revision
                </button>
                <button
                  type="button"
                  disabled={busy || isPreviewReviewer}
                  onClick={() => void handleReviewerAction('Pending')}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                >
                  Not Completed
                </button>
                <button
                  type="button"
                  disabled={busy || isPreviewReviewer}
                  onClick={() => void handleReviewerAction('Resolved')}
                  className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap"
                >
                  Mark Resolved
                </button>
              </div>
            </div>
            {isPreviewReviewer && (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                Previewing Reviewer layout — exit preview mode to submit live changes as Admin.
              </p>
            )}
          </div>

          {/* Attachments & Supporting Files */}
          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Attachments &amp; Supporting Documents ({taskAttachments.filter((a) => !a.isDeleted).length})
              </h3>
              {isAdmin && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <FileUp className="h-3.5 w-3.5" />
                  Attach File
                  <input type="file" multiple className="hidden" onChange={(e) => void handleFileUpload(e)} />
                </label>
              )}
            </div>
            {taskAttachments.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No files attached to this task yet.</p>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {taskAttachments.map((att) => (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => onPreviewAttachment(att)}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-900 dark:text-white">
                        {att.isDeleted ? `${att.fileName} (Deleted)` : att.fileName}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {Math.max(1, Math.round(att.sizeBytes / 1024))} KB · {new Date(att.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="ml-3 text-xs font-medium text-slate-700 dark:text-slate-300">Open</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Linked WhatsApp Evidence */}
          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Linked WhatsApp Evidence ({linkedMessages.length})
              </h3>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowEvidencePicker((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {showEvidencePicker ? 'Done Linking' : 'Link WhatsApp Messages'}
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Original WhatsApp chat archives remain immutable; linking attaches message references as proof of instructions or delivery.
            </p>

            {showEvidencePicker && isAdmin && (
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <select
                  value={selectedConvId || task.linkedConversationId || ''}
                  onChange={(e) => setSelectedConvId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="">Select imported WhatsApp conversation...</option>
                  {conversations.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.clientCode ? `${c.clientCode} — ` : ''}{c.contactName} ({c.messageCount} msgs)
                    </option>
                  ))}
                </select>
                <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto">
                  {pickerMessages.map((msg) => {
                    const checked = (task.linkedMessageIds || []).includes(msg.id);
                    return (
                      <label
                        key={msg.id}
                        className="flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => void handleToggleMessageEvidence(msg.id, msg.conversationId)}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="font-medium text-slate-900 dark:text-white">{msg.sender}</span>
                          <span className="mx-1.5 text-slate-400">·</span>
                          <span className="font-mono text-slate-500">{msg.displayTimestamp || msg.timestampIso}</span>
                          <p className="truncate text-slate-700 dark:text-slate-300">{msg.body}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {linkedMessages.length > 0 && (
              <div className="mt-3 space-y-2">
                {linkedMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-medium text-slate-900 dark:text-white">{msg.sender}</span>
                      <span className="font-mono">{msg.displayTimestamp || new Date(msg.timestampIso).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-slate-700 dark:text-slate-300">{msg.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Comments & Status History */}
          <div className="grid gap-6 border-t border-slate-200 pt-5 md:grid-cols-2 dark:border-slate-800">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                <MessageSquare className="h-4 w-4" />
                Comments &amp; Notes ({taskComments.length})
              </h3>
              <div className="mt-3 max-h-48 space-y-2 overflow-y-auto">
                {taskComments.map((c) => (
                  <div key={c.id} className="rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                    <div className="flex justify-between text-slate-500">
                      <span className="font-medium text-slate-900 dark:text-white">
                        {c.authorName} ({c.authorRole === 'reviewer' ? 'Supervisor' : 'Admin'})
                      </span>
                      <span className="font-mono">{new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">{c.body}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={(e) => void handleCommentSubmit(e)} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a note or reply..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={busy || !commentText.trim() || isPreviewReviewer}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
                >
                  <Send className="h-3.5 w-3.5" />
                  Post
                </button>
              </form>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Status Change History ({taskHistory.length})
              </h3>
              <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
                {taskHistory.map((h) => (
                  <div key={h.id} className="border-b border-slate-100 pb-2 text-xs dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-900 dark:text-white">
                        {h.fromStatus ? `${h.fromStatus} -> ${h.toStatus}` : `Created as ${h.toStatus}`}
                      </span>
                      <span className="font-mono text-slate-500">{new Date(h.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="mt-0.5 text-slate-500">
                      {h.changedByEmail}{h.note ? ` · ${h.note}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
