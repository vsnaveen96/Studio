
import type { User, Group, Project, Task, TaskStatus } from '@/types';
import { db } from '@/lib/firebase'; 
import { ref as dbRef, get, set, update, remove, child, push } from 'firebase/database';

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


// Still used for project/task member assignment dialogs & initial CEO/fallback user data if RTDB is empty
export let mockUsers: User[] = [ 
  { id: 'user-ceo', name: 'Alice Wonderland', email: 'ceo@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=AW', role: 'CEO', dataAiHint: 'woman portrait' },
  { id: 'user-cgo', name: 'Bob The Builder', email: 'cgo@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=BB', role: 'CGO', dataAiHint: 'man portrait' },
  { id: 'user-cto', name: 'Charlie Brown', email: 'cto@saraswate.com', avatarUrl: 'https://placehold.co/100x100.png?text=CB', role: 'CTO', dataAiHint: 'man glasses' },
];

// --- Group Management Functions (RTDB Integrated) ---
export const getGroups = async (): Promise<Group[]> => {
  const groupsSnapshot = await get(dbRef(db, 'groups'));
  if (groupsSnapshot.exists()) {
    const groupsData = groupsSnapshot.val();
    return Object.keys(groupsData).map(key => ({
      id: key,
      ...groupsData[key]
    } as Group));
  }
  return [];
};

export const addGroup = async (groupName: string, description?: string): Promise<Group> => {
  const newGroupRef = push(dbRef(db, 'groups'));
  const newGroupId = newGroupRef.key;
  if (!newGroupId) throw new Error("Failed to generate group ID");

  const newGroup: Group = {
    id: newGroupId,
    name: groupName,
    description: description || "",
  };
  await set(newGroupRef, newGroup);
  return newGroup;
};

export const editGroup = async (adminUser: User, groupId: string, newName: string, newDescription?: string): Promise<Group | undefined> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  const groupRef = dbRef(db, `groups/${groupId}`);
  const updates: Partial<Group> = { name: newName, description: newDescription || "" };
  await update(groupRef, updates);
  
  const updatedSnapshot = await get(groupRef);
  if (updatedSnapshot.exists()) {
    return { id: groupId, ...updatedSnapshot.val() } as Group;
  }
  return undefined;
};

export const deleteGroup = async (adminUser: User, groupId: string): Promise<boolean> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  // 1. Delete associated projects and their tasks (tasks are still mock)
  const allProjects = await getAllProjects();
  const projectsInGroup = allProjects.filter(p => p.groupId === groupId);

  for (const project of projectsInGroup) {
    // Delete tasks associated with this project (from mockTasks)
    mockTasks = mockTasks.filter(task => task.projectId !== project.id);
    // Delete the project itself from RTDB
    await remove(dbRef(db, `projects/${project.id}`));
  }

  // 2. Delete the group
  await remove(dbRef(db, `groups/${groupId}`));
  return true;
};


// --- Project Management Functions (RTDB Integrated) ---
export const getAllProjects = async (): Promise<Project[]> => {
  const projectsSnapshot = await get(dbRef(db, 'projects'));
  if (projectsSnapshot.exists()) {
    const projectsData = projectsSnapshot.val();
    return Object.keys(projectsData).map(key => ({
      id: key,
      ...projectsData[key],
      members: projectsData[key].members || [] // Ensure members is an array
    } as Project));
  }
  return [];
};

export const getProjectById = async (projectId: string): Promise<Project | undefined> => {
  const projectSnapshot = await get(dbRef(db, `projects/${projectId}`));
  if (projectSnapshot.exists()) {
    const projectData = projectSnapshot.val();
    return { 
      id: projectId, 
      ...projectData,
      members: projectData.members || [] // Ensure members is an array
    } as Project;
  }
  return undefined;
};

export const addProject = async (projectName: string, groupId: string, description?: string, members: string[] = []): Promise<Project> => {
  const newProjectRef = push(dbRef(db, 'projects'));
  const newProjectId = newProjectRef.key;
  if (!newProjectId) throw new Error("Failed to generate project ID");

  const newProject: Project = {
    id: newProjectId,
    name: projectName,
    groupId,
    description: description || "",
    members: members || []
  };
  await set(newProjectRef, newProject);
  return newProject;
};

