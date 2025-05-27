
import type { User, Group, Project, Task, TaskStatus } from '@/types';

export const mockUsers: User[] = [
  { id: 'user-ceo', name: 'Alice Wonderland', email: 'ceo@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png', role: 'CEO', dataAiHint: 'woman portrait' },
  { id: 'user-cgo', name: 'Bob The Builder', email: 'cgo@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png', role: 'CGO', dataAiHint: 'man portrait' },
  { id: 'user-cto', name: 'Charlie Brown', email: 'cto@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png', role: 'CTO', dataAiHint: 'man glasses' },
  { id: 'user-dev1', name: 'David Copperfield', email: 'dev1@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png', role: 'Developer', dataAiHint: 'developer code' },
  { id: 'user-dev2', name: 'Eve Polastri', email: 'dev2@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png', role: 'Developer', dataAiHint: 'woman tech' },
  { id: 'user-dev3', name: 'Frankenstein Monster', email: 'dev3@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png', role: 'Developer', dataAiHint: 'person thinking' },
];

export const mockGroups: Group[] = [
  { id: 'group-leadership', name: 'Leadership Team', description: 'CXOs and strategic decision makers.' },
  { id: 'group-developers', name: 'Development Crew', description: 'Software engineers and technical staff.' },
  { id: 'group-design', name: 'Design Studio', description: 'UI/UX designers and creative minds.' },
];

export const mockProjects: Project[] = [
  { id: 'proj-website', name: 'Company Website Relaunch', groupId: 'group-leadership', description: 'Revamp the main company website.', members: ['user-ceo', 'user-cgo', 'user-cto'] },
  { id: 'proj-mobileq1', name: 'TaskFlow Mobile App Q1', groupId: 'group-developers', description: 'Develop core features for the new mobile app.', members: ['user-cto', 'user-dev1', 'user-dev2'] },
  { id: 'proj-apirefactor', name: 'Internal API Refactor', groupId: 'group-developers', description: 'Modernize and optimize internal APIs.', members: ['user-cto', 'user-dev1', 'user-dev3'] },
  { id: 'proj-branding', name: 'New Brand Guidelines', groupId: 'group-design', description: 'Establish new branding identity.', members: ['user-cgo', 'user-ceo'] },
];

export const mockTasks: Task[] = [
  { id: 'task-mvp', title: 'Define MVP Scope for Website', projectId: 'proj-website', assignedTo: 'user-ceo', status: 'To Do', dueDate: '2024-08-15' },
  { id: 'task-market', title: 'Market Research Analysis', projectId: 'proj-website', assignedTo: 'user-cgo', status: 'In Progress', dueDate: '2024-08-20' },
  { id: 'task-staging', title: 'Setup Staging Environment', projectId: 'proj-mobileq1', assignedTo: 'user-cto', status: 'To Do', dueDate: '2024-08-10' },
  { id: 'task-loginui', title: 'Design Login Screen UI/UX', projectId: 'proj-mobileq1', assignedTo: 'user-dev2', status: 'In Progress', description: 'Ensure responsive design and accessibility.', dueDate: '2024-08-25' },
  { id: 'task-authlogic', title: 'Implement User Authentication Logic', projectId: 'proj-mobileq1', assignedTo: 'user-dev1', status: 'To Do', dueDate: '2024-09-01' },
  { id: 'task-usersendpoint', title: 'Develop /users API Endpoint', projectId: 'proj-apirefactor', assignedTo: 'user-dev3', status: 'Completed', description: 'Includes GET, POST, PUT methods.', dueDate: '2024-07-30' },
  { id: 'task-dbdesign', title: 'Finalize Database Schema for API', projectId: 'proj-apirefactor', assignedTo: 'user-cto', status: 'Completed', dueDate: '2024-07-20' },
  { id: 'task-logoconcepts', title: 'Brainstorm Logo Concepts', projectId: 'proj-branding', assignedTo: 'user-cgo', status: 'In Progress', dueDate: '2024-09-05' },
  { id: 'task-styleguide', title: 'Create Initial Style Guide', projectId: 'proj-branding', status: 'To Do', dueDate: '2024-09-15' },
];

// Helper functions to get data (simulating API calls)
export const getGroups = async (): Promise<Group[]> => {
  await new Promise(resolve => setTimeout(resolve, 50)); // Simulate network delay
  return mockGroups;
};

export const getProjectsByGroupId = async (groupId: string): Promise<Project[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return mockProjects.filter(p => p.groupId === groupId);
};

export const getAllProjects = async (): Promise<Project[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return mockProjects;
};

export const getProjectById = async (projectId: string): Promise<Project | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return mockProjects.find(p => p.id === projectId);
};

export const getTasksByProjectId = async (projectId: string): Promise<Task[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return mockTasks.filter(t => t.projectId === projectId);
};

export const getTasksByUserId = async (userId: string): Promise<Task[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return mockTasks.filter(t => t.assignedTo === userId);
};

export const getUserById = (userId?: string): User | undefined => {
  if (!userId) return undefined;
  return mockUsers.find(u => u.id === userId);
};

export const getUsers = async (): Promise<User[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return mockUsers;
}

export const addGroup = async (groupName: string, description?: string): Promise<Group> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const newGroup: Group = {
    id: `group-${Date.now()}`,
    name: groupName,
    description,
  };
  mockGroups.push(newGroup);
  return newGroup;
}

export const addProject = async (projectName: string, groupId: string, description?: string, members: string[] = []): Promise<Project> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const newProject: Project = {
    id: `project-${Date.now()}`,
    name: projectName,
    groupId,
    description,
    members
  };
  mockProjects.push(newProject);
  return newProject;
}

export const addTask = async (
  title: string,
  projectId: string,
  description?: string,
  assignedTo?: string,
  status: TaskStatus = 'To Do',
  dueDate?: string
): Promise<Task> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const newTask: Task = {
    id: `task-${Date.now()}`,
    title,
    projectId,
    description,
    assignedTo,
    status,
    dueDate
  };
  mockTasks.push(newTask);
  return newTask;
};

export const updateTaskStatus = async (taskId: string, newStatus: TaskStatus): Promise<Task | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const taskIndex = mockTasks.findIndex(t => t.id === taskId);
  if (taskIndex !== -1) {
    mockTasks[taskIndex].status = newStatus;
    return mockTasks[taskIndex];
  }
  return undefined;
};

export const updateTaskAssignment = async (taskId: string, assignedTo?: string): Promise<Task | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const taskIndex = mockTasks.findIndex(t => t.id === taskId);
  if (taskIndex !== -1) {
    mockTasks[taskIndex].assignedTo = assignedTo;
    return mockTasks[taskIndex];
  }
  return undefined;
}
