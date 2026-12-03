import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleAuthProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { mapAppError } from '../lib/errors';
import {
  ApplicationSettingsRecord,
  AuditLogRecord,
  AuthorizedEmail,
  BOOTSTRAPPED_ADMIN_EMAIL,
  ClientRecord,
  ConversationRecord,
  DEFAULT_CATEGORIES_SEED,
  DEFAULT_PRIORITIES,
  DEFAULT_TRADEMARK_FORMS_SEED,
  LetterRecord,
  MediaAttachmentRecord,
  MediaBlobRecord,
  ReminderRecord,
  TagRecord,
  TaskCategoryRecord,
  TaskCommentRecord,
  TaskRecord,
  TaskStatus,
  TaskStatusHistoryRecord,
  TrademarkCaseRecord,
  TrademarkFormRecord,
  TrademarkStageHistoryRecord,
  UserProfile,
  UserRole,
  WhatsAppMessageRecord,
} from '../types/domain';

function tsToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export type AuthGateState = 'loading' | 'signed_out' | 'unauthorized' | 'ready';

export function useWorkspaceData() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authState, setAuthState] = useState<AuthGateState>('loading');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [authorizedEmails, setAuthorizedEmails] = useState<AuthorizedEmail[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [messages, setMessages] = useState<WhatsAppMessageRecord[]>([]);
  const [attachments, setAttachments] = useState<MediaAttachmentRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [statusHistory, setStatusHistory] = useState<TaskStatusHistoryRecord[]>([]);
  const [comments, setComments] = useState<TaskCommentRecord[]>([]);
  const [categories, setCategories] = useState<TaskCategoryRecord[]>([]);
  const [tags, setTags] = useState<TagRecord[]>([]);
  const [trademarkCases, setTrademarkCases] = useState<TrademarkCaseRecord[]>([]);
  const [trademarkStageHistory, setTrademarkStageHistory] = useState<TrademarkStageHistoryRecord[]>([]);
  const [trademarkForms, setTrademarkForms] = useState<TrademarkFormRecord[]>([]);
  const [letters, setLetters] = useState<LetterRecord[]>([]);
  const [reminders, setReminders] = useState<ReminderRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [settings, setSettings] = useState<ApplicationSettingsRecord | null>(null);
  const [dataLoading, setDataLoading] = useState(false);

  const seededRef = useRef(false);

  const reviewerEmail = useMemo(() => {
    const fromSettings = settings?.reviewerEmail?.toLowerCase().trim();
    if (fromSettings) return fromSettings;
    const rev = authorizedEmails.find((e) => e.role === 'reviewer');
    return rev?.email.toLowerCase().trim() || '';
  }, [settings, authorizedEmails]);

  const signInWithGoogle = useCallback(async () => {
    setErrorBanner(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      const mapped = mapAppError(err, 'Google sign-in');
      setErrorBanner(mapped.userMessage);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setAuthState('signed_out');
    seededRef.current = false;
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user || !user.email) {
        setProfile(null);
        setAuthState('signed_out');
        return;
      }

      const emailLower = user.email.toLowerCase();
      setAuthState('loading');

      try {
        const userDocRef = doc(db, 'users', user.uid);
        const existingUserSnap = await getDoc(userDocRef);

        if (existingUserSnap.exists()) {
          const data = existingUserSnap.data();
          setProfile({
            id: existingUserSnap.id,
            uid: data.uid,
            email: data.email,
            displayName: data.displayName,
            role: data.role as UserRole,
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          });
          setAuthState('ready');
          return;
        }

        let assignedRole: UserRole | null = null;
        if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL) {
          assignedRole = 'admin';
        } else {
          const allowSnap = await getDoc(doc(db, 'authorized_emails', emailLower));
          if (allowSnap.exists()) {
            const allowData = allowSnap.data();
            assignedRole = allowData.role as UserRole;
          }
        }

        if (!assignedRole) {
          setProfile(null);
          setAuthState('unauthorized');
          return;
        }

        const newProfile = {
          uid: user.uid,
          email: emailLower,
          displayName: user.displayName || emailLower.split('@')[0],
          role: assignedRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await setDoc(userDocRef, newProfile);
        setProfile({
          id: user.uid,
          uid: user.uid,
          email: emailLower,
          displayName: newProfile.displayName,
          role: assignedRole,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        setAuthState('ready');
      } catch (err) {
        const mapped = mapAppError(err, 'Account verification');
        setErrorBanner(mapped.userMessage);
        setAuthState('unauthorized');
      }
    });

    return () => unsub();
  }, []);

  // Seed default categories, IPO forms, and settings when Admin signs in for the first time
  useEffect(() => {
    if (authState !== 'ready' || !profile || profile.role !== 'admin' || seededRef.current) return;
    seededRef.current = true;

    const ensureInitialSeeds = async () => {
      try {
        const settingsRef = doc(db, 'application_settings', 'workspace');
        const settingsSnap = await getDoc(settingsRef);
        if (!settingsSnap.exists()) {
          await setDoc(settingsRef, {
            defaultRetentionDays: 365,
            priorityLevels: [...DEFAULT_PRIORITIES],
            reviewerEmail: '',
            backupRecords: [],
            updatedBy: profile.email,
            updatedAt: serverTimestamp(),
          });
        }

        const catsSnap = await getDocs(collection(db, 'task_categories'));
        if (catsSnap.empty) {
          const batch = writeBatch(db);
          DEFAULT_CATEGORIES_SEED.forEach((cat, idx) => {
            const ref = doc(db, 'task_categories', `cat_${idx + 1}`);
            batch.set(ref, {
              name: cat.name,
              subcategories: cat.subcategories,
              sortOrder: cat.sortOrder,
              isActive: true,
              reviewerEmail: settingsSnap.data()?.reviewerEmail || '',
              createdBy: profile.uid,
              updatedAt: serverTimestamp(),
            });
          });
          await batch.commit();
        }

        const formsSnap = await getDocs(collection(db, 'trademark_forms'));
        if (formsSnap.empty) {
          const batch = writeBatch(db);
          DEFAULT_TRADEMARK_FORMS_SEED.forEach((form) => {
            const id = form.code.toLowerCase().replace(/\s+/g, '_');
            batch.set(doc(db, 'trademark_forms', id), {
              code: form.code,
              purpose: form.purpose,
              officialFee: form.officialFee,
              verificationNote: form.verificationNote,
              isActive: true,
              sortOrder: form.sortOrder,
              reviewerEmail: settingsSnap.data()?.reviewerEmail || '',
              createdBy: profile.uid,
              updatedAt: serverTimestamp(),
            });
          });
          await batch.commit();
        }
      } catch (err) {
        console.error('Seed check error:', err);
      }
    };

    void ensureInitialSeeds();
  }, [authState, profile]);

  // Real-time collection subscriptions
  useEffect(() => {
    if (authState !== 'ready' || !profile) return;
    setDataLoading(true);

    const isAdminUser = profile.role === 'admin' || profile.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
    const emailLower = profile.email.toLowerCase();

    const scopedCol = (name: string) =>
      isAdminUser ? collection(db, name) : query(collection(db, name), where('reviewerEmail', '==', emailLower));

    const unsubs: Array<() => void> = [];

    const listen = <T extends { id: string }>(
      name: string,
      q: ReturnType<typeof scopedCol>,
      setter: (items: T[]) => void,
      mapper: (id: string, data: Record<string, unknown>) => T
    ) => {
      const unsub = onSnapshot(
        q,
        (snap) => {
          const list = snap.docs.map((d) => mapper(d.id, d.data() as Record<string, unknown>));
          setter(list);
          setDataLoading(false);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, name);
        }
      );
      unsubs.push(unsub);
    };

    if (isAdminUser) {
      listen<AuthorizedEmail>(
        'authorized_emails',
        collection(db, 'authorized_emails'),
        setAuthorizedEmails,
        (id, d) => ({
          id,
          email: String(d.email || id),
          role: (d.role as UserRole) || 'reviewer',
          label: d.label ? String(d.label) : undefined,
          addedBy: String(d.addedBy || ''),
          createdAt: tsToIso(d.createdAt),
        })
      );
    }

    listen<ClientRecord>('clients', scopedCol('clients'), setClients, (id, d) => ({
      id,
      clientCode: String(d.clientCode || ''),
      name: String(d.name || ''),
      phone: d.phone ? String(d.phone) : undefined,
      email: d.email ? String(d.email) : undefined,
      notes: d.notes ? String(d.notes) : undefined,
      reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : undefined,
      createdBy: String(d.createdBy || ''),
      createdAt: tsToIso(d.createdAt),
      updatedAt: tsToIso(d.updatedAt),
    }));

    listen<ConversationRecord>('conversations', scopedCol('conversations'), setConversations, (id, d) => ({
      id,
      contactName: String(d.contactName || ''),
      phoneNumber: d.phoneNumber ? String(d.phoneNumber) : undefined,
      clientId: d.clientId ? String(d.clientId) : undefined,
      clientCode: d.clientCode ? String(d.clientCode) : undefined,
      messageCount: Number(d.messageCount || 0),
      lastMessageAt: d.lastMessageAt ? String(d.lastMessageAt) : undefined,
      reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : undefined,
      createdBy: String(d.createdBy || ''),
      createdAt: tsToIso(d.createdAt),
      updatedAt: tsToIso(d.updatedAt),
    }));

    listen<WhatsAppMessageRecord>('messages', scopedCol('messages'), setMessages, (id, d) => ({
      id,
      conversationId: String(d.conversationId || ''),
      sender: String(d.sender || ''),
      body: String(d.body || ''),
      timestampIso: String(d.timestampIso || ''),
      displayTimestamp: d.displayTimestamp ? String(d.displayTimestamp) : undefined,
      messageHash: String(d.messageHash || ''),
      hasMedia: Boolean(d.hasMedia),
      mediaId: d.mediaId ? String(d.mediaId) : undefined,
      mediaFileName: d.mediaFileName ? String(d.mediaFileName) : undefined,
      reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : undefined,
      createdBy: String(d.createdBy || ''),
      createdAt: tsToIso(d.createdAt),
    }));

    listen<MediaAttachmentRecord>('media_attachments', scopedCol('media_attachments'), setAttachments, (id, d) => ({
      id,
      ownerType: (d.ownerType as MediaAttachmentRecord['ownerType']) || 'task',
      ownerId: String(d.ownerId || ''),
      conversationId: d.conversationId ? String(d.conversationId) : undefined,
      messageId: d.messageId ? String(d.messageId) : undefined,
      taskId: d.taskId ? String(d.taskId) : undefined,
      clientId: d.clientId ? String(d.clientId) : undefined,
      fileName: String(d.fileName || ''),
      mimeType: String(d.mimeType || ''),
      sizeBytes: Number(d.sizeBytes || 0),
      fileHash: d.fileHash ? String(d.fileHash) : undefined,
      messageTimestampIso: d.messageTimestampIso ? String(d.messageTimestampIso) : undefined,
      isDeleted: Boolean(d.isDeleted),
      deletedAt: d.deletedAt ? String(d.deletedAt) : undefined,
      deletedBy: d.deletedBy ? String(d.deletedBy) : undefined,
      deletionReason: d.deletionReason ? String(d.deletionReason) : undefined,
      retentionDays: d.retentionDays ? Number(d.retentionDays) : undefined,
      reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : undefined,
      createdBy: String(d.createdBy || ''),
      createdAt: tsToIso(d.createdAt),
    }));

    listen<TaskRecord>('tasks', scopedCol('tasks'), setTasks, (id, d) => ({
      id,
      title: String(d.title || ''),
      description: d.description ? String(d.description) : undefined,
      clientId: d.clientId ? String(d.clientId) : undefined,
      clientCode: d.clientCode ? String(d.clientCode) : undefined,
      mainTaskType: d.mainTaskType ? String(d.mainTaskType) : undefined,
      referenceTag: d.referenceTag ? String(d.referenceTag) : undefined,
      categoryId: d.categoryId ? String(d.categoryId) : undefined,
      categoryName: String(d.categoryName || 'Other'),
      subcategoryName: d.subcategoryName ? String(d.subcategoryName) : undefined,
      priority: (d.priority as TaskRecord['priority']) || 'Normal',
      assignedTo: d.assignedTo ? String(d.assignedTo) : undefined,
      dueDate: d.dueDate ? String(d.dueDate) : undefined,
      reminderAt: d.reminderAt ? String(d.reminderAt) : undefined,
      status: (d.status as TaskStatus) || 'New',
      notes: d.notes ? String(d.notes) : undefined,
      tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
      linkedConversationId: d.linkedConversationId ? String(d.linkedConversationId) : undefined,
      linkedMessageIds: Array.isArray(d.linkedMessageIds) ? d.linkedMessageIds.map(String) : [],
      reviewerComment: d.reviewerComment ? String(d.reviewerComment) : undefined,
      reviewedBy: d.reviewedBy ? String(d.reviewedBy) : undefined,
      reviewedAt: d.reviewedAt ? String(d.reviewedAt) : undefined,
      completedAt: d.completedAt ? String(d.completedAt) : undefined,
      reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : undefined,
      createdBy: String(d.createdBy || ''),
      createdAt: tsToIso(d.createdAt),
      updatedAt: tsToIso(d.updatedAt),
    }));

    listen<TaskStatusHistoryRecord>('task_status_history', scopedCol('task_status_history'), setStatusHistory, (id, d) => ({
      id,
      taskId: String(d.taskId || ''),
      fromStatus: String(d.fromStatus || ''),
      toStatus: String(d.toStatus || ''),
      changedBy: String(d.changedBy || ''),
      changedByEmail: String(d.changedByEmail || ''),
      note: d.note ? String(d.note) : undefined,
      createdAt: tsToIso(d.createdAt),
    }));

    listen<TaskCommentRecord>('comments', scopedCol('comments'), setComments, (id, d) => ({
      id,
      taskId: String(d.taskId || ''),
      authorUid: String(d.authorUid || ''),
      authorName: String(d.authorName || ''),
      authorRole: (d.authorRole as UserRole) || 'admin',
      body: String(d.body || ''),
      actionType: d.actionType ? String(d.actionType) : undefined,
      createdAt: tsToIso(d.createdAt),
    }));

    listen<TaskCategoryRecord>('task_categories', scopedCol('task_categories'), setCategories, (id, d) => ({
      id,
      name: String(d.name || ''),
      subcategories: Array.isArray(d.subcategories) ? d.subcategories.map(String) : [],
      sortOrder: Number(d.sortOrder || 0),
      isActive: Boolean(d.isActive),
      reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : undefined,
      createdBy: String(d.createdBy || ''),
      updatedAt: tsToIso(d.updatedAt),
    }));

    listen<TagRecord>('tags', scopedCol('tags'), setTags, (id, d) => ({
      id,
      name: String(d.name || ''),
      kind: (d.kind as TagRecord['kind']) || 'reference',
      reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : undefined,
      createdBy: String(d.createdBy || ''),
      createdAt: tsToIso(d.createdAt),
    }));

    listen<TrademarkCaseRecord>('trademark_cases', scopedCol('trademark_cases'), setTrademarkCases, (id, d) => ({
      id,
      caseNumber: String(d.caseNumber || ''),
      markName: String(d.markName || ''),
      classNumber: d.classNumber ? String(d.classNumber) : undefined,
      formCode: d.formCode ? String(d.formCode) : undefined,
      formPurpose: d.formPurpose ? String(d.formPurpose) : undefined,
      clientId: d.clientId ? String(d.clientId) : undefined,
      clientCode: d.clientCode ? String(d.clientCode) : undefined,
      taskId: d.taskId ? String(d.taskId) : undefined,
      currentStage: (Number(d.currentStage || 1) as 1 | 2 | 3 | 4),
      stage1: (d.stage1 as TrademarkCaseRecord['stage1']) || { instructionsReceived: '', documentsReceived: '', initialCaseInfo: '', dateReceived: '', notes: '' },
      stage2: (d.stage2 as TrademarkCaseRecord['stage2']) || { workAssigned: '', assignedPerson: '', assignmentDate: '', pendingActions: '', followUpDate: '' },
      stage3: (d.stage3 as TrademarkCaseRecord['stage3']) || { demandNoteStatus: '', teamWork: '', requiredAction: '', pendingInfo: '', dueDate: '', updates: '' },
      stage4: (d.stage4 as TrademarkCaseRecord['stage4']) || { ticketDispatchedDate: '', ticketReceivedDate: '', deliveryStatus: '', deliveryDate: '', proofOfDelivery: '', finalRemarks: '' },
      reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : undefined,
      createdBy: String(d.createdBy || ''),
      createdAt: tsToIso(d.createdAt),
      updatedAt: tsToIso(d.updatedAt),
    }));

    listen<TrademarkStageHistoryRecord>('trademark_stage_history', scopedCol('trademark_stage_history'), setTrademarkStageHistory, (id, d) => ({
      id,
      caseId: String(d.caseId || ''),
      stageNumber: Number(d.stageNumber || 1),
      stageName: String(d.stageName || ''),
      summary: String(d.summary || ''),
      updatedBy: String(d.updatedBy || ''),
      createdBy: String(d.createdBy || ''),
      createdAt: tsToIso(d.createdAt),
    }));

    listen<TrademarkFormRecord>('trademark_forms', scopedCol('trademark_forms'), setTrademarkForms, (id, d) => ({
      id,
      code: String(d.code || ''),
      purpose: String(d.purpose || ''),
      officialFee: d.officialFee ? String(d.officialFee) : undefined,
      verificationNote: d.verificationNote ? String(d.verificationNote) : undefined,
      isActive: Boolean(d.isActive),
      sortOrder: Number(d.sortOrder || 0),
      reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : undefined,
      createdBy: String(d.createdBy || ''),
      updatedAt: tsToIso(d.updatedAt),
    }));

    listen<LetterRecord>('letters', scopedCol('letters'), setLetters, (id, d) => ({
      id,
      recordType: (d.recordType as LetterRecord['recordType']) || 'letter',
      title: String(d.title || ''),
      referenceNo: d.referenceNo ? String(d.referenceNo) : undefined,
      body: String(d.body || ''),
      clientId: d.clientId ? String(d.clientId) : undefined,
      clientCode: d.clientCode ? String(d.clientCode) : undefined,
      taskId: d.taskId ? String(d.taskId) : undefined,
      caseId: d.caseId ? String(d.caseId) : undefined,
      issueDate: d.issueDate ? String(d.issueDate) : undefined,
      reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : undefined,
      createdBy: String(d.createdBy || ''),
      createdAt: tsToIso(d.createdAt),
      updatedAt: tsToIso(d.updatedAt),
    }));

    listen<ReminderRecord>('reminders', scopedCol('reminders'), setReminders, (id, d) => ({
      id,
      title: String(d.title || ''),
      dueAt: String(d.dueAt || ''),
      kind: (d.kind as ReminderRecord['kind']) || 'task',
      taskId: d.taskId ? String(d.taskId) : undefined,
      clientId: d.clientId ? String(d.clientId) : undefined,
      clientCode: d.clientCode ? String(d.clientCode) : undefined,
      isDone: Boolean(d.isDone),
      reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : undefined,
      createdBy: String(d.createdBy || ''),
      createdAt: tsToIso(d.createdAt),
    }));

    listen<AuditLogRecord>('audit_logs', scopedCol('audit_logs'), setAuditLogs, (id, d) => ({
      id,
      action: String(d.action || ''),
      entityType: String(d.entityType || ''),
      entityId: d.entityId ? String(d.entityId) : undefined,
      summary: String(d.summary || ''),
      actorUid: String(d.actorUid || ''),
      actorEmail: String(d.actorEmail || ''),
      createdAt: tsToIso(d.createdAt),
    }));

    const settingsUnsub = onSnapshot(
      doc(db, 'application_settings', 'workspace'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setSettings({
            id: snap.id,
            defaultRetentionDays: Number(d.defaultRetentionDays || 365),
            priorityLevels: Array.isArray(d.priorityLevels) ? d.priorityLevels.map(String) : [...DEFAULT_PRIORITIES],
            reviewerEmail: d.reviewerEmail ? String(d.reviewerEmail) : '',
            backupRecords: Array.isArray(d.backupRecords) ? d.backupRecords : [],
            updatedBy: String(d.updatedBy || ''),
            updatedAt: tsToIso(d.updatedAt),
          });
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'application_settings/workspace')
    );
    unsubs.push(settingsUnsub);

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authState, profile]);

  const writeAuditLog = useCallback(
    async (action: string, entityType: string, summary: string, entityId?: string) => {
      if (!profile) return;
      const logId = makeId('audit');
      const payload: Record<string, unknown> = {
        action,
        entityType,
        summary: summary.slice(0, 500),
        actorUid: profile.uid,
        actorEmail: profile.email,
        createdAt: serverTimestamp(),
      };
      if (entityId) payload.entityId = entityId;
      if (reviewerEmail) payload.reviewerEmail = reviewerEmail;
      await setDoc(doc(db, 'audit_logs', logId), payload);
    },
    [profile, reviewerEmail]
  );

  // Client CRUD
  const createClient = useCallback(
    async (input: { clientCode: string; name: string; phone?: string; email?: string; notes?: string }) => {
      if (!profile) throw new Error('Not signed in.');
      const id = makeId('cli');
      await setDoc(doc(db, 'clients', id), {
        clientCode: input.clientCode.trim(),
        name: input.name.trim(),
        phone: (input.phone || '').trim(),
        email: (input.email || '').trim(),
        notes: (input.notes || '').trim(),
        reviewerEmail,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('CLIENT_CREATED', 'client', `Created ${input.clientCode} (${input.name})`, id);
      return id;
    },
    [profile, reviewerEmail, writeAuditLog]
  );

  const updateClient = useCallback(
    async (clientId: string, input: { clientCode: string; name: string; phone?: string; email?: string; notes?: string }) => {
      await updateDoc(doc(db, 'clients', clientId), {
        clientCode: input.clientCode.trim(),
        name: input.name.trim(),
        phone: (input.phone || '').trim(),
        email: (input.email || '').trim(),
        notes: (input.notes || '').trim(),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('CLIENT_UPDATED', 'client', `Updated ${input.clientCode} (${input.name})`, clientId);
    },
    [writeAuditLog]
  );

  // Task CRUD + Status History
  const createTask = useCallback(
    async (input: {
      title: string;
      description?: string;
      clientId?: string;
      clientCode?: string;
      mainTaskType?: string;
      referenceTag?: string;
      categoryId?: string;
      categoryName: string;
      subcategoryName?: string;
      priority: TaskRecord['priority'];
      assignedTo?: string;
      dueDate?: string;
      reminderAt?: string;
      notes?: string;
      tags?: string[];
      linkedConversationId?: string;
      linkedMessageIds?: string[];
    }) => {
      if (!profile) throw new Error('Not signed in.');
      const taskId = makeId('tsk');
      const status: TaskStatus = input.assignedTo ? 'Assigned' : 'New';
      const payload: Record<string, unknown> = {
        title: input.title.trim(),
        description: (input.description || '').trim(),
        clientId: input.clientId || '',
        clientCode: input.clientCode || '',
        mainTaskType: (input.mainTaskType || input.categoryName).trim(),
        referenceTag: (input.referenceTag || input.clientCode || 'General').trim(),
        categoryId: input.categoryId || '',
        categoryName: input.categoryName,
        subcategoryName: input.subcategoryName || '',
        priority: input.priority,
        assignedTo: (input.assignedTo || '').trim(),
        dueDate: input.dueDate || '',
        reminderAt: input.reminderAt || '',
        status,
        notes: (input.notes || '').trim(),
        tags: (input.tags || []).slice(0, 15),
        linkedConversationId: input.linkedConversationId || '',
        linkedMessageIds: (input.linkedMessageIds || []).slice(0, 30),
        reviewerEmail,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'tasks', taskId), payload);
      await setDoc(doc(db, 'task_status_history', makeId('hist')), {
        taskId,
        fromStatus: '',
        toStatus: status,
        changedBy: profile.uid,
        changedByEmail: profile.email,
        note: 'Task created',
        reviewerEmail,
        createdAt: serverTimestamp(),
      });

      if (input.reminderAt) {
        await setDoc(doc(db, 'reminders', makeId('rem')), {
          title: `Reminder: ${input.title.trim()}`,
          dueAt: input.reminderAt,
          kind: 'task',
          taskId,
          clientId: input.clientId || '',
          clientCode: input.clientCode || '',
          isDone: false,
          reviewerEmail,
          createdBy: profile.uid,
          createdAt: serverTimestamp(),
        });
      }

      await writeAuditLog('TASK_CREATED', 'task', `Created task "${input.title.trim()}" (${input.clientCode || 'General'})`, taskId);
      return taskId;
    },
    [profile, reviewerEmail, writeAuditLog]
  );

  const updateTaskStatus = useCallback(
    async (task: TaskRecord, nextStatus: TaskStatus, note?: string) => {
      if (!profile) return;
      const updates: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'Completed' && profile.role === 'admin') {
        updates.completedAt = new Date().toISOString();
      }
      if (profile.role === 'reviewer' || ['Approved', 'Revision Required', 'Resolved'].includes(nextStatus)) {
        if (note) updates.reviewerComment = note.trim();
        updates.reviewedBy = profile.email;
        updates.reviewedAt = new Date().toISOString();
      }
      await updateDoc(doc(db, 'tasks', task.id), updates);
      await setDoc(doc(db, 'task_status_history', makeId('hist')), {
        taskId: task.id,
        fromStatus: task.status,
        toStatus: nextStatus,
        changedBy: profile.uid,
        changedByEmail: profile.email,
        note: (note || `Status changed to ${nextStatus}`).trim(),
        reviewerEmail: reviewerEmail || profile.email,
        createdAt: serverTimestamp(),
      });
      if (note && note.trim()) {
        await setDoc(doc(db, 'comments', makeId('cmt')), {
          taskId: task.id,
          authorUid: profile.uid,
          authorName: profile.displayName,
          authorRole: profile.role,
          body: note.trim(),
          actionType: nextStatus,
          reviewerEmail: reviewerEmail || profile.email,
          createdAt: serverTimestamp(),
        });
      }
      await writeAuditLog('TASK_STATUS_CHANGED', 'task', `Task "${task.title}" moved ${task.status} -> ${nextStatus}`, task.id);
    },
    [profile, reviewerEmail, writeAuditLog]
  );

  const updateTaskDetails = useCallback(
    async (taskId: string, patch: Partial<TaskRecord>) => {
      const cleanPatch: Record<string, unknown> = { ...patch, updatedAt: serverTimestamp() };
      delete cleanPatch.id;
      delete cleanPatch.createdBy;
      delete cleanPatch.createdAt;
      await updateDoc(doc(db, 'tasks', taskId), cleanPatch);
      await writeAuditLog('TASK_UPDATED', 'task', `Updated task ${taskId}`, taskId);
    },
    [writeAuditLog]
  );

  const addTaskComment = useCallback(
    async (taskId: string, body: string, actionType?: string) => {
      if (!profile || !body.trim()) return;
      await setDoc(doc(db, 'comments', makeId('cmt')), {
        taskId,
        authorUid: profile.uid,
        authorName: profile.displayName,
        authorRole: profile.role,
        body: body.trim(),
        actionType: actionType || 'comment',
        reviewerEmail: reviewerEmail || profile.email,
        createdAt: serverTimestamp(),
      });
    },
    [profile, reviewerEmail]
  );

  // Media Attachment Upload + Separated Blob Storage + Deletion with Audit
  const uploadAttachment = useCallback(
    async (params: {
      ownerType: MediaAttachmentRecord['ownerType'];
      ownerId: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      dataUrl: string;
      fileHash: string;
      conversationId?: string;
      messageId?: string;
      taskId?: string;
      clientId?: string;
      messageTimestampIso?: string;
    }) => {
      if (!profile) throw new Error('Not signed in.');
      const mediaId = makeId('med');
      const retentionDays = settings?.defaultRetentionDays || 365;

      await setDoc(doc(db, 'media_blobs', mediaId), {
        mediaId,
        dataUrl: params.dataUrl,
        sizeBytes: params.sizeBytes,
        reviewerEmail,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'media_attachments', mediaId), {
        ownerType: params.ownerType,
        ownerId: params.ownerId,
        conversationId: params.conversationId || '',
        messageId: params.messageId || '',
        taskId: params.taskId || '',
        clientId: params.clientId || '',
        fileName: params.fileName,
        mimeType: params.mimeType,
        sizeBytes: params.sizeBytes,
        fileHash: params.fileHash,
        messageTimestampIso: params.messageTimestampIso || '',
        isDeleted: false,
        retentionDays,
        reviewerEmail,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
      });

      await writeAuditLog('MEDIA_UPLOADED', 'media', `Uploaded ${params.fileName} (${params.ownerType})`, mediaId);
      return mediaId;
    },
    [profile, reviewerEmail, settings, writeAuditLog]
  );

  const getMediaBlobUrl = useCallback(async (mediaId: string): Promise<string | null> => {
    const snap = await getDoc(doc(db, 'media_blobs', mediaId));
    if (!snap.exists()) return null;
    const data = snap.data() as MediaBlobRecord;
    return data.dataUrl || null;
  }, []);

  const deleteMediaAttachment = useCallback(
    async (attachment: MediaAttachmentRecord, reason: string) => {
      if (!profile) return;
      try {
        await deleteDoc(doc(db, 'media_blobs', attachment.id));
      } catch {
        // Blob may already be purged
      }
      await updateDoc(doc(db, 'media_attachments', attachment.id), {
        isDeleted: true,
        deletedAt: new Date().toISOString(),
        deletedBy: profile.email,
        deletionReason: reason.trim() || 'Operator deletion',
      });
      await writeAuditLog(
        'MEDIA_DELETED',
        'media',
        `Deleted media "${attachment.fileName}" (${reason.trim() || 'Operator deletion'})`,
        attachment.id
      );
    },
    [profile, writeAuditLog]
  );

  // WhatsApp Incremental Import
  const importWhatsAppMessages = useCallback(
    async (params: {
      existingConversationId?: string;
      contactName: string;
      phoneNumber?: string;
      clientId?: string;
      clientCode?: string;
      parsedMessages: Array<{
        displayTimestamp: string;
        timestampIso: string;
        sender: string;
        body: string;
        hasMedia: boolean;
        mediaFileName?: string;
        messageHash: string;
      }>;
      mediaFilesMap: Map<string, { fileName: string; mimeType: string; sizeBytes: number; dataUrl: string; fileHash: string }>;
      includeImages: boolean;
    }) => {
      if (!profile) throw new Error('Not signed in.');

      let conversationId = params.existingConversationId;
      const existingHashes = new Set<string>();
      const existingFileHashes = new Set<string>();

      if (conversationId) {
        messages
          .filter((m) => m.conversationId === conversationId)
          .forEach((m) => existingHashes.add(m.messageHash));
        attachments
          .filter((a) => a.conversationId === conversationId && a.fileHash && !a.isDeleted)
          .forEach((a) => existingFileHashes.add(a.fileHash!));
      } else {
        conversationId = makeId('conv');
        await setDoc(doc(db, 'conversations', conversationId), {
          contactName: params.contactName.trim(),
          phoneNumber: (params.phoneNumber || '').trim(),
          clientId: params.clientId || '',
          clientCode: params.clientCode || '',
          messageCount: 0,
          lastMessageAt: '',
          reviewerEmail,
          createdBy: profile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      let addedCount = 0;
      let duplicateCount = 0;
      let imagesImported = 0;
      let duplicateImagesSkipped = 0;
      let lastTimestamp = '';

      for (const msg of params.parsedMessages) {
        if (existingHashes.has(msg.messageHash)) {
          duplicateCount++;
          continue;
        }
        existingHashes.add(msg.messageHash);

        const messageId = makeId('msg');
        let attachedMediaId = '';

        if (params.includeImages && msg.hasMedia && msg.mediaFileName) {
          const matchedFile = params.mediaFilesMap.get(msg.mediaFileName.toLowerCase());
          if (matchedFile) {
            if (existingFileHashes.has(matchedFile.fileHash)) {
              duplicateImagesSkipped++;
            } else {
              existingFileHashes.add(matchedFile.fileHash);
              attachedMediaId = await uploadAttachment({
                ownerType: 'whatsapp_message',
                ownerId: messageId,
                conversationId,
                messageId,
                clientId: params.clientId,
                fileName: matchedFile.fileName,
                mimeType: matchedFile.mimeType,
                sizeBytes: matchedFile.sizeBytes,
                dataUrl: matchedFile.dataUrl,
                fileHash: matchedFile.fileHash,
                messageTimestampIso: msg.timestampIso,
              });
              imagesImported++;
            }
          }
        }

        await setDoc(doc(db, 'messages', messageId), {
          conversationId,
          sender: msg.sender,
          body: msg.body.slice(0, 8000),
          timestampIso: msg.timestampIso,
          displayTimestamp: msg.displayTimestamp,
          messageHash: msg.messageHash,
          hasMedia: msg.hasMedia,
          mediaId: attachedMediaId,
          mediaFileName: msg.mediaFileName || '',
          reviewerEmail,
          createdBy: profile.uid,
          createdAt: serverTimestamp(),
        });
        addedCount++;
        lastTimestamp = msg.timestampIso;
      }

      const prevCount = messages.filter((m) => m.conversationId === conversationId).length;
      await updateDoc(doc(db, 'conversations', conversationId), {
        contactName: params.contactName.trim(),
        phoneNumber: (params.phoneNumber || '').trim(),
        clientId: params.clientId || '',
        clientCode: params.clientCode || '',
        messageCount: prevCount + addedCount,
        lastMessageAt: lastTimestamp || new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });

      await writeAuditLog(
        'WHATSAPP_IMPORTED',
        'conversation',
        `Imported ${addedCount} new messages (${duplicateCount} duplicates skipped, ${imagesImported} images) for ${params.contactName}`,
        conversationId
      );

      return { conversationId, addedCount, duplicateCount, imagesImported, duplicateImagesSkipped };
    },
    [attachments, messages, profile, reviewerEmail, uploadAttachment, writeAuditLog]
  );

  // Categories & Tags Management
  const saveCategory = useCallback(
    async (categoryId: string | null, name: string, subcategories: string[], isActive = true) => {
      if (!profile) return;
      const id = categoryId || makeId('cat');
      if (categoryId) {
        await updateDoc(doc(db, 'task_categories', id), {
          name: name.trim(),
          subcategories: subcategories.map((s) => s.trim()).filter(Boolean).slice(0, 30),
          isActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'task_categories', id), {
          name: name.trim(),
          subcategories: subcategories.map((s) => s.trim()).filter(Boolean).slice(0, 30),
          sortOrder: categories.length + 1,
          isActive,
          reviewerEmail,
          createdBy: profile.uid,
          updatedAt: serverTimestamp(),
        });
      }
      await writeAuditLog('CATEGORY_SAVED', 'category', `Saved category "${name.trim()}"`, id);
    },
    [categories.length, profile, reviewerEmail, writeAuditLog]
  );

  const createTag = useCallback(
    async (name: string, kind: TagRecord['kind']) => {
      if (!profile || !name.trim()) return;
      const id = makeId('tag');
      await setDoc(doc(db, 'tags', id), {
        name: name.trim(),
        kind,
        reviewerEmail,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
      });
    },
    [profile, reviewerEmail]
  );

  const renameTag = useCallback(async (tagId: string, newName: string) => {
    if (!newName.trim()) return;
    await updateDoc(doc(db, 'tags', tagId), { name: newName.trim() });
  }, []);

  const deleteTag = useCallback(async (tagId: string) => {
    await deleteDoc(doc(db, 'tags', tagId));
  }, []);

  // Trademark 4-Stage Workflow & Forms
  const createTrademarkCase = useCallback(
    async (input: {
      caseNumber: string;
      markName: string;
      classNumber?: string;
      formCode?: string;
      formPurpose?: string;
      clientId?: string;
      clientCode?: string;
      taskId?: string;
      stage1: TrademarkCaseRecord['stage1'];
    }) => {
      if (!profile) throw new Error('Not signed in.');
      const id = makeId('tm');
      const nowIso = new Date().toISOString();
      await setDoc(doc(db, 'trademark_cases', id), {
        caseNumber: input.caseNumber.trim(),
        markName: input.markName.trim(),
        classNumber: (input.classNumber || '').trim(),
        formCode: input.formCode || '',
        formPurpose: input.formPurpose || '',
        clientId: input.clientId || '',
        clientCode: input.clientCode || '',
        taskId: input.taskId || '',
        currentStage: 1,
        stage1: { ...input.stage1, updatedAt: nowIso },
        stage2: { workAssigned: '', assignedPerson: '', assignmentDate: '', pendingActions: '', followUpDate: '' },
        stage3: { demandNoteStatus: '', teamWork: '', requiredAction: '', pendingInfo: '', dueDate: '', updates: '' },
        stage4: { ticketDispatchedDate: '', ticketReceivedDate: '', deliveryStatus: '', deliveryDate: '', proofOfDelivery: '', finalRemarks: '' },
        reviewerEmail,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'trademark_stage_history', makeId('tmh')), {
        caseId: id,
        stageNumber: 1,
        stageName: 'Initial Receipt',
        summary: input.stage1.instructionsReceived || `Case ${input.caseNumber} opened at Stage 1`,
        updatedBy: profile.email,
        reviewerEmail,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
      });
      await writeAuditLog('TRADEMARK_CREATED', 'trademark', `Created TM case ${input.caseNumber} (${input.markName})`, id);
      return id;
    },
    [profile, reviewerEmail, writeAuditLog]
  );

  const updateTrademarkStage = useCallback(
    async (
      tmCase: TrademarkCaseRecord,
      stageNumber: 1 | 2 | 3 | 4,
      stageData: Record<string, string>,
      summary: string
    ) => {
      if (!profile) return;
      const stageNames: Record<number, string> = {
        1: 'Initial Receipt',
        2: 'Assignment',
        3: 'Demand Notes',
        4: 'Ticket Dispatch / Receipt / Delivery',
      };
      const fieldKey = `stage${stageNumber}`;
      const nextStage = Math.max(tmCase.currentStage, stageNumber) as 1 | 2 | 3 | 4;
      await updateDoc(doc(db, 'trademark_cases', tmCase.id), {
        currentStage: nextStage,
        [fieldKey]: { ...stageData, updatedAt: new Date().toISOString() },
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'trademark_stage_history', makeId('tmh')), {
        caseId: tmCase.id,
        stageNumber,
        stageName: stageNames[stageNumber],
        summary: summary.trim() || `Updated Stage ${stageNumber}: ${stageNames[stageNumber]}`,
        updatedBy: profile.email,
        reviewerEmail,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
      });
      await writeAuditLog('TRADEMARK_STAGE_UPDATED', 'trademark', `Case ${tmCase.caseNumber} updated Stage ${stageNumber}`, tmCase.id);
    },
    [profile, reviewerEmail, writeAuditLog]
  );

  const saveTrademarkForm = useCallback(
    async (formId: string | null, input: { code: string; purpose: string; officialFee?: string; verificationNote?: string; isActive: boolean }) => {
      if (!profile) return;
      const id = formId || makeId('tmf');
      if (formId) {
        await updateDoc(doc(db, 'trademark_forms', id), {
          code: input.code.trim(),
          purpose: input.purpose.trim(),
          officialFee: (input.officialFee || '').trim(),
          verificationNote: (input.verificationNote || '').trim(),
          isActive: input.isActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'trademark_forms', id), {
          code: input.code.trim(),
          purpose: input.purpose.trim(),
          officialFee: (input.officialFee || '').trim(),
          verificationNote: (input.verificationNote || '').trim(),
          isActive: input.isActive,
          sortOrder: trademarkForms.length + 1,
          reviewerEmail,
          createdBy: profile.uid,
          updatedAt: serverTimestamp(),
        });
      }
      await writeAuditLog('TRADEMARK_FORM_SAVED', 'trademark_form', `Saved IPO form ${input.code.trim()}`, id);
    },
    [profile, reviewerEmail, trademarkForms.length, writeAuditLog]
  );

  // Letters, Announcements & Database Records
  const createLetterRecord = useCallback(
    async (input: {
      recordType: LetterRecord['recordType'];
      title: string;
      referenceNo?: string;
      body: string;
      clientId?: string;
      clientCode?: string;
      taskId?: string;
      caseId?: string;
      issueDate?: string;
    }) => {
      if (!profile) return;
      const id = makeId('ltr');
      await setDoc(doc(db, 'letters', id), {
        recordType: input.recordType,
        title: input.title.trim(),
        referenceNo: (input.referenceNo || '').trim(),
        body: input.body.trim(),
        clientId: input.clientId || '',
        clientCode: input.clientCode || '',
        taskId: input.taskId || '',
        caseId: input.caseId || '',
        issueDate: input.issueDate || new Date().toISOString().slice(0, 10),
        reviewerEmail,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('LETTER_CREATED', 'letter', `Created ${input.recordType}: ${input.title.trim()}`, id);
      return id;
    },
    [profile, reviewerEmail, writeAuditLog]
  );

  // Reminders
  const createReminder = useCallback(
    async (input: { title: string; dueAt: string; kind: ReminderRecord['kind']; taskId?: string; clientId?: string; clientCode?: string }) => {
      if (!profile) return;
      const id = makeId('rem');
      await setDoc(doc(db, 'reminders', id), {
        title: input.title.trim(),
        dueAt: input.dueAt,
        kind: input.kind,
        taskId: input.taskId || '',
        clientId: input.clientId || '',
        clientCode: input.clientCode || '',
        isDone: false,
        reviewerEmail,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
      });
    },
    [profile, reviewerEmail]
  );

  const toggleReminder = useCallback(async (reminder: ReminderRecord) => {
    await updateDoc(doc(db, 'reminders', reminder.id), { isDone: !reminder.isDone });
  }, []);

  // Settings & Authorized Reviewer Management
  const saveReviewerAuthorization = useCallback(
    async (emailInput: string, label: string) => {
      if (!profile) return;
      const emailLower = emailInput.toLowerCase().trim();
      if (!emailLower) return;

      await setDoc(doc(db, 'authorized_emails', emailLower), {
        email: emailLower,
        role: 'reviewer',
        label: label.trim() || 'Supervisor / Reviewer',
        addedBy: profile.uid,
        createdAt: serverTimestamp(),
      });

      await setDoc(
        doc(db, 'application_settings', 'workspace'),
        {
          defaultRetentionDays: settings?.defaultRetentionDays || 365,
          priorityLevels: settings?.priorityLevels || [...DEFAULT_PRIORITIES],
          reviewerEmail: emailLower,
          backupRecords: settings?.backupRecords || [],
          updatedBy: profile.email,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      // Sync existing workspace documents so User B can query all workspace collections cleanly
      const collectionsToSync = [
        'clients',
        'conversations',
        'messages',
        'media_attachments',
        'media_blobs',
        'tasks',
        'task_status_history',
        'comments',
        'task_categories',
        'tags',
        'trademark_cases',
        'trademark_stage_history',
        'trademark_forms',
        'letters',
        'reminders',
        'audit_logs',
      ];
      for (const colName of collectionsToSync) {
        const snap = await getDocs(collection(db, colName));
        if (!snap.empty) {
          const batch = writeBatch(db);
          snap.docs.forEach((d) => {
            batch.update(d.ref, { reviewerEmail: emailLower });
          });
          await batch.commit();
        }
      }

      await writeAuditLog('REVIEWER_AUTHORIZED', 'security', `Authorized reviewer account ${emailLower}`);
    },
    [profile, settings, writeAuditLog]
  );

  const updateWorkspaceSettings = useCallback(
    async (patch: Partial<ApplicationSettingsRecord>) => {
      if (!profile) return;
      await setDoc(
        doc(db, 'application_settings', 'workspace'),
        {
          defaultRetentionDays: patch.defaultRetentionDays ?? settings?.defaultRetentionDays ?? 365,
          priorityLevels: patch.priorityLevels ?? settings?.priorityLevels ?? [...DEFAULT_PRIORITIES],
          reviewerEmail: patch.reviewerEmail ?? reviewerEmail,
          backupRecords: patch.backupRecords ?? settings?.backupRecords ?? [],
          updatedBy: profile.email,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await writeAuditLog('SETTINGS_UPDATED', 'settings', 'Updated workspace settings');
    },
    [profile, reviewerEmail, settings, writeAuditLog]
  );

  return {
    firebaseUser,
    authState,
    profile,
    errorBanner,
    setErrorBanner,
    dataLoading,
    signInWithGoogle,
    logout,
    authorizedEmails,
    clients,
    conversations,
    messages,
    attachments,
    tasks,
    statusHistory,
    comments,
    categories,
    tags,
    trademarkCases,
    trademarkStageHistory,
    trademarkForms,
    letters,
    reminders,
    auditLogs,
    settings,
    reviewerEmail,
    createClient,
    updateClient,
    createTask,
    updateTaskStatus,
    updateTaskDetails,
    addTaskComment,
    uploadAttachment,
    getMediaBlobUrl,
    deleteMediaAttachment,
    importWhatsAppMessages,
    saveCategory,
    createTag,
    renameTag,
    deleteTag,
    createTrademarkCase,
    updateTrademarkStage,
    saveTrademarkForm,
    createLetterRecord,
    createReminder,
    toggleReminder,
    saveReviewerAuthorization,
    updateWorkspaceSettings,
    writeAuditLog,
  };
}
