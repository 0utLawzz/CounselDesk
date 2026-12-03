export type UserRole = 'admin' | 'reviewer';

export const TASK_STATUSES = [
  'New',
  'Assigned',
  'In Progress',
  'Waiting for Client',
  'Pending',
  'Completed',
  'Submitted for Review',
  'Revision Required',
  'Approved',
  'Resolved',
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const DEFAULT_PRIORITIES = ['Urgent', 'High', 'Normal', 'Low'] as const;
export type TaskPriority = (typeof DEFAULT_PRIORITIES)[number];

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface AuthorizedEmail {
  id: string;
  email: string;
  role: UserRole;
  label?: string;
  addedBy: string;
  createdAt: string;
}

export interface ClientRecord {
  id: string;
  clientCode: string;
  name: string;
  phone?: string;
  email?: string;
  notes?: string;
  reviewerEmail?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationRecord {
  id: string;
  contactName: string;
  phoneNumber?: string;
  clientId?: string;
  clientCode?: string;
  messageCount: number;
  lastMessageAt?: string;
  reviewerEmail?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppMessageRecord {
  id: string;
  conversationId: string;
  sender: string;
  body: string;
  timestampIso: string;
  displayTimestamp?: string;
  messageHash: string;
  hasMedia: boolean;
  mediaId?: string;
  mediaFileName?: string;
  reviewerEmail?: string;
  createdBy: string;
  createdAt: string;
}

export interface MediaAttachmentRecord {
  id: string;
  ownerType: 'whatsapp_message' | 'task' | 'client' | 'trademark' | 'letter';
  ownerId: string;
  conversationId?: string;
  messageId?: string;
  taskId?: string;
  clientId?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  fileHash?: string;
  messageTimestampIso?: string;
  isDeleted: boolean;
  deletedAt?: string;
  deletedBy?: string;
  deletionReason?: string;
  retentionDays?: number;
  reviewerEmail?: string;
  createdBy: string;
  createdAt: string;
}

export interface MediaBlobRecord {
  id: string;
  mediaId: string;
  dataUrl: string;
  sizeBytes: number;
  reviewerEmail?: string;
  createdBy: string;
  createdAt: string;
}

export interface TaskRecord {
  id: string;
  title: string;
  description?: string;
  clientId?: string;
  clientCode?: string;
  mainTaskType?: string;
  referenceTag?: string;
  categoryId?: string;
  categoryName: string;
  subcategoryName?: string;
  priority: TaskPriority;
  assignedTo?: string;
  dueDate?: string;
  reminderAt?: string;
  status: TaskStatus;
  notes?: string;
  tags?: string[];
  linkedConversationId?: string;
  linkedMessageIds?: string[];
  reviewerComment?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  completedAt?: string;
  reviewerEmail?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskStatusHistoryRecord {
  id: string;
  taskId: string;
  fromStatus: string;
  toStatus: string;
  changedBy: string;
  changedByEmail: string;
  note?: string;
  createdAt: string;
}

export interface TaskCommentRecord {
  id: string;
  taskId: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
  actionType?: string;
  createdAt: string;
}

export interface TaskCategoryRecord {
  id: string;
  name: string;
  subcategories: string[];
  sortOrder: number;
  isActive: boolean;
  reviewerEmail?: string;
  createdBy: string;
  updatedAt: string;
}

export interface TagRecord {
  id: string;
  name: string;
  kind: 'task_type' | 'reference';
  reviewerEmail?: string;
  createdBy: string;
  createdAt: string;
}

export interface TrademarkStage1Data {
  instructionsReceived: string;
  documentsReceived: string;
  initialCaseInfo: string;
  dateReceived: string;
  notes: string;
  updatedAt?: string;
}

export interface TrademarkStage2Data {
  workAssigned: string;
  assignedPerson: string;
  assignmentDate: string;
  pendingActions: string;
  followUpDate: string;
  updatedAt?: string;
}

export interface TrademarkStage3Data {
  demandNoteStatus: string;
  teamWork: string;
  requiredAction: string;
  pendingInfo: string;
  dueDate: string;
  updates: string;
  updatedAt?: string;
}

export interface TrademarkStage4Data {
  ticketDispatchedDate: string;
  ticketReceivedDate: string;
  deliveryStatus: string;
  deliveryDate: string;
  proofOfDelivery: string;
  finalRemarks: string;
  updatedAt?: string;
}

export interface TrademarkCaseRecord {
  id: string;
  caseNumber: string;
  markName: string;
  classNumber?: string;
  formCode?: string;
  formPurpose?: string;
  clientId?: string;
  clientCode?: string;
  taskId?: string;
  currentStage: 1 | 2 | 3 | 4;
  stage1: TrademarkStage1Data;
  stage2: TrademarkStage2Data;
  stage3: TrademarkStage3Data;
  stage4: TrademarkStage4Data;
  reviewerEmail?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrademarkStageHistoryRecord {
  id: string;
  caseId: string;
  stageNumber: number;
  stageName: string;
  summary: string;
  updatedBy: string;
  createdBy: string;
  createdAt: string;
}

export interface TrademarkFormRecord {
  id: string;
  code: string;
  purpose: string;
  officialFee?: string;
  verificationNote?: string;
  isActive: boolean;
  sortOrder: number;
  reviewerEmail?: string;
  createdBy: string;
  updatedAt: string;
}

export type LetterRecordType = 'letter' | 'communication' | 'announcement' | 'notice' | 'internal_note';

export interface LetterRecord {
  id: string;
  recordType: LetterRecordType;
  title: string;
  referenceNo?: string;
  body: string;
  clientId?: string;
  clientCode?: string;
  taskId?: string;
  caseId?: string;
  issueDate?: string;
  reviewerEmail?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ReminderKind = 'task' | 'due_date' | 'follow_up' | 'review';

export interface ReminderRecord {
  id: string;
  title: string;
  dueAt: string;
  kind: ReminderKind;
  taskId?: string;
  clientId?: string;
  clientCode?: string;
  isDone: boolean;
  reviewerEmail?: string;
  createdBy: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  actorUid: string;
  actorEmail: string;
  createdAt: string;
}

export interface BackupVerificationRecord {
  id: string;
  date: string;
  backupType: string;
  source: string;
  status: 'Verified' | 'Warning' | 'Failed';
  restorationResult: string;
}

export interface ApplicationSettingsRecord {
  id: string;
  defaultRetentionDays: number;
  priorityLevels: string[];
  reviewerEmail?: string;
  backupRecords?: BackupVerificationRecord[];
  updatedBy: string;
  updatedAt: string;
}

export const DEFAULT_CATEGORIES_SEED: Array<{ name: string; subcategories: string[]; sortOrder: number }> = [
  {
    name: 'Filing',
    subcategories: [
      'Application preparation',
      'Case creation',
      'Document preparation',
      'Submission-related work',
      'Other filing tasks',
    ],
    sortOrder: 1,
  },
  {
    name: 'NTN',
    subcategories: [
      'Create NTN',
      'Update profile',
      'Update submitted application',
      'Account recovery',
      'Contact client',
      'Profile verification',
      'Other NTN-related work',
    ],
    sortOrder: 2,
  },
  {
    name: 'SECP',
    subcategories: [
      'Company-related work',
      'Company profile updates',
      'Company creation',
      'Name availability / name checking',
      'Company name reservation / booking',
      'Other SECP services',
    ],
    sortOrder: 3,
  },
  {
    name: 'Trademark / IPO Pakistan',
    subcategories: [
      'Trademark application',
      'Registration-related work',
      'Opposition',
      'Counter-statement',
      'Correction',
      'Extension',
      'Restoration',
      'Hearing',
      'Renewal',
      'Other trademark-related work',
    ],
    sortOrder: 4,
  },
  {
    name: 'Other',
    subcategories: ['Letters', 'Announcements', 'General assignments', 'Miscellaneous tasks'],
    sortOrder: 5,
  },
];

export const DEFAULT_TRADEMARK_FORMS_SEED: Array<{
  code: string;
  purpose: string;
  officialFee: string;
  verificationNote: string;
  sortOrder: number;
}> = [
  {
    code: 'TM 01',
    purpose: 'Application for registration',
    officialFee: 'Unverified (2019 schedule)',
    verificationNote: 'Described as application for registration; TM 11 has a separate registration-related description.',
    sortOrder: 1,
  },
  {
    code: 'TM 02',
    purpose: 'Convention country / temporary exhibition',
    officialFee: 'Unverified (2019 schedule)',
    verificationNote: 'Described as convention country / temporary exhibition application for registration.',
    sortOrder: 2,
  },
  { code: 'TM 05', purpose: 'Notice of opposition', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 3 },
  { code: 'TM 06', purpose: 'Counter-statement', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 4 },
  { code: 'TM 07', purpose: 'Notice of intention to attend hearing', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 5 },
  {
    code: 'TM 11',
    purpose: 'Registration-related form',
    officialFee: 'Unverified (2019 schedule)',
    verificationNote: 'Separate registration-related form from TM 01 and TM 02.',
    sortOrder: 6,
  },
  { code: 'TM 12', purpose: 'Renewal', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 7 },
  { code: 'TM 13', purpose: 'Restoration', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 8 },
  { code: 'TM 15', purpose: 'Grounds of decision', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 9 },
  { code: 'TM 16', purpose: 'Clerical correction / amendment', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 10 },
  { code: 'TM 24', purpose: 'Subsequent proprietor registration', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 11 },
  { code: 'TM 33', purpose: 'Change of proprietor name / description', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 12 },
  { code: 'TM 34', purpose: 'Change of business address', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 13 },
  { code: 'TM 46', purpose: 'Registrar certificate', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 14 },
  { code: 'TM 55', purpose: 'Search request', officialFee: 'Unverified (2019 schedule)', verificationNote: '', sortOrder: 15 },
  {
    code: 'TM 56',
    purpose: 'Extension of time',
    officialFee: 'Unverified (2019 schedule)',
    verificationNote: 'Supplied schedule describes TM 56 as extension of time (verify against latest IPO schedule).',
    sortOrder: 16,
  },
  {
    code: 'TM 57',
    purpose: 'Restoration of abandoned trademark',
    officialFee: 'Unverified (2019 schedule)',
    verificationNote: 'Supplied schedule describes TM 57 as restoration of abandoned trademark. Note: TM 36 was not present in supplied schedule.',
    sortOrder: 17,
  },
];

export const BOOTSTRAPPED_ADMIN_EMAIL = 'itx.rubail24@gmail.com';
