import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  CheckSquare,
  Eye,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Scale,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useWorkspaceData } from './hooks/useWorkspaceData';
import { AuthScreen } from './components/auth/AuthScreen';
import { DashboardView } from './components/dashboard/DashboardView';
import { TasksView } from './components/tasks/TasksView';
import { ClientsView } from './components/clients/ClientsView';
import { ConversationsView } from './components/conversations/ConversationsView';
import { TrademarkView } from './components/trademark/TrademarkView';
import { LettersView } from './components/letters/LettersView';
import { ReportsView } from './components/reports/ReportsView';
import { SettingsView } from './components/settings/SettingsView';
import { TaskDetailModal } from './components/tasks/TaskDetailModal';
import { MediaPreviewModal } from './components/shared/MediaPreviewModal';
import { PWAInstallButton } from './components/shared/PWAInstallButton';
import { OfflineIndicator } from './components/shared/OfflineIndicator';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { BOOTSTRAPPED_ADMIN_EMAIL, MediaAttachmentRecord, TaskRecord, UserRole } from './types/domain';

type NavTab = 'dashboard' | 'tasks' | 'clients' | 'conversations' | 'trademark' | 'letters' | 'reports' | 'settings';

function WorkspaceApp() {
  const ws = useWorkspaceData();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<MediaAttachmentRecord | null>(null);
  const [previewAsReviewer, setPreviewAsReviewer] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const selectedTask: TaskRecord | null = useMemo(
    () => (selectedTaskId ? ws.tasks.find((t) => t.id === selectedTaskId) || null : null),
    [selectedTaskId, ws.tasks]
  );

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      return next;
    });
  };

  if (ws.authState !== 'ready' || !ws.profile) {
    return (
      <>
        <AuthScreen
          authState={ws.authState}
          userEmail={ws.firebaseUser?.email}
          errorBanner={ws.errorBanner}
          onSignIn={() => void ws.signInWithGoogle()}
          onLogout={() => void ws.logout()}
        />
        <OfflineIndicator />
      </>
    );
  }

  const effectiveRole: UserRole = previewAsReviewer ? 'reviewer' : ws.profile.role;

  const navItems: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'tasks', label: effectiveRole === 'reviewer' ? 'Review Queue' : 'Tasks', icon: CheckSquare },
    { id: 'clients', label: 'Clients', icon: Users },
    { id: 'conversations', label: 'WhatsApp Records', icon: MessageSquare, adminOnly: true },
    { id: 'trademark', label: 'Trademark & IPO', icon: Scale },
    { id: 'letters', label: 'Letters & Notices', icon: FileText },
    { id: 'reports', label: 'Reports & PDF', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings, adminOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !item.adminOnly || effectiveRole === 'admin');
  const activeNavLabel = visibleNav.find((n) => n.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
            <Briefcase className="h-4 w-4" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            CounselDesk
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3 dark:border-slate-800">
          <div className="text-xs">
            <p className="truncate font-semibold text-slate-900 dark:text-white">{ws.profile.displayName}</p>
            <p className="truncate text-slate-500 dark:text-slate-400">
              {ws.profile.role === 'admin' ? 'Admin / Operator' : 'Reviewer / Supervisor'}
            </p>
          </div>

          {ws.profile.role === 'admin' && (
            <button
              type="button"
              onClick={() => {
                const next = !previewAsReviewer;
                setPreviewAsReviewer(next);
                if (next && (activeTab === 'settings' || activeTab === 'conversations')) {
                  setActiveTab('tasks');
                }
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Eye className="h-3.5 w-3.5" />
              {previewAsReviewer ? 'Exit Reviewer Preview' : 'Preview Reviewer UI'}
            </button>
          )}

          <button
            type="button"
            onClick={() => void ws.logout()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative flex w-64 flex-col bg-white p-4 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <span className="font-display text-base font-bold text-slate-900 dark:text-white">CounselDesk</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 flex-1 space-y-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium ${
                      activeTab === item.id
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={() => void ws.logout()}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 py-2 text-xs font-medium dark:border-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
              <span className="font-medium text-slate-900 dark:text-white">Workspace</span>
              <span aria-hidden="true">/</span>
              <span className="truncate font-medium text-slate-700 dark:text-slate-300">{activeNavLabel}</span>
              {previewAsReviewer && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="font-medium text-amber-700 dark:text-amber-400">Reviewer Preview</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle color theme"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-8">
          {ws.errorBanner && (
            <div className="mb-6 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              <span>{ws.errorBanner}</span>
              <button type="button" onClick={() => ws.setErrorBanner(null)} className="ml-4 font-medium underline">
                Dismiss
              </button>
            </div>
          )}

          {ws.dataLoading && ws.tasks.length === 0 && ws.clients.length === 0 ? (
            <div className="space-y-4">
              <div className="h-24 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/60" />
              <div className="h-64 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/60" />
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  role={effectiveRole}
                  clients={ws.clients}
                  tasks={ws.tasks}
                  categories={ws.categories}
                  reminders={ws.reminders}
                  conversations={ws.conversations}
                  priorityLevels={ws.settings?.priorityLevels || []}
                  onQuickCreateTask={ws.createTask}
                  onSelectTask={(t) => setSelectedTaskId(t.id)}
                  onToggleReminder={ws.toggleReminder}
                  onNavigate={(tab) => setActiveTab(tab as NavTab)}
                />
              )}

              {activeTab === 'tasks' && (
                <TasksView
                  role={effectiveRole}
                  tasks={ws.tasks}
                  clients={ws.clients}
                  categories={ws.categories}
                  tags={ws.tags}
                  priorityLevels={ws.settings?.priorityLevels || []}
                  onCreateTask={ws.createTask}
                  onSelectTask={(t) => setSelectedTaskId(t.id)}
                />
              )}

              {activeTab === 'clients' && (
                <ClientsView
                  role={effectiveRole}
                  clients={ws.clients}
                  tasks={ws.tasks}
                  conversations={ws.conversations}
                  attachments={ws.attachments}
                  trademarkCases={ws.trademarkCases}
                  letters={ws.letters}
                  onCreateClient={ws.createClient}
                  onUpdateClient={ws.updateClient}
                  onSelectTask={(t) => setSelectedTaskId(t.id)}
                  onPreviewAttachment={setPreviewAttachment}
                />
              )}

              {activeTab === 'conversations' && effectiveRole === 'admin' && (
                <ConversationsView
                  role={effectiveRole}
                  clients={ws.clients}
                  conversations={ws.conversations}
                  messages={ws.messages}
                  attachments={ws.attachments}
                  onImportMessages={ws.importWhatsAppMessages}
                  onPreviewAttachment={setPreviewAttachment}
                />
              )}

              {activeTab === 'trademark' && (
                <TrademarkView
                  role={effectiveRole}
                  clients={ws.clients}
                  cases={ws.trademarkCases}
                  stageHistory={ws.trademarkStageHistory}
                  forms={ws.trademarkForms}
                  attachments={ws.attachments}
                  onCreateCase={ws.createTrademarkCase}
                  onUpdateStage={ws.updateTrademarkStage}
                  onSaveForm={ws.saveTrademarkForm}
                  onUploadAttachment={ws.uploadAttachment}
                  onPreviewAttachment={setPreviewAttachment}
                />
              )}

              {activeTab === 'letters' && (
                <LettersView
                  role={effectiveRole}
                  letters={ws.letters}
                  clients={ws.clients}
                  tasks={ws.tasks}
                  trademarkCases={ws.trademarkCases}
                  onCreateLetter={ws.createLetterRecord}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView
                  userEmail={ws.profile.email}
                  tasks={ws.tasks}
                  clients={ws.clients}
                  attachments={ws.attachments}
                  onSelectTask={(t) => setSelectedTaskId(t.id)}
                />
              )}

              {activeTab === 'settings' && effectiveRole === 'admin' && (
                <SettingsView
                  adminEmail={BOOTSTRAPPED_ADMIN_EMAIL}
                  reviewerEmail={ws.reviewerEmail}
                  authorizedEmails={ws.authorizedEmails}
                  categories={ws.categories}
                  tags={ws.tags}
                  settings={ws.settings}
                  auditLogs={ws.auditLogs}
                  onAuthorizeReviewer={ws.saveReviewerAuthorization}
                  onSaveCategory={ws.saveCategory}
                  onCreateTag={ws.createTag}
                  onRenameTag={ws.renameTag}
                  onDeleteTag={ws.deleteTag}
                  onUpdateSettings={ws.updateWorkspaceSettings}
                />
              )}
            </>
          )}
        </main>
      </div>

      <TaskDetailModal
        task={selectedTask}
        role={ws.profile.role}
        isPreviewReviewer={previewAsReviewer}
        attachments={ws.attachments}
        comments={ws.comments}
        statusHistory={ws.statusHistory}
        conversations={ws.conversations}
        messages={ws.messages}
        onClose={() => setSelectedTaskId(null)}
        onStatusChange={ws.updateTaskStatus}
        onAddComment={ws.addTaskComment}
        onUpdateDetails={ws.updateTaskDetails}
        onUploadAttachment={ws.uploadAttachment}
        onPreviewAttachment={setPreviewAttachment}
      />

      <MediaPreviewModal
        attachment={previewAttachment}
        canDelete={effectiveRole === 'admin'}
        getBlobUrl={ws.getMediaBlobUrl}
        onDelete={ws.deleteMediaAttachment}
        onClose={() => setPreviewAttachment(null)}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
