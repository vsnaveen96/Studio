
export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role?: 'CEO' | 'CGO' | 'CTO' | 'Developer' | null;
  dataAiHint?: string; 
  createdBy?: string; // For CTO created users, if applicable
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  createdBy?: string; // User ID of the creator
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
  members: string[]; // Array of user IDs
  columns?: ProjectColumn[];
  createdBy?: string; // User ID of the creator
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  projectId: string;
  assignedTo?: string | null; // User ID, can be null
  columnId: string; 
  dueDate?: string | null; // ISO date string, can be null
  createdAt?: number; // Timestamp (e.g., Date.now() or Firebase server timestamp)
}

// EnrichedTask type for UI components that need populated user details
export interface EnrichedTask extends Task {
  projectName?: string;
  assignedUser?: User; // Full User object for assignee
}

export interface Announcement {
  id: string;
  message: string;
  senderId: string; // CEO's ID
  timestamp: number;
  targetType: 'all' | 'selected';
  targetUserIds?: string[]; // if targetType is 'selected'
}

export interface UserNotification {
  id: string; // Unique ID for this user-specific notification
  type: 'announcement' | 'new_user_registration';
  title: string; // e.g., "New Announcement" or "New User Registered"
  messageSnippet: string; // For announcements, a snippet. For new users, could be "Name: John Doe"
  fullMessage?: string; // For announcements, the full message content
  timestamp: number;
  isRead: boolean;
  // For 'announcement' type
  announcementId?: string; // Links back to the full announcement in /announcements
  // For 'new_user_registration' type
  newUserId?: string; // The ID of the newly registered user
  newUserEmail?: string;
  newUserName?: string;
}
