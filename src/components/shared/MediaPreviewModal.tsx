import React, { useEffect, useState } from 'react';
import { Download, FileText, Trash2, X } from 'lucide-react';
import { MediaAttachmentRecord } from '../../types/domain';
import { mapAppError } from '../../lib/errors';

interface MediaPreviewModalProps {
  attachment: MediaAttachmentRecord | null;
  canDelete: boolean;
  getBlobUrl: (mediaId: string) => Promise<string | null>;
  onDelete: (attachment: MediaAttachmentRecord, reason: string) => Promise<void>;
  onClose: () => void;
}

export const MediaPreviewModal: React.FC<MediaPreviewModalProps> = ({
  attachment,
  canDelete,
  getBlobUrl,
  onDelete,
  onClose,
}) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!attachment || attachment.isDeleted) {
      setDataUrl(null);
      return;
    }
    let mounted = true;
    setLoading(true);
    setErrorMsg(null);
    getBlobUrl(attachment.id)
      .then((url) => {
        if (mounted) setDataUrl(url);
      })
      .catch((err) => {
        if (mounted) setErrorMsg(mapAppError(err, 'Loading attachment').userMessage);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [attachment, getBlobUrl]);

  if (!attachment) return null;

  const isImage = attachment.mimeType.startsWith('image/');

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(attachment, deleteReason || 'Deleted by Admin');
      setConfirmingDelete(false);
      onClose();
    } catch (err) {
      setErrorMsg(mapAppError(err, 'Deleting attachment').userMessage);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">{attachment.fileName}</h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {attachment.mimeType} · {Math.max(1, Math.round(attachment.sizeBytes / 1024))} KB
              {attachment.messageTimestampIso ? ` · Message: ${new Date(attachment.messageTimestampIso).toLocaleString()}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5">
          {attachment.isDeleted ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center dark:border-slate-800 dark:bg-slate-950">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Media Deleted</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Removed on {attachment.deletedAt ? new Date(attachment.deletedAt).toLocaleString() : 'N/A'} by {attachment.deletedBy || 'Admin'}
              </p>
              {attachment.deletionReason && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Reason: {attachment.deletionReason}</p>
              )}
            </div>
          ) : loading ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">Loading attachment...</div>
          ) : errorMsg ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          ) : dataUrl && isImage ? (
            <img
              src={dataUrl}
              alt={attachment.fileName}
              referrerPolicy="no-referrer"
              className="mx-auto max-h-[58vh] rounded-lg border border-slate-200 object-contain dark:border-slate-800"
            />
          ) : dataUrl ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-10 text-center dark:border-slate-800 dark:bg-slate-950">
              <FileText className="h-10 w-10 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">{attachment.fileName}</p>
              <a
                href={dataUrl}
                download={attachment.fileName}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
              >
                <Download className="h-3.5 w-3.5" />
                Download File
              </a>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-slate-500">Attachment payload is unavailable.</div>
          )}

          {confirmingDelete && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-900/50 dark:bg-red-950/30">
              <p className="text-xs font-medium text-red-800 dark:text-red-200">
                Delete this media file? Deletion activity will be permanently logged in the audit trail.
              </p>
              <input
                type="text"
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Reason for deletion (e.g., Duplicate or expired retention)"
                className="mt-2.5 w-full rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-red-900 dark:bg-slate-900 dark:text-white"
              />
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <div>
            {canDelete && !attachment.isDeleted && !confirmingDelete && (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Media
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {dataUrl && !attachment.isDeleted && (
              <a
                href={dataUrl}
                download={attachment.fileName}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
