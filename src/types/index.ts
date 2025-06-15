

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  roles?: UserRole[];
  dataAiHint?: string;
  createdBy?: string;
}

export type UserRole = (typeof ALL_AVAILABLE_ROLES)[number];
export const ALL_AVAILABLE_ROLES = ['CEO', 'CGO', 'CTO', 'Developer', 'CRM Manager'] as const;


export type GroupMemberAccess = 'all' | 'selected' | 'only_me';

export interface Group {
  id: string;
  name: string;
  description?: string;
  createdBy?: string;
  members?: string[];
  memberAccess?: GroupMemberAccess;
}

export interface ProjectColumn {
  id: string;
  name: string;
  order: number;
}

export const PROJECT_PHASE_STATUSES = ['Not Started', 'In Progress', 'Completed', 'On Hold', 'Delayed'] as const;
export type ProjectPhaseStatus = (typeof PROJECT_PHASE_STATUSES)[number];

export interface ProjectPhase {
  id: string;
  name: string;
  order: number;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  status: ProjectPhaseStatus;
}

export interface Project {
  id: string;
  name: string;
  groupId: string;
  description?: string;
  members: string[];
  columns?: ProjectColumn[];
  phases?: ProjectPhase[];
  createdBy?: string;
  docCategoryAccess?: Record<string, UserRole[]>;
  createdAt?: number;
  dueDate?: string | null;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  projectId: string;
  phaseId?: string; // Added for linking task to a specific phase
  assignedTo?: string | null;
  columnId: string;
  dueDate?: string | null;
  createdAt?: number;
  commentCount?: number;
}

export interface EnrichedTask extends Task {
  projectName?: string;
  projectColumns?: ProjectColumn[];
  assignedUser?: User;
  phaseName?: string;
}

export interface TaskComment {
  id: string;
  taskId: string;
  userId: string;
  userName: string;
  userAvatarUrl?: string | null;
  text: string;
  timestamp: number;
}

export interface Announcement {
  id: string;
  message: string;
  senderId: string;
  timestamp: number;
  targetType: 'all' | 'selected';
  targetUserIds?: string[];
}

export type UserNotificationType =
  | 'announcement'
  | 'new_user_registration'
  | 'project_assignment'
  | 'task_assignment'
  | 'task_update'
  | 'task_overdue'
  | 'task_due_soon'
  | 'task_comment_mention'
  | 'lead_comment_mention';

export interface UserNotification {
  id: string;
  type: UserNotificationType;
  title: string;
  messageSnippet: string;
  fullMessage?: string; // For announcements
  timestamp: number;
  isRead: boolean;
  announcementId?: string;
  newUserId?: string;
  newUserEmail?: string;
  newUserName?: string;
  entityId?: string; // projectId, taskId, leadId
  entityName?: string; // project name, task title, lead client name
  navigateTo?: string;
  mentionedBy?: string; // Name of the user who made the mention
  commentText?: string; // Full text of the comment where mention occurred
}

export const LEAD_STATUSES = [
  'Lead',
  'Contacted',
  'In Discussion',
  'Negotiation',
  'Deal Closed',
  'Customer',
  'Dropped',
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export interface Lead {
  id: string;
  clientName: string;
  companyName?: string;
  roleDesignation?: string;
  email?: string;
  phone?: string;
  address?: string;
  projectIds?: string[];
  country?: string;
  notes?: string;
  status: LeadStatus;
  lastContactDate?: string | null;
  lastContactBy?: string | null;
  createdAt: number;
  createdBy?: string;
  commentCount?: number;
}

export interface LeadComment {
  id: string;
  leadId: string;
  userId: string;
  userName: string;
  userAvatarUrl?: string | null;
  text: string;
  timestamp: number;
}

export interface ProjectDocument {
  id: string;
  projectId: string;
  phaseId?: string; 
  categoryId: string;
  fileName: string;
  downloadURL?: string | null; // Optional now, may not be a Drive link
  description?: string | null;
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: number;
  fileType?: string;
  fileSize?: number;
  // gDriveFileId?: string; // Removed as we are moving away from specific GDrive integration
  status?: 'available' | 'pending_url' | 'error_linking'; // Simplified status
  error?: string;
}

export interface NotificationSetting {
  type: UserNotificationType;
  label: string;
  allowedRoles: UserRole[];
}

export interface SiteSettings {
  logoUrl?: string | null;
  // googleDriveDocFolderUrl?: string | null; // Removed
  // appsScriptWebAppUrl?: string | null;    // Removed
  notificationSettings?: NotificationSetting[];
  globalNotificationToneDataUri?: string | null;
  globalNotificationToneFileName?: string | null;
}

export interface AttendanceLog {
  id: string; // Firebase push key
  timestamp: number; // serverTimestamp
  type: 'login' | 'logout';
}

// Represents a financial year target set by the CEO.
// The `id` will be a string like "YYYY-MM" (e.g., "2024-03" for FY starting April 2024).
export interface CgoYearlyTarget {
  id: string; // Key in Firebase, e.g., "2024-03" (YYYY-MM, month is 0-indexed)
  amount: number;
  updatedBy: string; // CEO's ID
  updatedAt: number; // Timestamp
}

// Represents a CGO's progress against a specific financial year target.
export interface CgoYearlyProgress {
  financialYearId: string; // Corresponds to CgoYearlyTarget.id
  cgoUserId: string;
  achievedAmount: number;
  updatedAt: number; // Timestamp
}

// Used for global search results
export interface SearchResultItem {
  id: string;
  type: 'user' | 'project' | 'task' | 'lead' | 'comment';
  title: string;
  description?: string;
  href: string;
  icon: React.ElementType;
  // Optional additional data for specific types
  project?: { name: string; id: string };
  phase?: { name: string; id: string };
  parentEntity?: {
    type: 'task' | 'lead';
    name: string;
    project?: string; 
    phase?: string;
  };
  commenterName?: string;
}
