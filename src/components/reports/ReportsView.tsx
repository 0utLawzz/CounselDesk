import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { ClientRecord, MediaAttachmentRecord, TaskRecord } from '../../types/domain';
import { generateSupervisorPdfReport } from '../../lib/pdfReports';

interface ReportsViewProps {
  userEmail: string;
  tasks: TaskRecord[];
  clients: ClientRecord[];
  attachments: MediaAttachmentRecord[];
  onSelectTask: (task: TaskRecord) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  userEmail,
  tasks,
  clients,
  attachments,
  onSelectTask,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const todayStr = new Date().toISOString().slice(0, 10);

  const dailyTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.createdAt.slice(0, 10) === todayStr ||
          t.updatedAt.slice(0, 10) === todayStr ||
          t.dueDate === todayStr ||
          t.status === 'Submitted for Review'
      ),
    [tasks, todayStr]
  );

  const monthlyTasks = useMemo(
    () =>
      tasks.filter(
        (t) => t.createdAt.slice(0, 7) === selectedMonth || t.updatedAt.slice(0, 7) === selectedMonth
      ),
    [selectedMonth, tasks]
  );

  const monthlyStats = useMemo(() => {
    const received = monthlyTasks.length;
    const completed = monthlyTasks.filter((t) => ['Completed', 'Approved', 'Resolved'].includes(t.status)).length;
    const pending = monthlyTasks.filter((t) => ['New', 'Assigned', 'In Progress', 'Waiting for Client', 'Pending'].includes(t.status)).length;
    const overdue = monthlyTasks.filter((t) => t.dueDate && t.dueDate < todayStr && !['Completed', 'Approved', 'Resolved'].includes(t.status)).length;
    const approved = monthlyTasks.filter((t) => t.status === 'Approved' || t.status === 'Resolved').length;
    const revisions = monthlyTasks.filter((t) => t.status === 'Revision Required').length;
    return { received, completed, pending, overdue, approved, revisions };
  }, [monthlyTasks, todayStr]);

  const clientPerformance = useMemo(() => {
    return clients.map((c) => {
      const cTasks = monthlyTasks.filter((t) => t.clientId === c.id || t.clientCode === c.clientCode);
      const done = cTasks.filter((t) => ['Completed', 'Approved', 'Resolved'].includes(t.status)).length;
      const open = cTasks.length - done;
      return { client: c, total: cTasks.length, done, open };
    }).filter((row) => row.total > 0);
  }, [clients, monthlyTasks]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Daily, Monthly &amp; Supervisor PDF Reports</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate structured PDF summaries with task references, evidence counts, and supervisor remarks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              generateSupervisorPdfReport({
                title: 'Daily Supervisor Summary',
                periodLabel: todayStr,
                generatedBy: userEmail,
                tasks: dailyTasks.length > 0 ? dailyTasks : tasks.slice(0, 25),
                attachments,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Daily PDF
          </button>

          <button
            type="button"
            onClick={() =>
              generateSupervisorPdfReport({
                title: 'Monthly Performance Report',
                periodLabel: selectedMonth,
                generatedBy: userEmail,
                tasks: monthlyTasks,
                attachments,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Monthly PDF
          </button>
        </div>
      </div>

      {/* Monthly KPI Summary */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Monthly Performance Overview</h3>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Total Received', val: monthlyStats.received },
            { label: 'Completed', val: monthlyStats.completed },
            { label: 'Pending', val: monthlyStats.pending },
            { label: 'Overdue', val: monthlyStats.overdue },
            { label: 'Approved / Resolved', val: monthlyStats.approved },
            { label: 'Revision Requests', val: monthlyStats.revisions },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">{item.label}</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{item.val}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Client-wise Performance & Daily Review List */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Client-Wise Activity ({selectedMonth})</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 font-medium">Client</th>
                  <th className="py-2 font-medium text-right">Total</th>
                  <th className="py-2 font-medium text-right">Done</th>
                  <th className="py-2 font-medium text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {clientPerformance.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">No client tasks in this month.</td>
                  </tr>
                ) : (
                  clientPerformance.map((row) => (
                    <tr key={row.client.id}>
                      <td className="py-2.5">
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">{row.client.clientCode}</span>
                        <span className="ml-2 text-slate-600 dark:text-slate-300">{row.client.name}</span>
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{row.total}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{row.done}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{row.open}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Today&apos;s Activity &amp; Review Items ({dailyTasks.length})</h3>
          <div className="mt-3 max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {dailyTasks.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No tasks updated or due today.</p>
            ) : (
              dailyTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTask(t)}
                  className="flex w-full items-center justify-between py-2.5 px-1.5 text-left hover:bg-slate-50 rounded dark:hover:bg-slate-800/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-900 dark:text-white">{t.title}</p>
                    <p className="text-xs text-slate-500">{t.clientCode || 'General'} · {t.categoryName}</p>
                  </div>
                  <span className="ml-2 shrink-0 text-xs font-medium text-slate-700 dark:text-slate-300">{t.status}</span>
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
