import React, { useMemo, useState } from 'react';
import { FileUp, Plus, Scale } from 'lucide-react';
import {
  ClientRecord,
  MediaAttachmentRecord,
  TrademarkCaseRecord,
  TrademarkFormRecord,
  TrademarkStageHistoryRecord,
  UserRole,
} from '../../types/domain';
import { prepareMediaForUpload } from '../../lib/mediaUtils';
import { mapAppError } from '../../lib/errors';

interface TrademarkViewProps {
  role: UserRole;
  clients: ClientRecord[];
  cases: TrademarkCaseRecord[];
  stageHistory: TrademarkStageHistoryRecord[];
  forms: TrademarkFormRecord[];
  attachments: MediaAttachmentRecord[];
  onCreateCase: (input: {
    caseNumber: string;
    markName: string;
    classNumber?: string;
    formCode?: string;
    formPurpose?: string;
    clientId?: string;
    clientCode?: string;
    stage1: TrademarkCaseRecord['stage1'];
  }) => Promise<string>;
  onUpdateStage: (
    tmCase: TrademarkCaseRecord,
    stageNumber: 1 | 2 | 3 | 4,
    stageData: Record<string, string>,
    summary: string
  ) => Promise<void>;
  onSaveForm: (
    formId: string | null,
    input: { code: string; purpose: string; officialFee?: string; verificationNote?: string; isActive: boolean }
  ) => Promise<void>;
  onUploadAttachment: (params: {
    ownerType: 'trademark';
    ownerId: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    dataUrl: string;
    fileHash: string;
    clientId?: string;
  }) => Promise<string>;
  onPreviewAttachment: (att: MediaAttachmentRecord) => void;
}

const STAGE_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: 'Stage 1 · Initial Receipt',
  2: 'Stage 2 · Assignment',
  3: 'Stage 3 · Demand Notes',
  4: 'Stage 4 · Ticket Dispatch / Delivery',
};

