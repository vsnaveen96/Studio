
export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role?: 'CEO' | 'CGO' | 'CTO' | 'Developer'; // Optional: to map to specific roles
  dataAiHint?: string; // Added for consistency with mock data generation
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
