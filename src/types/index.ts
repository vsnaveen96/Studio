
export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role?: 'CEO' | 'CGO' | 'CTO' | 'Developer' | null;
  dataAiHint?: string;
  createdBy?: string;
}

export type GroupMemberAccess = 'all' | 'selected' | 'only_me';

export interface Group {
  id: string;
  name: string;
  description?: string;
  createdBy?: string;
  members?: string[]; // User IDs for 'selected' access
  memberAccess?: GroupMemberAccess; // 'all', 'selected', 'only_me'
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
  commentCount?: number; // Added for task comments
}

export interface EnrichedTask extends Task {
  projectName?: string;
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

  // For 'announcement' type
  announcementId?: string;

  // For 'new_user_registration' type
  newUserId?: string;
  newUserEmail?: string;
  newUserName?: string;

  // For project/task related notifications
  entityId?: string; // projectId or taskId
  entityName?: string; // project name or task title
  navigateTo?: string; // e.g., /projects/[id]
}


// CRM Types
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
  id: string; // Unique ID for the lead
  clientName: string;
  companyName?: string;
  roleDesignation?: string;
  email?: string;
  phone?: string;
  address?: string;
  projects?: string[]; // Could be project names or IDs (string for simplicity)
  country?: string;
  notes?: string;
  status: LeadStatus;
  lastContactDate?: string | null; // ISO string date, can be null
  lastContactBy?: string; // User ID of who last contacted
  createdAt: number; // Timestamp
  // UID is usually Firebase Auth User ID. If leads can be unauthenticated, a separate ID is needed.
  // Using 'id' as primary key for the lead itself.
}