export const TrademarkView: React.FC<TrademarkViewProps> = ({
  role,
  clients,
  cases,
  stageHistory,
  forms,
  attachments,
  onCreateCase,
  onUpdateStage,
  onSaveForm,
  onUploadAttachment,
  onPreviewAttachment,
}) => {
  const [tab, setTab] = useState<'cases' | 'forms'>('cases');
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [activeStageTab, setActiveStageTab] = useState<1 | 2 | 3 | 4>(1);
  const [showNewCase, setShowNewCase] = useState(false);

  // New Case State
  const [caseNumber, setCaseNumber] = useState('');
  const [markName, setMarkName] = useState('');
  const [classNumber, setClassNumber] = useState('');
  const [formCode, setFormCode] = useState('TM 01');
  const [clientId, setClientId] = useState('');
  const [instructionsReceived, setInstructionsReceived] = useState('');
  const [documentsReceived, setDocumentsReceived] = useState('');
  const [initialCaseInfo, setInitialCaseInfo] = useState('');
  const [dateReceived, setDateReceived] = useState(new Date().toISOString().slice(0, 10));
  const [stage1Notes, setStage1Notes] = useState('');

  // Form Editor State
  const [editingFormId, setEditingFormId] = useState<string | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editPurpose, setEditPurpose] = useState('');
  const [editFee, setEditFee] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editActive, setEditActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) || cases[0] || null,
    [cases, selectedCaseId]
  );

  const caseAttachments = useMemo(
    () => (selectedCase ? attachments.filter((a) => !a.isDeleted && a.ownerId === selectedCase.id) : []),
    [attachments, selectedCase]
  );

  const caseHistory = useMemo(
    () =>
      selectedCase
        ? stageHistory.filter((h) => h.caseId === selectedCase.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [],
    [selectedCase, stageHistory]
  );

  const sortedForms = useMemo(() => [...forms].sort((a, b) => a.sortOrder - b.sortOrder), [forms]);

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseNumber.trim() || !markName.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const client = clients.find((c) => c.id === clientId);
      const matchedForm = forms.find((f) => f.code === formCode);
      const id = await onCreateCase({
        caseNumber,
        markName,
        classNumber,
        formCode,
        formPurpose: matchedForm?.purpose || '',
        clientId: client?.id,
        clientCode: client?.clientCode,
        stage1: {
          instructionsReceived,
          documentsReceived,
          initialCaseInfo,
          dateReceived,
          notes: stage1Notes,
        },
      });
      setSelectedCaseId(id);
      setCaseNumber('');
      setMarkName('');
      setInstructionsReceived('');
      setDocumentsReceived('');
      setInitialCaseInfo('');
      setStage1Notes('');
      setShowNewCase(false);
      setFeedback('Trademark case created at Stage 1.');
    } catch (err) {
      setFeedback(mapAppError(err, 'Creating trademark case').userMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleStageSave = async (stageNum: 1 | 2 | 3 | 4, formEl: HTMLFormElement) => {
    if (!selectedCase) return;
    const fd = new FormData(formEl);
    const data: Record<string, string> = {};
    fd.forEach((v, k) => {
      if (k !== 'stageSummary') data[k] = String(v);
    });
    const summary = String(fd.get('stageSummary') || `Updated ${STAGE_LABELS[stageNum]}`);
    setSaving(true);
    setFeedback(null);
    try {
      await onUpdateStage(selectedCase, stageNum, data, summary);
      setFeedback(`Saved ${STAGE_LABELS[stageNum]} with timestamped audit record.`);
    } catch (err) {
      setFeedback(mapAppError(err, 'Updating trademark stage').userMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleCaseFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !selectedCase) return;
    setSaving(true);
    try {
      for (const file of Array.from(files)) {
        const prepared = await prepareMediaForUpload(file);
        await onUploadAttachment({
          ownerType: 'trademark',
          ownerId: selectedCase.id,
          clientId: selectedCase.clientId,
          ...prepared,
        });
      }
      setFeedback('Case proof/attachment uploaded.');
    } catch (err) {
      setFeedback(mapAppError(err, 'Uploading trademark proof').userMessage);
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCode.trim() || !editPurpose.trim()) return;
    setSaving(true);
    try {
      await onSaveForm(editingFormId === 'new' ? null : editingFormId, {
        code: editCode,
        purpose: editPurpose,
        officialFee: editFee,
        verificationNote: editNote,
        isActive: editActive,
      });
      setEditingFormId(null);
      setFeedback('IPO Pakistan form schedule updated.');
    } catch (err) {
      setFeedback(mapAppError(err, 'Saving IPO form').userMessage);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Trademark &amp; IPO Pakistan Workflow</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Four-stage trademark lifecycle tracking and editable IPO Pakistan form schedule.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab('cases')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === 'cases' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              4-Stage Cases ({cases.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('forms')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === 'forms' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              IPO Forms Master ({forms.length})
            </button>
          </div>

          {role === 'admin' && tab === 'cases' && (
            <button
              type="button"
              onClick={() => setShowNewCase((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              New TM Case
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          {feedback}
        </div>
      )}

      {tab === 'cases' ? (
        <>
          {showNewCase && role === 'admin' && (
            <form
              onSubmit={(e) => void handleCreateCase(e)}
              className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Stage 1 — Initial Receipt &amp; Case Opening</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Case / App Number</label>
                  <input
                    type="text"
                    required
                    value={caseNumber}
                    onChange={(e) => setCaseNumber(e.target.value)}
                    placeholder="TM-2026-101"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Trademark Name</label>
                  <input
                    type="text"
                    required
                    value={markName}
                    onChange={(e) => setMarkName(e.target.value)}
                    placeholder="Brand / Mark"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Class</label>
                  <input
                    type="text"
                    value={classNumber}
                    onChange={(e) => setClassNumber(e.target.value)}
                    placeholder="Class 35"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">IPO Form</label>
                  <select
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {sortedForms.filter((f) => f.isActive).map((f) => (
                      <option key={f.id} value={f.code}>
                        {f.code} — {f.purpose}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Client</label>
                  <select
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">Select client...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.clientCode} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">New Instructions Received</label>
                  <input
                    type="text"
                    value={instructionsReceived}
                    onChange={(e) => setInstructionsReceived(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Client Details &amp; Documents Received</label>
                  <input
                    type="text"
                    value={documentsReceived}
                    onChange={(e) => setDocumentsReceived(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Initial Case Information</label>
                  <input
                    type="text"
                    value={initialCaseInfo}
                    onChange={(e) => setInitialCaseInfo(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Date Received</label>
                    <input
                      type="date"
                      value={dateReceived}
                      onChange={(e) => setDateReceived(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Notes</label>
                    <input
                      type="text"
                      value={stage1Notes}
                      onChange={(e) => setStage1Notes(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewCase(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                >
                  {saving ? 'Creating...' : 'Create Trademark Case'}
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Cases Sidebar */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-xs font-semibold text-slate-500">Active Cases ({cases.length})</h3>
              <div className="mt-3 max-h-[540px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                {cases.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-500">No trademark cases yet.</p>
                ) : (
                  cases.map((tm) => (
                    <button
                      key={tm.id}
                      type="button"
                      onClick={() => {
                        setSelectedCaseId(tm.id);
                        setActiveStageTab(tm.currentStage);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-3 text-left ${
                        selectedCase?.id === tm.id ? 'bg-slate-100 dark:bg-slate-800' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-semibold text-slate-900 dark:text-white">{tm.caseNumber}</p>
                        <p className="truncate text-xs text-slate-600 dark:text-slate-300">{tm.markName}</p>
                      </div>
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Stage {tm.currentStage}/4</span>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* 4-Stage Detail Panel */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
              {!selectedCase ? (
                <div className="py-16 text-center text-sm text-slate-500">
                  <Scale className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-2">Select or create a trademark case to manage its four workflow stages.</p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                    <div>
                      <p className="font-mono text-xs text-slate-500">
                        {selectedCase.caseNumber} · {selectedCase.formCode || 'TM'} · {selectedCase.clientCode || 'No Client'}
                        {selectedCase.classNumber ? ` · ${selectedCase.classNumber}` : ''}
                      </p>
                      <h3 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{selectedCase.markName}</h3>
                      {selectedCase.formPurpose && (
                        <p className="text-xs text-slate-500">{selectedCase.formPurpose}</p>
                      )}
                    </div>
                    {role === 'admin' && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200">
                        <FileUp className="h-3.5 w-3.5" />
                        Attach Proof / Note
                        <input type="file" multiple className="hidden" onChange={(e) => void handleCaseFileUpload(e)} />
                      </label>
                    )}
                  </div>

                  {/* Stage Selector */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {([1, 2, 3, 4] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setActiveStageTab(st)}
                        className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                          activeStageTab === st
                            ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                        }`}
                      >
                        <p className="font-semibold">Stage {st}</p>
                        <p className="truncate opacity-80">
                          {st === 1 ? 'Initial Receipt' : st === 2 ? 'Assignment' : st === 3 ? 'Demand Notes' : 'Dispatch & Delivery'}
                        </p>
                      </button>
                    ))}
                  </div>

                  {/* Stage Form */}
                  <form
                    key={`${selectedCase.id}_s${activeStageTab}`}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleStageSave(activeStageTab, e.currentTarget);
                    }}
                    className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{STAGE_LABELS[activeStageTab]}</h4>

                    {activeStageTab === 1 && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Instructions Received</label>
                          <input name="instructionsReceived" defaultValue={selectedCase.stage1.instructionsReceived} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Documents Received</label>
                          <input name="documentsReceived" defaultValue={selectedCase.stage1.documentsReceived} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Initial Case Info</label>
                          <input name="initialCaseInfo" defaultValue={selectedCase.stage1.initialCaseInfo} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Date Received</label>
                          <input type="date" name="dateReceived" defaultValue={selectedCase.stage1.dateReceived} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Notes</label>
                          <input name="notes" defaultValue={selectedCase.stage1.notes} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                      </div>
                    )}

                    {activeStageTab === 2 && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Work Assigned</label>
                          <input name="workAssigned" defaultValue={selectedCase.stage2.workAssigned} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Assigned Person / Team</label>
                          <input name="assignedPerson" defaultValue={selectedCase.stage2.assignedPerson} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Assignment Date</label>
                          <input type="date" name="assignmentDate" defaultValue={selectedCase.stage2.assignmentDate} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Follow-Up Date</label>
                          <input type="date" name="followUpDate" defaultValue={selectedCase.stage2.followUpDate} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Related Work &amp; Pending Actions</label>
                          <input name="pendingActions" defaultValue={selectedCase.stage2.pendingActions} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                      </div>
                    )}

                    {activeStageTab === 3 && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Demand Note Status</label>
                          <input name="demandNoteStatus" defaultValue={selectedCase.stage3.demandNoteStatus} disabled={role !== 'admin'} placeholder="Prepared / Received" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Related Team Work</label>
                          <input name="teamWork" defaultValue={selectedCase.stage3.teamWork} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Required Action</label>
                          <input name="requiredAction" defaultValue={selectedCase.stage3.requiredAction} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Due Date</label>
                          <input type="date" name="dueDate" defaultValue={selectedCase.stage3.dueDate} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Pending Information</label>
                          <input name="pendingInfo" defaultValue={selectedCase.stage3.pendingInfo} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Updates</label>
                          <input name="updates" defaultValue={selectedCase.stage3.updates} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                      </div>
                    )}

                    {activeStageTab === 4 && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Ticket Dispatched Date</label>
                          <input type="date" name="ticketDispatchedDate" defaultValue={selectedCase.stage4.ticketDispatchedDate} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Ticket Received Date</label>
                          <input type="date" name="ticketReceivedDate" defaultValue={selectedCase.stage4.ticketReceivedDate} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Delivery Status</label>
                          <input name="deliveryStatus" defaultValue={selectedCase.stage4.deliveryStatus} disabled={role !== 'admin'} placeholder="Dispatched / Received / Delivered" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Delivery Date</label>
                          <input type="date" name="deliveryDate" defaultValue={selectedCase.stage4.deliveryDate} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Proof of Delivery Reference</label>
                          <input name="proofOfDelivery" defaultValue={selectedCase.stage4.proofOfDelivery} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Final Remarks</label>
                          <input name="finalRemarks" defaultValue={selectedCase.stage4.finalRemarks} disabled={role !== 'admin'} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                        </div>
                      </div>
                    )}

                    {role === 'admin' && (
                      <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                        <input
                          name="stageSummary"
                          type="text"
                          placeholder="Audit note for this stage update (preserved in history)..."
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <button
                          type="submit"
                          disabled={saving}
                          className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                        >
                          {saving ? 'Saving...' : `Save Stage ${activeStageTab}`}
                        </button>
                      </div>
                    )}
                  </form>

                  {/* Attachments & Preserved Stage History */}
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-white">Case Attachments ({caseAttachments.length})</h4>
                      <div className="mt-2 space-y-1.5">
                        {caseAttachments.length === 0 ? (
                          <p className="text-xs text-slate-500">No files attached.</p>
                        ) : (
                          caseAttachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => onPreviewAttachment(att)}
                              className="block w-full truncate rounded-lg border border-slate-200 px-3 py-1.5 text-left text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200"
                            >
                              {att.fileName}
                            </button>
                          ))
                        )}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-white">Stage Update History ({caseHistory.length})</h4>
                      <div className="mt-2 max-h-40 space-y-2 overflow-y-auto">
                        {caseHistory.map((h) => (
                          <div key={h.id} className="border-b border-slate-100 pb-1.5 text-xs dark:border-slate-800">
                            <p className="font-medium text-slate-900 dark:text-white">
                              Stage {h.stageNumber}: {h.stageName}
                            </p>
                            <p className="text-slate-600 dark:text-slate-300">{h.summary}</p>
                            <p className="font-mono text-slate-400">{new Date(h.createdAt).toLocaleString()} · {h.updatedBy}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        /* IPO Pakistan Form Master List */
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <p className="font-semibold">Schedule Verification Notes</p>
            <p className="mt-1">
              Supplied IPO Pakistan schedule records TM 56 as extension of time and TM 57 as restoration of abandoned trademark; TM 36 was omitted from the 2019 schedule; fees listed from the 2019 schedule must be verified before quoting clients.
            </p>
          </div>

          {role === 'admin' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setEditingFormId('new');
                  setEditCode('');
                  setEditPurpose('');
                  setEditFee('');
                  setEditNote('');
                  setEditActive(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-4 w-4" />
                Add IPO Form
              </button>
            </div>
          )}

          {editingFormId && role === 'admin' && (
            <form
              onSubmit={(e) => void handleSaveForm(e)}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                {editingFormId === 'new' ? 'Add New IPO Form' : `Edit ${editCode}`}
              </h4>
              <div className="grid gap-3 sm:grid-cols-4">
                <input
                  required
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value)}
                  placeholder="Form Code (e.g., TM 36)"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  required
                  value={editPurpose}
                  onChange={(e) => setEditPurpose(e.target.value)}
                  placeholder="Recorded Purpose"
                  className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  value={editFee}
                  onChange={(e) => setEditFee(e.target.value)}
                  placeholder="Official Fee"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <input
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Verification / usage note"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} />
                  Active Form
                </label>
                <button type="button" onClick={() => setEditingFormId(null)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900">
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Form</th>
                  <th className="px-4 py-3 font-medium">Recorded Purpose</th>
                  <th className="px-4 py-3 font-medium">Fee Reference</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  {role === 'admin' && <th className="px-4 py-3 font-medium text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedForms.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">{f.code}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-white">{f.purpose}</p>
                      {f.verificationNote && <p className="mt-0.5 text-slate-500">{f.verificationNote}</p>}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{f.officialFee || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={f.isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}>
                        {f.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {role === 'admin' && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFormId(f.id);
                            setEditCode(f.code);
                            setEditPurpose(f.purpose);
                            setEditFee(f.officialFee || '');
                            setEditNote(f.verificationNote || '');
                            setEditActive(f.isActive);
                          }}
                          className="font-medium text-slate-700 hover:underline dark:text-slate-300"
                        >
                          Edit
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
