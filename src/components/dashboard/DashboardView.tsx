import React, { useMemo, useState } from 'react';
import { Bell, CalendarClock, CheckSquare, Plus } from 'lucide-react';
import {
  ClientRecord,
  ConversationRecord,
  DEFAULT_PRIORITIES,
  ReminderRecord,
  TaskCategoryRecord,
  TaskPriority,
  TaskRecord,
  UserRole,
} from '../../types/domain';
import { mapAppError } from '../../lib/errors';

interface DashboardViewProps {
  role: UserRole;
  clients: ClientRecord[];
  tasks: TaskRecord[];
  categories: TaskCategoryRecord[];
  reminders: ReminderRecord[];
  conversations: ConversationRecord[];
  priorityLevels: string[];
  onQuickCreateTask: (input: {
    title: string;
    description?: string;
    clientId?: string;
    clientCode?: string;
    categoryName: string;
    subcategoryName?: string;
    priority: TaskPriority;
    dueDate?: string;
    notes?: string;
  }) => Promise<string>;
  onSelectTask: (task: TaskRecord) => void;
  onToggleReminder: (reminder: ReminderRecord) => Promise<void>;
  onNavigate: (tab: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  role,
  clients,
  tasks,
  categories,
  reminders,
  conversations,
  priorityLevels,
  onQuickCreateTask,
  onSelectTask,
  onToggleReminder,
  onNavigate,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [clientId, setClientId] = useState('');
  const [categoryName, setCategoryName] = useState('Filing');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const metrics = useMemo(() => {
    const receivedToday = tasks.filter((t) => t.createdAt.slice(0, 10) === todayStr).length;
    const assignedToday = tasks.filter((t) => t.status === 'Assigned' && t.updatedAt.slice(0, 10) === todayStr).length;
    const completedToday = tasks.filter(
      (t) => ['Completed', 'Approved', 'Resolved'].includes(t.status) && (t.completedAt?.slice(0, 10) === todayStr || t.updatedAt.slice(0, 10) === todayStr)
    ).length;
    const stillPending = tasks.filter((t) => ['New', 'Assigned', 'In Progress', 'Waiting for Client', 'Pending'].includes(t.status)).length;
    const awaitingReview = tasks.filter((t) => t.status === 'Submitted for Review').length;
    const overdue = tasks.filter(
      (t) => t.dueDate && t.dueDate < todayStr && !['Completed', 'Approved', 'Resolved'].includes(t.status)
    ).length;

    return { receivedToday, assignedToday, completedToday, stillPending, awaitingReview, overdue };
  }, [tasks, todayStr]);

  const pendingTasks = useMemo(
    () =>
      tasks
        .filter((t) => !['Approved', 'Resolved'].includes(t.status))
        .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
        .slice(0, 8),
    [tasks]
  );

  const tomorrowTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (t.dueDate === tomorrow || (t.dueDate && t.dueDate < todayStr)) &&
          !['Completed', 'Approved', 'Resolved'].includes(t.status)
      ),
    [tasks, todayStr, tomorrow]
  );

  const activeReminders = useMemo(
    () => reminders.filter((r) => !r.isDone).sort((a, b) => a.dueAt.localeCompare(b.dueAt)).slice(0, 6),
    [reminders]
  );

  const recentConversations = useMemo(
    () => [...conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
    [conversations]
  );

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const client = clients.find((c) => c.id === clientId);
      await onQuickCreateTask({
        title: title.trim(),
        description: description.trim(),
        clientId: client?.id,
        clientCode: client?.clientCode,
        categoryName,
        priority,
        dueDate,
        notes: notes.trim(),
      });
      setTitle('');
      setDescription('');
      setDueDate('');
      setNotes('');
      setFeedback('Task created.');
    } catch (err) {
      setFeedback(mapAppError(err, 'Quick Add Task').userMessage);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Today's Summary KPI Strip */}
      <section aria-label="Today's Summary">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Today&apos;s Operational Summary</h2>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{todayStr}</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Received Today', value: metrics.receivedToday, tone: 'text-slate-900 dark:text-white' },
            { label: 'Assigned Today', value: metrics.assignedToday, tone: 'text-slate-900 dark:text-white' },
            { label: 'Completed Today', value: metrics.completedToday, tone: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Still Pending', value: metrics.stillPending, tone: 'text-slate-900 dark:text-white' },
            { label: 'Awaiting Review', value: metrics.awaitingReview, tone: 'text-amber-600 dark:text-amber-400' },
            { label: 'Overdue', value: metrics.overdue, tone: 'text-red-600 dark:text-red-400' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
              <p className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${stat.tone}`}>{stat.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Main Split: Quick Add Task (Admin) + Pending & Reminders */}
      <div className="grid gap-8 lg:grid-cols-12">
        {role === 'admin' && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Quick Add Task</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Capture an assignment with client reference in seconds.
            </p>

            <form onSubmit={(e) => void handleQuickAdd(e)} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Task Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., NTN Creation for Client 104"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Client Reference</label>
                  <select
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">General / Unlinked</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.clientCode} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Category</label>
                  <select
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {(categories.length > 0 ? categories : [{ id: '1', name: 'Filing' }, { id: '2', name: 'NTN' }, { id: '3', name: 'SECP' }, { id: '4', name: 'Trademark / IPO Pakistan' }, { id: '5', name: 'Other' }]).map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {(priorityLevels.length > 0 ? priorityLevels : [...DEFAULT_PRIORITIES]).map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Purpose / Context</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Instructions received or required filing action..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Internal remarks..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              {feedback && <p className="text-xs text-slate-600 dark:text-slate-300">{feedback}</p>}

              <button
                type="submit"
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-4 w-4" />
                {saving ? 'Saving Task...' : 'Create Task'}
              </button>
            </form>
          </section>
        )}

        {/* Active & Pending Tasks */}
        <section className={`rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 ${role === 'admin' ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <CheckSquare className="h-4 w-4 text-slate-500" />
              Current &amp; Pending Tasks
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-medium text-slate-700 hover:text-slate-900 underline-offset-4 hover:underline dark:text-slate-300 dark:hover:text-white"
            >
              View All Tasks
            </button>
          </div>

          {pendingTasks.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500">No active tasks pending. Create a task to begin tracking work.</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {pendingTasks.map((task) => {
                const isOverdue = task.dueDate && task.dueDate < todayStr;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="flex w-full items-center justify-between gap-4 py-3 text-left hover:bg-slate-50 px-2 rounded-lg transition-colors dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{task.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{task.clientCode || task.referenceTag || 'General'}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{task.categoryName}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className={task.priority === 'Urgent' ? 'font-medium text-red-600 dark:text-red-400' : ''}>{task.priority}</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200">{task.status}</p>
                      <p className={`mt-0.5 font-mono text-xs tabular-nums ${isOverdue ? 'text-red-600 dark:text-red-400' : 'text-slate-500'}`}>
                        {task.dueDate || 'No due date'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Tomorrow Planning, Reminders & Recent WhatsApp Activity */}
      <div className="grid gap-8 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <CalendarClock className="h-4 w-4 text-slate-500" />
            Tomorrow&apos;s Planning &amp; Follow-Ups
          </h2>
          {tomorrowTasks.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No follow-ups or overdue items scheduled for tomorrow.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {tomorrowTasks.slice(0, 6).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTask(t)}
                  className="block w-full py-2.5 text-left hover:bg-slate-50 px-1.5 rounded dark:hover:bg-slate-800/50"
                >
                  <p className="truncate text-xs font-medium text-slate-900 dark:text-white">{t.title}</p>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">
                    {t.clientCode || 'General'} · Due {t.dueDate}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Bell className="h-4 w-4 text-slate-500" />
            Upcoming Reminders
          </h2>
          {activeReminders.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No active reminders pending.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {activeReminders.map((rem) => (
                <label key={rem.id} className="flex cursor-pointer items-start gap-2.5 py-2.5 text-xs">
                  <input
                    type="checkbox"
                    checked={rem.isDone}
                    onChange={() => void onToggleReminder(rem)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white">{rem.title}</p>
                    <p className="font-mono text-slate-500">
                      {rem.clientCode ? `${rem.clientCode} · ` : ''}{new Date(rem.dueAt).toLocaleString()}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Imported Chats</h2>
            <button
              type="button"
              onClick={() => onNavigate('conversations')}
              className="text-xs font-medium text-slate-700 hover:underline dark:text-slate-300"
            >
              Open Records
            </button>
          </div>
          {recentConversations.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No WhatsApp exports imported yet.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {recentConversations.map((c) => (
                <div key={c.id} className="py-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium text-slate-900 dark:text-white">{c.contactName}</span>
                    <span className="font-mono text-slate-500 tabular-nums">{c.messageCount} msgs</span>
                  </div>
                  <p className="mt-0.5 text-slate-500">
                    {c.clientCode || 'No Client Code'}{c.phoneNumber ? ` · ${c.phoneNumber}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
