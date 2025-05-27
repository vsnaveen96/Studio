
import type { User, Group, Project, Task, TaskStatus } from '@/types';

export let mockUsers: User[] = [ // Changed to let to allow adding new users
  { id: 'user-ceo', name: 'Alice Wonderland', email: 'ceo@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=AW', role: 'CEO', dataAiHint: 'woman portrait' },
  { id: 'user-cgo', name: 'Bob The Builder', email: 'cgo@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=BB', role: 'CGO', dataAiHint: 'man portrait' },
  { id: 'user-cto', name: 'Charlie Brown', email: 'cto@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=CB', role: 'CTO', dataAiHint: 'man glasses' },
  { id: 'user-dev1', name: 'David Copperfield', email: 'dev1@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=DC', role: 'Developer', dataAiHint: 'developer code' },
  { id: 'user-dev2', name: 'Eve Polastri', email: 'dev2@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=EP', role: 'Developer', dataAiHint: 'woman tech' },
  { id: 'user-dev3', name: 'Frankenstein Monster', email: 'dev3@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=FM', role: 'Developer', dataAiHint: 'person thinking' },
];

export const mockGroups: Group[] = [
  { id: 'group-leadership', name: 'Leadership Team', description: 'CXOs and strategic decision makers.' },
  { id: 'group-developers', name: 'Development Crew', description: 'Software engineers and technical staff.' },
  { id: 'group-design', name: 'Design Studio', description: 'UI/UX designers and creative minds.' },
];

export let mockProjects: Project[] = [ // Changed to let
  { id: 'proj-website', name: 'Company Website Relaunch', groupId: 'group-leadership', description: 'Revamp the main company website.', members: ['user-ceo', 'user-cgo', 'user-cto'] },
  { id: 'proj-mobileq1', name: 'TaskFlow Mobile App Q1', groupId: 'group-developers', description: 'Develop core features for the new mobile app.', members: ['user-cto', 'user-dev1', 'user-dev2'] },
  { id: 'proj-apirefactor', name: 'Internal API Refactor', groupId: 'group-developers', description: 'Modernize and optimize internal APIs.', members: ['user-cto', 'user-dev1', 'user-dev3'] },
  { id: 'proj-branding', name: 'New Brand Guidelines', groupId: 'group-design', description: 'Establish new branding identity.', members: ['user-cgo', 'user-ceo'] },
];

export let mockTasks: Task[] = [ // Changed to let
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
  await new Promise(resolve => setTimeout(resolve, 50)); 
  return [...mockGroups];
};

export const getProjectsByGroupId = async (groupId: string): Promise<Project[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return [...mockProjects.filter(p => p.groupId === groupId)];
};

export const getAllProjects = async (): Promise<Project[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return [...mockProjects];
};

export const getProjectById = async (projectId: string): Promise<Project | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const project = mockProjects.find(p => p.id === projectId);
  return project ? {...project} : undefined;
};

export const getTasksByProjectId = async (projectId: string): Promise<Task[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return [...mockTasks.filter(t => t.projectId === projectId)];
};

export const getTasksByUserId = async (userId: string): Promise<Task[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return [...mockTasks.filter(t => t.assignedTo === userId)];
};

export const getUserById = (userId?: string): User | undefined => {
  if (!userId) return undefined;
  const user = mockUsers.find(u => u.id === userId);
  return user ? {...user} : undefined;
};

export const getUsers = async (): Promise<User[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return [...mockUsers];
}

export const addUserToMock = async (newUser: User): Promise<User> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  if (!mockUsers.find(u => u.id === newUser.id || u.email === newUser.email)) {
    mockUsers.push(newUser);
  }
  return {...newUser};
};

export const updateUserProfile = async (userId: string, name: string, avatarUrl?: string): Promise<User | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const userIndex = mockUsers.findIndex(u => u.id === userId);
  if (userIndex !== -1) {
    mockUsers[userIndex].name = name;
    if (avatarUrl) {
      mockUsers[userIndex].avatarUrl = avatarUrl;
    }
    mockUsers[userIndex].dataAiHint = avatarUrl ? 'custom portrait' : mockUsers[userIndex].dataAiHint;
    return { ...mockUsers[userIndex] };
  }
  return undefined;
};

export const adminUpdateUser = async (adminUserId: string, targetUserId: string, newName: string): Promise<User | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const adminUser = mockUsers.find(u => u.id === adminUserId);
  if (!adminUser || adminUser.email !== 'ceo@saraswate.com') {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  if (targetUserId === adminUserId) {
    throw new Error("CEO cannot edit their own name through this function. Please use profile page.");
  }
  const targetUserIndex = mockUsers.findIndex(u => u.id === targetUserId);
  if (targetUserIndex !== -1) {
    mockUsers[targetUserIndex].name = newName;
    return { ...mockUsers[targetUserIndex] };
  }
  return undefined;
};

export const updateUserRole = async (userId: string, role: User['role']): Promise<User | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const userIndex = mockUsers.findIndex(u => u.id === userId);
  if (userIndex !== -1 && mockUsers[userIndex].email !== 'ceo@saraswate.com') { // CEO role cannot be changed
    mockUsers[userIndex].role = role;
    return { ...mockUsers[userIndex] };
  }
  if (mockUsers[userIndex]?.email === 'ceo@saraswate.com') {
    // This case is handled in the UI, but good to have a backend check
    throw new Error("CEO role cannot be changed.");
  }
  return undefined;
};

export const deleteUser = async (adminUserId: string, targetUserId: string): Promise<boolean> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const adminUser = mockUsers.find(u => u.id === adminUserId);
  if (!adminUser || adminUser.email !== 'ceo@saraswate.com') {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  const targetUser = mockUsers.find(u => u.id === targetUserId);
  if (!targetUser) {
    throw new Error("User not found.");
  }
  if (targetUser.email === 'ceo@saraswate.com') {
    throw new Error("CEO account cannot be deleted.");
  }
  
  mockUsers = mockUsers.filter(u => u.id !== targetUserId);
  // Consider also removing user from projects, tasks assignments
  mockProjects.forEach(p => {
    p.members = p.members.filter(memberId => memberId !== targetUserId);
  });
  mockTasks.forEach(t => {
    if (t.assignedTo === targetUserId) {
      t.assignedTo = undefined; // Or reassign, or delete task - for now, unassign
    }
  });
  return true;
};


export const addGroup = async (groupName: string, description?: string): Promise<Group> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const newGroup: Group = {
    id: `group-${Date.now()}`,
    name: groupName,
    description,
  };
  mockGroups.push(newGroup);
  return {...newGroup};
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
  return {...newProject};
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
  return {...newTask};
};

export const updateTaskStatus = async (taskId: string, newStatus: TaskStatus): Promise<Task | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const taskIndex = mockTasks.findIndex(t => t.id === taskId);
  if (taskIndex !== -1) {
    mockTasks[taskIndex].status = newStatus;
    return {...mockTasks[taskIndex]};
  }
  return undefined;
};

export const updateTaskAssignment = async (taskId: string, assignedTo?: string): Promise<Task | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const taskIndex = mockTasks.findIndex(t => t.id === taskId);
  if (taskIndex !== -1) {
    mockTasks[taskIndex].assignedTo = assignedTo;
    return {...mockTasks[taskIndex]};
  }
  return undefined;
}
