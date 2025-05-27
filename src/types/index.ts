
export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role?: 'CEO' | 'CGO' | 'CTO' | 'Developer' | null; // Added null
  dataAiHint?: string; 
}

export interface Group {
  id: string;
  name: string;
  description?: string;
}

export interface Project {
  id: string;
  name: string;
  groupId: string;
  description?: string;
  members: string[]; // Array of user IDs
}

export type TaskStatus = 'To Do' | 'In Progress' | 'Completed';

export interface Task {
  id: string;
  title: string;
  description?: string;
  projectId: string;
  assignedTo?: string; // User ID
  status: TaskStatus;
  dueDate?: string; // ISO date string
}

// EnrichedTask type for UI components that need populated user details
export interface EnrichedTask extends Task {
  projectName?: string;
  assignedUser?: User; // Full User object for assignee
}
