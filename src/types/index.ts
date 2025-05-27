
export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role?: 'CEO' | 'CGO' | 'CTO' | 'Developer' | null;
  dataAiHint?: string; 
}

export interface Group {
  id: string;
  name: string;
  description?: string;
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
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  projectId: string;
  assignedTo?: string | null; // User ID, can be null
  columnId: string; // Changed from status: TaskStatus
  dueDate?: string | null; // ISO date string, can be null
  createdAt?: number; // Timestamp (e.g., Date.now() or Firebase server timestamp)
}

// EnrichedTask type for UI components that need populated user details
export interface EnrichedTask extends Task {
  projectName?: string;
  assignedUser?: User; // Full User object for assignee
}
