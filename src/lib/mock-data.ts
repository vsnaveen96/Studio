
import type { User, Group, Project, Task, TaskStatus } from '@/types';
import { db } from '@/lib/firebase'; 
import { ref as dbRef, get, set, update, remove, child, push, serverTimestamp } from 'firebase/database';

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

export const getUserById = async (userId?: string): Promise<User | undefined> => {
  if (!userId || userId === "unassigned") return undefined; 
  try {
    const userSnapshot = await get(dbRef(db, `users/${userId}`));
    if (userSnapshot.exists()) {
      return { id: userId, ...userSnapshot.val() } as User;
    }
  } catch (error) {
    console.error(`Error fetching user ${userId}:`, error);
  }
  return undefined;
};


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
  
  // Clean up tasks assigned to the deleted user from mockTasks
  mockTasks = mockTasks.map(t => {
    if (t.assignedTo === targetUserId) {
      return { ...t, assignedTo: undefined }; // Or remove the task, depending on desired behavior
    }
    return t;
  });

  return true;
};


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

  const newGroupData: Omit<Group, 'id'> = { // Store without ID initially
    name: groupName,
    description: description || "",
  };
  await set(newGroupRef, newGroupData);
  return { id: newGroupId, ...newGroupData }; // Return with ID
};

export const editGroup = async (adminUser: User, groupId: string, newName: string, newDescription?: string): Promise<Group | undefined> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  const groupRef = dbRef(db, `groups/${groupId}`);
  const updates: Partial<Omit<Group, 'id'>> = { name: newName, description: newDescription || "" };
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
  
  const allProjects = await getAllProjects();
  const projectsInGroup = allProjects.filter(p => p.groupId === groupId);

  for (const project of projectsInGroup) {
    mockTasks = mockTasks.filter(task => task.projectId !== project.id);
    await remove(dbRef(db, `projects/${project.id}`));
  }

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
      members: projectsData[key].members || [] 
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
      members: projectData.members || [] 
    } as Project;
  }
  return undefined;
};

export const addProject = async (projectName: string, groupId: string, description?: string, members: string[] = []): Promise<Project> => {
  const newProjectRef = push(dbRef(db, 'projects'));
  const newProjectId = newProjectRef.key;
  if (!newProjectId) throw new Error("Failed to generate project ID");

  const newProjectData: Omit<Project, 'id'> = { // Store without ID
    name: projectName,
    groupId,
    description: description || "",
    members: members || []
  };
  await set(newProjectRef, newProjectData);
  return { id: newProjectId, ...newProjectData }; // Return with ID
};

export const editProject = async (adminUser: User, projectId: string, newName: string, newDescription?: string, newMembers?: string[]): Promise<Project | undefined> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  const projectRef = dbRef(db, `projects/${projectId}`);
  const updates: Partial<Omit<Project, 'id'>> = { 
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
  mockTasks = mockTasks.filter(task => task.projectId !== projectId);
  await remove(dbRef(db, `projects/${projectId}`));
  return true;
};


// --- Task Management (Still Mock) ---
export let mockTasks: Task[] = [ 
  { id: 'task-mvp-initial', title: 'Define MVP Scope for Website', projectId: 'proj-website-initial', assignedTo: 'user-ceo-initial', status: 'To Do', dueDate: '2024-08-15' },
  { id: 'task-market-initial', title: 'Market Research Analysis', projectId: 'proj-website-initial', assignedTo: 'user-cgo-initial', status: 'In Progress', dueDate: '2024-08-20' },
];

export const getProjectsByGroupId = async (groupId: string): Promise<Project[]> => {
  const allProjects = await getAllProjects();
  return allProjects.filter(p => p.groupId === groupId);
};


export const getTasksByProjectId = async (projectId: string): Promise<Task[]> => {
  // Removed artificial setTimeout
  return [...mockTasks.filter(t => t.projectId === projectId).map(task => ({...task}))];
};

export const getTasksByUserId = async (userId: string): Promise<Task[]> => {
  // Removed artificial setTimeout
  return [...mockTasks.filter(t => t.assignedTo === userId).map(task => ({...task}))];
};


export const addTask = async (
  title: string,
  projectId: string,
  description?: string,
  assignedTo?: string, 
  status: TaskStatus = 'To Do',
  dueDate?: string 
): Promise<Task> => {
  const newTask: Task = {
    id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`, 
    title,
    projectId,
    description,
    assignedTo: assignedTo || undefined, // Ensure it's undefined if not provided
    status,
    dueDate
  };
  mockTasks.push(newTask);
  return {...newTask};
};

export const updateTaskStatus = async (taskId: string, newStatus: TaskStatus): Promise<Task | undefined> => {
  const taskIndex = mockTasks.findIndex(t => t.id === taskId);
  if (taskIndex !== -1) {
    mockTasks[taskIndex].status = newStatus;
    return {...mockTasks[taskIndex]};
  }
  return undefined;
};

export const updateTaskAssignment = async (taskId: string, assignedTo?: string): Promise<Task | undefined> => {
  const taskIndex = mockTasks.findIndex(t => t.id === taskId);
  if (taskIndex !== -1) {
    mockTasks[taskIndex].assignedTo = assignedTo || undefined; // Ensure undefined if empty
    return {...mockTasks[taskIndex]};
  }
  return undefined;
}

    