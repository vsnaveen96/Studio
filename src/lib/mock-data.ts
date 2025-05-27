
import type { User, Group, Project, Task, TaskStatus } from '@/types';
import { db } from '@/lib/firebase'; 
import { ref as dbRef, get, set, update, remove, child } from 'firebase/database';

const CEO_EMAIL = "ceo@saraswate.com";

// --- User Management Functions (RTDB Integrated) ---

export const getUsers = async (): Promise<User[]> => {
  const usersSnapshot = await get(dbRef(db, 'users'));
  if (usersSnapshot.exists()) {
    const usersData = usersSnapshot.val();
    return Object.keys(usersData).map(key => ({
      id: key,
      ...usersData[key]
    } as User));
  }
  return [];
};

export const getUserByIdFromDB = async (userId?: string): Promise<User | undefined> => {
  if (!userId) return undefined;
  const userSnapshot = await get(dbRef(db, `users/${userId}`));
  if (userSnapshot.exists()) {
    return { id: userId, ...userSnapshot.val() } as User;
  }
  return undefined;
}


export const updateUserRole = async (userId: string, role: User['role'] | undefined): Promise<User | undefined> => {
  const userToUpdateRef = dbRef(db, `users/${userId}`);
  const snapshot = await get(userToUpdateRef);

  if (!snapshot.exists()) {
    throw new Error("User not found.");
  }
  const user = { id: userId, ...snapshot.val()} as User;

  if (user.email === CEO_EMAIL) {
    throw new Error("CEO role cannot be changed.");
  }

  const roleToStore = role === undefined ? null : role;
  await update(userToUpdateRef, { role: roleToStore });
  
  const updatedUserSnapshot = await get(userToUpdateRef);
  if (updatedUserSnapshot.exists()) {
      return { id: userId, ...updatedUserSnapshot.val() } as User;
  }
  return undefined; 
};

export const adminUpdateUser = async (adminUser: User, targetUserId: string, newName: string): Promise<User | undefined> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  if (targetUserId === adminUser.id && adminUser.email === CEO_EMAIL) {
     throw new Error("CEO cannot edit their own name using this function. Please use the profile page.");
  }

  const targetUserRef = dbRef(db, `users/${targetUserId}`);
  const snapshot = await get(targetUserRef);
  if (!snapshot.exists()) {
    throw new Error("Target user not found.");
  }
  
  await update(targetUserRef, { name: newName });

  const updatedSnapshot = await get(targetUserRef);
  if (updatedSnapshot.exists()) {
    return { id: targetUserId, ...updatedSnapshot.val() } as User;
  }
  return undefined; 
};

export const deleteUser = async (adminUser: User, targetUserId: string): Promise<boolean> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }

  const targetUserRef = dbRef(db, `users/${targetUserId}`);
  const snapshot = await get(targetUserRef);
  if (!snapshot.exists()) {
    throw new Error("User not found.");
  }
  const targetUser = { id: targetUserId, ...snapshot.val() } as User;

  if (targetUser.email === CEO_EMAIL) {
    throw new Error("CEO account cannot be deleted from here.");
  }

  await remove(targetUserRef);
  
  // Clean up from mock data if projects/tasks are still mock-based
  mockProjects = mockProjects.map(p => ({
    ...p,
    members: p.members.filter(memberId => memberId !== targetUserId)
  }));
  mockTasks = mockTasks.map(t => {
    if (t.assignedTo === targetUserId) {
      return { ...t, assignedTo: undefined };
    }
    return t;
  });

  return true;
};


export let mockUsers: User[] = [ 
  { id: 'user-ceo', name: 'Alice Wonderland', email: 'ceo@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=AW', role: 'CEO', dataAiHint: 'woman portrait' },
  { id: 'user-cgo', name: 'Bob The Builder', email: 'cgo@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=BB', role: 'CGO', dataAiHint: 'man portrait' },
  { id: 'user-cto', name: 'Charlie Brown', email: 'cto@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=CB', role: 'CTO', dataAiHint: 'man glasses' },
];


export let mockGroups: Group[] = [
  { id: 'group-leadership', name: 'Leadership Team', description: 'CXOs and strategic decision makers.' },
  { id: 'group-developers', name: 'Development Crew', description: 'Software engineers and technical staff.' },
  { id: 'group-design', name: 'Design Studio', description: 'UI/UX designers and creative minds.' },
];

