
import type { User, Group, Project, Task, ProjectColumn } from '@/types';
import { db } from '@/lib/firebase'; 
import { ref as dbRef, get, set, update, remove, child, push, serverTimestamp, query, orderByChild, equalTo, type Unsubscribe } from 'firebase/database';

const CEO_EMAIL = "ceo@saraswate.com";

const DEFAULT_PROJECT_COLUMNS: ProjectColumn[] = [
  { id: 'col_todo', name: 'To Do', order: 0 },
  { id: 'col_inprogress', name: 'In Progress', order: 1 },
  { id: 'col_completed', name: 'Completed', order: 2 }
];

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

  // Unassign tasks from the deleted user in RTDB
  const allTasksSnapshot = await get(query(dbRef(db, 'tasks'), orderByChild('assignedTo'), equalTo(targetUserId)));
  if (allTasksSnapshot.exists()) {
    const tasksData = allTasksSnapshot.val();
    const updatePromises: Promise<void>[] = [];
    Object.keys(tasksData).forEach(taskId => {
      updatePromises.push(update(dbRef(db, `tasks/${taskId}`), { assignedTo: null }));
    });
    await Promise.all(updatePromises);
  }
  
  await remove(targetUserRef);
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
  const groupsRef = dbRef(db, 'groups');
  const newGroupRef = push(groupsRef);
  const newGroupId = newGroupRef.key;
  if (!newGroupId) throw new Error("Failed to generate group ID");

  const newGroupData: Omit<Group, 'id'> = { 
    name: groupName,
    description: description || "",
  };
  await set(newGroupRef, newGroupData);
  return { id: newGroupId, ...newGroupData }; 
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
  
  const projectsInGroupSnapshot = await get(query(dbRef(db, 'projects'), orderByChild('groupId'), equalTo(groupId)));
  if (projectsInGroupSnapshot.exists()) {
    const projectsData = projectsInGroupSnapshot.val();
    const deleteProjectPromises: Promise<boolean>[] = [];
    Object.keys(projectsData).forEach(projectId => {
      deleteProjectPromises.push(deleteProject(adminUser, projectId)); 
    });
    await Promise.all(deleteProjectPromises);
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
      members: projectsData[key].members || [],
      columns: projectsData[key].columns || DEFAULT_PROJECT_COLUMNS,
    } as Project));
  }
  return [];
};

export const getProjectById = async (projectId: string): Promise<Project | undefined> => {
  const projectSnapshot = await get(dbRef(db, `projects/${projectId}`));
  if (projectSnapshot.exists()) {
    let projectData = projectSnapshot.val();
    if (!projectData.columns || projectData.columns.length === 0) {
      projectData.columns = DEFAULT_PROJECT_COLUMNS;
      // Optionally, save the default columns back to RTDB if they were missing
      // await update(dbRef(db, `projects/${projectId}`), { columns: DEFAULT_PROJECT_COLUMNS });
    }
    return { 
      id: projectId, 
      ...projectData,
      members: projectData.members || [],
      // columns field is now directly from projectData or defaulted
    } as Project;
  }
  return undefined;
};

export const addProject = async (projectName: string, groupId: string, description?: string, members: string[] = []): Promise<Project> => {
  const projectsRef = dbRef(db, 'projects');
  const newProjectRef = push(projectsRef);
  const newProjectId = newProjectRef.key;
  if (!newProjectId) throw new Error("Failed to generate project ID");

  const newProjectData: Omit<Project, 'id'> = { 
    name: projectName,
    groupId,
    description: description || "",
    members: members || [],
    columns: DEFAULT_PROJECT_COLUMNS, // Initialize with default columns
  };
  await set(newProjectRef, newProjectData);
  return { id: newProjectId, ...newProjectData }; 
};

export const editProject = async (
  adminUser: User, 
  projectId: string, 
  newName: string, 
  newDescription?: string, 
  newMembers?: string[],
  newColumns?: ProjectColumn[] // Added to update columns
): Promise<Project | undefined> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  const projectRef = dbRef(db, `projects/${projectId}`);
  
  const updates: Partial<Omit<Project, 'id'>> = { 
    name: newName, 
    description: newDescription || "" ,
    members: newMembers // Keep undefined if not provided to avoid clearing
  };

  if (newMembers !== undefined) {
    updates.members = newMembers;
  }
  if (newColumns !== undefined) {
    updates.columns = newColumns;
  }

  await update(projectRef, updates);

  const updatedSnapshot = await get(projectRef);
  if (updatedSnapshot.exists()) {
    const projectData = updatedSnapshot.val();
    return { 
        id: projectId, 
        ...projectData,
        members: projectData.members || [],
        columns: projectData.columns || DEFAULT_PROJECT_COLUMNS,
    } as Project;
  }
  return undefined;
};