export const editProject = async (adminUser: User, projectId: string, newName: string, newDescription?: string, newMembers?: string[]): Promise<Project | undefined> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  const projectRef = dbRef(db, `projects/${projectId}`);
  const updates: Partial<Project> = { 
    name: newName, 
    description: newDescription || "",
    members: newMembers || []
  };
  await update(projectRef, updates);

  const updatedSnapshot = await get(projectRef);
  if (updatedSnapshot.exists()) {
    const projectData = updatedSnapshot.val();
    return { 
        id: projectId, 
        ...projectData,
        members: projectData.members || [] 
    } as Project;
  }
  return undefined;
};

export const deleteProject = async (adminUser: User, projectId: string): Promise<boolean> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  // Delete tasks associated with this project (from mockTasks)
  mockTasks = mockTasks.filter(task => task.projectId !== projectId);
  
  // Delete the project from RTDB
  await remove(dbRef(db, `projects/${projectId}`));
  return true;
};


// --- Task Management (Still Mock) ---
// Keep mockTasks array for now as tasks are not migrated to RTDB in this step.
export let mockTasks: Task[] = [ 
  { id: 'task-mvp', title: 'Define MVP Scope for Website', projectId: 'proj-website', assignedTo: 'user-ceo', status: 'To Do', dueDate: '2024-08-15' },
  { id: 'task-market', title: 'Market Research Analysis', projectId: 'proj-website', assignedTo: 'user-cgo', status: 'In Progress', dueDate: '2024-08-20' },
];
// export let mockGroups: Group[] = []; // No longer needed, fetched from RTDB
// export let mockProjects: Project[] = []; // No longer needed, fetched from RTDB

export const getProjectsByGroupId = async (groupId: string): Promise<Project[]> => {
  const allProjects = await getAllProjects();
  return allProjects.filter(p => p.groupId === groupId);
};


export const getTasksByProjectId = async (projectId: string): Promise<Task[]> => {
  await new Promise(resolve => setTimeout(resolve, 50)); // Simulate async
  return [...mockTasks.filter(t => t.projectId === projectId).map(task => ({...task}))];
};

export const getTasksByUserId = async (userId: string): Promise<Task[]> => {
  await new Promise(resolve => setTimeout(resolve, 50)); // Simulate async
  return [...mockTasks.filter(t => t.assignedTo === userId).map(task => ({...task}))];
};

// This is used by TaskCard and MyTasks to get user details. Should eventually use RTDB user data.
export const getUserById = (userId?: string): User | undefined => {
  if (!userId) return undefined;
  const userFromMock = mockUsers.find(u => u.id === userId);
  // In future, this should also check RTDB users if not found in mock, or mockUsers should be populated from RTDB
  return userFromMock ? {...userFromMock} : undefined; 
};

export const addTask = async (
  title: string,
  projectId: string,
  description?: string,
  assignedTo?: string, // User ID
  status: TaskStatus = 'To Do',
  dueDate?: string // ISO date string
): Promise<Task> => {
  await new Promise(resolve => setTimeout(resolve, 50)); // Simulate async
  const newTask: Task = {
    id: `task-${Date.now()}`, // Simple ID generation for mock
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
  await new Promise(resolve => setTimeout(resolve, 50)); // Simulate async
  const taskIndex = mockTasks.findIndex(t => t.id === taskId);
  if (taskIndex !== -1) {
    mockTasks[taskIndex].status = newStatus;
    return {...mockTasks[taskIndex]};
  }
  return undefined;
};

export const updateTaskAssignment = async (taskId: string, assignedTo?: string): Promise<Task | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 50)); // Simulate async
  const taskIndex = mockTasks.findIndex(t => t.id === taskId);
  if (taskIndex !== -1) {
    mockTasks[taskIndex].assignedTo = assignedTo;
    return {...mockTasks[taskIndex]};
  }
  return undefined;
}
