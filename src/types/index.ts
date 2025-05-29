
export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  roles?: ('CEO' | 'CGO' | 'CTO' | 'Developer' | 'CRM Manager')[];
  dataAiHint?: string;
  createdBy?: string;
}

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

export interface Project {
  id: string;
  name: string;
  groupId: string;
  description?: string;
  members: string[];
  columns?: ProjectColumn[];
  createdBy?: string;
  docCategoryAccess?: Record<string, ('CGO' | 'CTO' | 'Developer' | 'CRM Manager')[]>;
  createdAt?: number;
  dueDate?: string | null;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  projectId: string;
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

export interface UserNotification {
  id: string;
  type: 'announcement' | 'new_user_registration' | 'project_assignment' | 'task_assignment' | 'task_update' | 'task_overdue' | 'task_due_soon';
  title: string;
  messageSnippet: string;
  fullMessage?: string; // For announcements
  timestamp: number;
  isRead: boolean;
  announcementId?: string; // For announcement type
  newUserId?: string; // For new_user_registration type
  newUserEmail?: string;
  newUserName?: string;
  entityId?: string; // projectId or taskId
  entityName?: string; // project name or task title
  navigateTo?: string;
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
  lastContactBy?: string | null; // User ID
  createdAt: number;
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
  id: string;         // Unique ID for the document metadata entry
  projectId: string;
  categoryId: string; // e.g., 'proposal', 'client_meetings'
  fileName: string;   // Original name of the uploaded file
  storagePath: string; // Full path in Firebase Storage
  downloadURL: string;  // Download URL from Firebase Storage
  description?: string;
  uploadedBy: string;   // User ID of the uploader
  uploadedByName: string; // Name of the uploader (for display)
  uploadedAt: number;   // Timestamp of upload
  fileType?: string;    // MIME type of the file
  fileSize?: number;    // Size of the file in bytes
}

export interface SiteSettings {
  logoUrl?: string | null;
  // Add other site-wide settings here in the future
}
