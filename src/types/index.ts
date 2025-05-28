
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
  commentCount?: number;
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
  fullMessage?: string;
  timestamp: number;
  isRead: boolean;
  announcementId?: string;
  newUserId?: string;
  newUserEmail?: string;
  newUserName?: string;
  entityId?: string;
  entityName?: string;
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
  projects?: string[];
  country?: string;
  notes?: string;
  status: LeadStatus;
  lastContactDate?: string | null;
  lastContactBy?: string | null;
  createdAt: number;
  commentCount?: number; // Added for lead comments
}

export interface LeadComment { // New interface for Lead Comments
  id: string;
  leadId: string;
  userId: string;
  userName: string;
  userAvatarUrl?: string | null;
  text: string;
  timestamp: number;
}
