import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import {
  ClientRecord,
  DEFAULT_PRIORITIES,
  TASK_STATUSES,
  TagRecord,
  TaskCategoryRecord,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  UserRole,
} from '../../types/domain';
import { mapAppError } from '../../lib/errors';

interface TasksViewProps {
  role: UserRole;
  tasks: TaskRecord[];
  clients: ClientRecord[];
  categories: TaskCategoryRecord[];
  tags: TagRecord[];
  priorityLevels: string[];
  onCreateTask: (input: {
    title: string;
    description?: string;
    clientId?: string;
    clientCode?: string;
    mainTaskType?: string;
    referenceTag?: string;
    categoryName: string;
    subcategoryName?: string;
    priority: TaskPriority;
    assignedTo?: string;
    dueDate?: string;
    reminderAt?: string;
    notes?: string;
    tags?: string[];
  }) => Promise<string>;
  onSelectTask: (task: TaskRecord) => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  role,
  tasks,
  clients,
  categories,
  tags,
  priorityLevels,
  onCreateTask,
  onSelectTask,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [clientId, setClientId] = useState('');
  const [categoryName, setCategoryName] = useState('Filing');
  const [subcategoryName, setSubcategoryName] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [assignedTo, setAssignedTo] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [reminderAt, setReminderAt] = useState('');
  const [mainTaskType, setMainTaskType] = useState('');
  const [referenceTag, setReferenceTag] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeCategory = useMemo(
    () => categories.find((c) => c.name === categoryName),
    [categories, categoryName]
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (statusFilter === 'review_queue') {
          if (!['Submitted for Review', 'Completed', 'Revision Required'].includes(t.status)) return false;
        } else if (statusFilter !== 'all' && t.status !== statusFilter) {
          return false;
        }
        if (categoryFilter !== 'all' && t.categoryName !== categoryFilter) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          (t.clientCode || '').toLowerCase().includes(q) ||
          (t.referenceTag || '').toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          (t.tags || []).some((tg) => tg.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [tasks, search, statusFilter, categoryFilter, priorityFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const client = clients.find((c) => c.id === clientId);
      await onCreateTask({
        title: title.trim(),
        description: description.trim(),
        clientId: client?.id,
        clientCode: client?.clientCode,
        mainTaskType: mainTaskType.trim() || subcategoryName || categoryName,
        referenceTag: referenceTag.trim() || client?.clientCode || 'General',
        categoryName,
        subcategoryName,
        priority,
        assignedTo: assignedTo.trim(),
        dueDate,
        reminderAt,
        notes: notes.trim(),
        tags: selectedTags,
      });
      setTitle('');
      setDescription('');
      setAssignedTo('');
      setDueDate('');
      setReminderAt('');
      setNotes('');
      setSelectedTags([]);
      setShowCreate(false);
    } catch (err) {
      setErrorMsg(mapAppError(err, 'Creating task').userMessage);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {role === 'reviewer' ? 'Supervisor Review Queue & Tasks' : 'Task Management'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {filteredTasks.length} of {tasks.length} tasks
          </p>
        </div>

        {role === 'admin' && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            {showCreate ? 'Close Form' : 'New Task'}
          </button>
        )}
      </div>

      {showCreate && role === 'admin' && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Create Operational Task</h3>
          {errorMsg && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Task Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Clear title describing the work"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Client Code</label>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">General / No Client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.clientCode} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Main Category</label>
              <select
                value={categoryName}
                onChange={(e) => {
                  setCategoryName(e.target.value);
                  setSubcategoryName('');
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Subcategory</label>
              <select
                value={subcategoryName}
                onChange={(e) => setSubcategoryName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">Select subcategory...</option>
                {(activeCategory?.subcategories || []).map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {(priorityLevels.length > 0 ? priorityLevels : [...DEFAULT_PRIORITIES]).map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Main Task Type Identifier</label>
              <input
                type="text"
                value={mainTaskType}
                onChange={(e) => setMainTaskType(e.target.value)}
                placeholder="e.g., NTN Creation, TM 01 Filing"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Reference Tag</label>
              <input
                type="text"
                value={referenceTag}
                onChange={(e) => setReferenceTag(e.target.value)}
                placeholder="e.g., Case-2026-TM01"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Assigned Person</label>
              <input
                type="text"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                placeholder="Operator / Team member"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Reminder Date &amp; Time</label>
              <input
                type="datetime-local"
                value={reminderAt}
                onChange={(e) => setReminderAt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Reusable Tags</label>
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value && !selectedTags.includes(e.target.value)) {
                    setSelectedTags((prev) => [...prev, e.target.value]);
                  }
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">Add existing tag...</option>
                {tags.map((tg) => (
                  <option key={tg.id} value={tg.name}>
                    {tg.name} ({tg.kind === 'task_type' ? 'Type' : 'Ref'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>Selected tags:</span>
              {selectedTags.map((tg) => (
                <button
                  key={tg}
                  type="button"
                  onClick={() => setSelectedTags((prev) => prev.filter((x) => x !== tg))}
                  className="underline hover:text-red-600"
                >
                  {tg} ×
                </button>
              ))}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Description / Purpose</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Notes</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
            >
              {saving ? 'Creating...' : 'Save Task'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Segmented Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by task title, client code, tag, or description..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="all">All Statuses</option>
          <option value="review_queue">Awaiting Review / Completed</option>
          {TASK_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="all">All Priorities</option>
          {(priorityLevels.length > 0 ? priorityLevels : [...DEFAULT_PRIORITIES]).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* High-Density Data Grid */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Client Ref</th>
              <th className="px-4 py-3 font-medium">Task &amp; Type</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Priority</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Due Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTasks.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  No matching tasks found.
                </td>
              </tr>
            ) : (
              filteredTasks.map((task) => {
                const statusTone =
                  task.status === 'Approved' || task.status === 'Resolved'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : task.status === 'Revision Required'
                      ? 'text-red-700 dark:text-red-400'
                      : task.status === 'Submitted for Review'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-800 dark:text-slate-200';
                return (
                  <tr
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <td className="px-4 py-3 font-mono font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {task.clientCode || task.referenceTag || 'General'}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-white">{task.title}</p>
                      <p className="text-slate-500">
                        {task.mainTaskType || 'Standard'}{task.assignedTo ? ` · Assigned: ${task.assignedTo}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {task.categoryName}{task.subcategoryName ? ` / ${task.subcategoryName}` : ''}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={task.priority === 'Urgent' ? 'font-semibold text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}>
                        {task.priority}
                      </span>
                    </td>
                    <td className={`px-4 py-3 font-medium whitespace-nowrap ${statusTone}`}>{task.status}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {task.dueDate || '—'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