export const deleteProject = async (adminUser: User, projectId: string): Promise<boolean> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }
  
  // Delete tasks associated with this project from RTDB
  const tasksInProjectSnapshot = await get(query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(projectId)));
  if (tasksInProjectSnapshot.exists()) {
    const tasksData = tasksInProjectSnapshot.val();
    const deleteTaskPromises: Promise<void>[] = [];
    Object.keys(tasksData).forEach(taskId => {
      deleteTaskPromises.push(remove(dbRef(db, `tasks/${taskId}`)));
    });
    await Promise.all(deleteTaskPromises);
  }
  await remove(dbRef(db, `projects/${projectId}`));
  return true;
};

// --- Task Management (RTDB Integrated) ---

export const getTasksByProjectId = async (projectId: string): Promise<Task[]> => {
  const tasksRef = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(projectId));
  const snapshot = await get(tasksRef);
  if (snapshot.exists()) {
    const tasksData = snapshot.val();
    return Object.keys(tasksData).map(key => ({
      id: key,
      ...tasksData[key]
    } as Task)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  return [];
};

export const getTasksByUserId = async (userId: string): Promise<Task[]> => {
  const tasksRef = query(dbRef(db, 'tasks'), orderByChild('assignedTo'), equalTo(userId));
  const snapshot = await get(tasksRef);
  if (snapshot.exists()) {
    const tasksData = snapshot.val();
     return Object.keys(tasksData).map(key => ({
      id: key,
      ...tasksData[key]
    } as Task)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  return [];
};

export const addTask = async (
  title: string,
  projectId: string,
  description?: string,
  assignedTo?: string,
  columnId?: string, 
  dueDate?: string
): Promise<Task> => {
  const tasksCollRef = dbRef(db, 'tasks');
  const newTaskRef = push(tasksCollRef);
  const newTaskId = newTaskRef.key;
  if (!newTaskId) throw new Error("Failed to generate task ID");

  let effectiveColumnId = columnId;
  if (!effectiveColumnId) {
    const projectSnapshot = await get(dbRef(db, `projects/${projectId}`));
    if (projectSnapshot.exists()) {
      const projectData = projectSnapshot.val() as Project;
      effectiveColumnId = projectData.columns && projectData.columns.length > 0 
        ? projectData.columns.sort((a,b) => a.order - b.order)[0].id 
        : DEFAULT_PROJECT_COLUMNS[0].id;
    } else {
      effectiveColumnId = DEFAULT_PROJECT_COLUMNS[0].id; 
    }
  }


  const newTaskData: Omit<Task, 'id' | 'createdAt'> & { createdAt: object } = {
    title,
    projectId,
    description: description || "",
    assignedTo: (assignedTo && assignedTo !== "unassigned") ? assignedTo : null,
    columnId: effectiveColumnId, 
    dueDate: dueDate || null,
    createdAt: serverTimestamp() 
  };

  await set(newTaskRef, newTaskData);
  const taskSnapshot = await get(newTaskRef); // Fetch to get server timestamp
  if(taskSnapshot.exists()){
      const savedTaskData = taskSnapshot.val();
      return { 
        id: newTaskId, 
        ...savedTaskData
      };
  }
  // Fallback, though ideally server timestamp should be fetched
  return {
    id: newTaskId,
    title: newTaskData.title,
    projectId: newTaskData.projectId,
    description: newTaskData.description,
    assignedTo: newTaskData.assignedTo,
    columnId: newTaskData.columnId,
    dueDate: newTaskData.dueDate,
    createdAt: Date.now() // Client-side timestamp as fallback
  };
};


export const updateTaskColumnId = async (taskId: string, newColumnId: string): Promise<{ id: string; columnId: string } | undefined> => {
  const taskRef = dbRef(db, `tasks/${taskId}`);
  try {
    await update(taskRef, { columnId: newColumnId });
    return { id: taskId, columnId: newColumnId }; 
  } catch (error) {
    console.error("Error updating task columnId in DB:", error);
    return undefined; 
  }
};


export const updateTaskAssignment = async (taskId: string, assignedTo?: string): Promise<Task | undefined> => {
  const taskRef = dbRef(db, `tasks/${taskId}`);
  const snapshot = await get(taskRef);
  if (!snapshot.exists()) return undefined;

  await update(taskRef, { assignedTo: (assignedTo && assignedTo !== "unassigned") ? assignedTo : null });
  
  const updatedSnapshot = await get(taskRef);
  return updatedSnapshot.exists() ? { id: taskId, ...updatedSnapshot.val() } as Task : undefined;
};

export const getTaskById = async (taskId: string): Promise<Task | undefined> => {
  const taskRef = dbRef(db, `tasks/${taskId}`);
  const snapshot = await get(taskRef);
  if (snapshot.exists()) {
    return { id: taskId, ...snapshot.val() } as Task;
  }
  return undefined;
};

// Helper function to ensure project has columns, and saves them if not.
export const ensureProjectHasColumns = async (projectData: Project): Promise<Project> => {
  if (!projectData.columns || projectData.columns.length === 0) {
    const projectWithDefaultColumns = { ...projectData, columns: DEFAULT_PROJECT_COLUMNS };
    await update(dbRef(db, `projects/${projectData.id}`), { columns: DEFAULT_PROJECT_COLUMNS });
    return projectWithDefaultColumns;
  }
  return projectData;
};

    