export let mockProjects: Project[] = [ 
  { id: 'proj-website', name: 'Company Website Relaunch', groupId: 'group-leadership', description: 'Revamp the main company website.', members: ['user-ceo', 'user-cgo', 'user-cto'] },
  { id: 'proj-mobileq1', name: 'TaskFlow Mobile App Q1', groupId: 'group-developers', description: 'Develop core features for the new mobile app.', members: ['user-cto'] },
  { id: 'proj-apirefactor', name: 'Internal API Refactor', groupId: 'group-developers', description: 'Modernize and optimize internal APIs.', members: ['user-cto'] },
  { id: 'proj-branding', name: 'New Brand Guidelines', groupId: 'group-design', description: 'Establish new branding identity.', members: ['user-cgo', 'user-ceo'] },
];

export let mockTasks: Task[] = [ 
  { id: 'task-mvp', title: 'Define MVP Scope for Website', projectId: 'proj-website', assignedTo: 'user-ceo', status: 'To Do', dueDate: '2024-08-15' },
  { id: 'task-market', title: 'Market Research Analysis', projectId: 'proj-website', assignedTo: 'user-cgo', status: 'In Progress', dueDate: '2024-08-20' },
];

export const getGroups = async (): Promise<Group[]> => {
  await new Promise(resolve => setTimeout(resolve, 50)); 
  return [...mockGroups.map(g => ({...g}))];
};

export const getProjectsByGroupId = async (groupId: string): Promise<Project[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return [...mockProjects.filter(p => p.groupId === groupId).map(p => ({...p}))];
};

export const getAllProjects = async (): Promise<Project[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return [...mockProjects.map(p => ({...p}))];
};

export const getProjectById = async (projectId: string): Promise<Project | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  const project = mockProjects.find(p => p.id === projectId);
  return project ? {...project, members: [...project.members]} : undefined;
};

export const getTasksByProjectId = async (projectId: string): Promise<Task[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return [...mockTasks.filter(t => t.projectId === projectId).map(task => ({...task}))];
};

export const getTasksByUserId = async (userId: string): Promise<Task[]> => {
  await new Promise(resolve => setTimeout(resolve, 50));
  return [...mockTasks.filter(t => t.assignedTo === userId).map(task => ({...task}))];
};

export const getUserById = (userId?: string): User | undefined => {
  if (!userId) return undefined;
  // This should ideally be merged with getUserByIdFromDB or RTDB users should be primary source for mockUsers too
  const userFromMock = mockUsers.find(u => u.id === userId);
  return userFromMock ? {...userFromMock} : undefined;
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

export const editGroup = async (adminUser: User, groupId: string, newName: string, newDescription?: string): Promise<Group | undefined> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  await new Promise(resolve => setTimeout(resolve, 50));
  const groupIndex = mockGroups.findIndex(g => g.id === groupId);
  if (groupIndex !== -1) {
    mockGroups[groupIndex].name = newName;
    mockGroups[groupIndex].description = newDescription;
    return {...mockGroups[groupIndex]};
  }
  return undefined;
};

export const deleteGroup = async (adminUser: User, groupId: string): Promise<boolean> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  await new Promise(resolve => setTimeout(resolve, 50));
  const groupIndex = mockGroups.findIndex(g => g.id === groupId);
  if (groupIndex !== -1) {
    mockGroups.splice(groupIndex, 1);
    // Delete associated projects and their tasks
    const projectsToDelete = mockProjects.filter(p => p.groupId === groupId);
    projectsToDelete.forEach(proj => {
      mockTasks = mockTasks.filter(task => task.projectId !== proj.id);
    });
    mockProjects = mockProjects.filter(p => p.groupId !== groupId);
    return true;
  }
  return false;
};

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

export const editProject = async (adminUser: User, projectId: string, newName: string, newDescription?: string, newMembers?: string[]): Promise<Project | undefined> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  await new Promise(resolve => setTimeout(resolve, 50));
  const projectIndex = mockProjects.findIndex(p => p.id === projectId);
  if (projectIndex !== -1) {
    mockProjects[projectIndex].name = newName;
    mockProjects[projectIndex].description = newDescription;
    if (newMembers) {
      mockProjects[projectIndex].members = newMembers;
    }
    return {...mockProjects[projectIndex]};
  }
  return undefined;
};

export const deleteProject = async (adminUser: User, projectId: string): Promise<boolean> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  await new Promise(resolve => setTimeout(resolve, 50));
  const projectIndex = mockProjects.findIndex(p => p.id === projectId);
  if (projectIndex !== -1) {
    mockProjects.splice(projectIndex, 1);
    // Delete associated tasks
    mockTasks = mockTasks.filter(task => task.projectId !== projectId);
    return true;
  }
  return false;
};


export const addTask = async (
  title: string,
  projectId: string,
  description?: string,
  assignedTo?: string, // User ID
  status: TaskStatus = 'To Do',
  dueDate?: string // ISO date string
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
