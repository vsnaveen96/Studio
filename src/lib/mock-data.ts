
import type { User, Group, Project, Task, ProjectColumn, Announcement, UserNotification, GroupMemberAccess, TaskComment, Lead, LeadStatus } from '@/types';
import { db } from '@/lib/firebase';
import { ref as dbRef, get, set, update, remove, child, push, serverTimestamp, query, orderByChild, equalTo, type Unsubscribe, off, increment } from 'firebase/database';

const CEO_EMAIL = "ceo@saraswate.com";
const SARASWATE_PROJECTS_GROUP_NAME = "Saraswate Projects";


const DEFAULT_PROJECT_COLUMNS: ProjectColumn[] = [
  { id: 'col_todo', name: 'To Do', order: 0 },
  { id: 'col_inprogress', name: 'In Progress', order: 1 },
  { id: 'col_completed', name: 'Completed', order: 2 }
];

// --- Notification Helper ---
export const sendUserNotification = async (userId: string, notificationPayload: Omit<UserNotification, 'id' | 'timestamp' | 'isRead'>): Promise<void> => {
  if (!userId) {
    console.warn("sendUserNotification: Attempted to send notification to undefined userId.");
    return;
  }
  const userNotificationsRef = dbRef(db, `user_notifications/${userId}`);
  const newNotificationRef = push(userNotificationsRef);

  const fullPayload: Omit<UserNotification, 'id'> = {
    ...notificationPayload,
    timestamp: serverTimestamp() as unknown as number,
    isRead: false,
  };

  try {
    await set(newNotificationRef, fullPayload);
    console.log(`Notification sent to user ${userId}: ${notificationPayload.title}`);
  } catch (error) {
    console.error(`Failed to send notification to user ${userId}:`, error);
  }
};


// --- User Management Functions (RTDB Integrated) ---

export const getUsers = async (): Promise<User[]> => {
  try {
    const usersSnapshot = await get(dbRef(db, 'users'));
    if (usersSnapshot.exists()) {
      const usersData = usersSnapshot.val();
      return Object.keys(usersData).map(key => ({
        id: key,
        ...usersData[key]
      } as User));
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching users:", error);
    if (error.code === 'PERMISSION_DENIED') {
      throw error;
    }
    return [];
  }
};

export const getUserById = async (userId?: string): Promise<User | undefined> => {
  if (!userId || userId === "unassigned") return undefined;
  try {
    const userSnapshot = await get(dbRef(db, `users/${userId}`));
    if (userSnapshot.exists()) {
      return { id: userId, ...userSnapshot.val() } as User;
    }
  } catch (error: any) {
    console.error(`Error fetching user ${userId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      throw error;
    }
  }
  return undefined;
};


export const updateUserRole = async (userId: string, newRoleValue: User['role'] | undefined): Promise<User | undefined> => {
  const userToUpdateRef = dbRef(db, `users/${userId}`);
  try {
    const snapshot = await get(userToUpdateRef);

    if (!snapshot.exists()) {
      throw new Error("User not found.");
    }
    
    const roleToStore = newRoleValue === undefined ? null : newRoleValue;
    await update(userToUpdateRef, { role: roleToStore });

    const updatedUserSnapshot = await get(userToUpdateRef);
    if (updatedUserSnapshot.exists()) {
        return { id: userId, ...updatedUserSnapshot.val() } as User;
    }
  } catch (error: any) {
    console.error(`Error updating role for user ${userId}:`, error);
    throw error;
  }
  return undefined;
};

export const adminUpdateUser = async (adminUser: User, targetUserId: string, newName: string): Promise<User | undefined> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }

  const targetUserRef = dbRef(db, `users/${targetUserId}`);
  try {
    const snapshot = await get(targetUserRef);
    if (!snapshot.exists()) {
      throw new Error("Target user not found.");
    }

    await update(targetUserRef, { name: newName });

    const updatedSnapshot = await get(targetUserRef);
    if (updatedSnapshot.exists()) {
      return { id: targetUserId, ...updatedSnapshot.val() } as User;
    }
  } catch (error: any) {
    console.error(`Error admin updating user ${targetUserId}:`, error);
    throw error;
  }
  return undefined;
};

export const deleteUser = async (adminUser: User, targetUserId: string): Promise<boolean> => {
  if (adminUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }

  const targetUserRef = dbRef(db, `users/${targetUserId}`);
  try {
    const snapshot = await get(targetUserRef);
    if (!snapshot.exists()) {
      throw new Error("User not found.");
    }
    const targetUser = { id: targetUserId, ...snapshot.val() } as User;

    if (targetUser.email === CEO_EMAIL) {
      throw new Error("CEO account cannot be deleted from here.");
    }

    // Unassign tasks from the user being deleted
    const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('assignedTo'), equalTo(targetUserId));
    const tasksSnapshot = await get(tasksQuery);
    const updates: Record<string, any> = {};
    if (tasksSnapshot.exists()) {
      tasksSnapshot.forEach(childSnapshot => {
        updates[`/tasks/${childSnapshot.key}/assignedTo`] = null;
      });
    }
    updates[`/users/${targetUserId}`] = null; // Add user deletion to the batch

    await update(dbRef(db), updates); // Perform batched update (delete user and unassign tasks)
    return true;
  } catch (error: any) {
    console.error(`Error deleting user ${targetUserId}:`, error);
    throw error;
  }
};


// --- Group Management Functions (RTDB Integrated) ---
export const getGroups = async (currentUser: User | null): Promise<Group[]> => {
  try {
    const groupsSnapshot = await get(dbRef(db, 'groups'));
    if (groupsSnapshot.exists()) {
      const groupsData = groupsSnapshot.val();
      const allGroups = Object.keys(groupsData).map(key => ({
        id: key,
        ...groupsData[key]
      } as Group));

      if (!currentUser || currentUser.email === CEO_EMAIL) {
        return allGroups; // CEO sees all groups
      }

      // Filter for other users
      return allGroups.filter(group => {
        if (group.memberAccess === 'all' || !group.memberAccess) return true; // Default to all if not set
        if (group.memberAccess === 'only_me') return group.createdBy === currentUser.id;
        if (group.memberAccess === 'selected') {
            return Array.isArray(group.members) && group.members.includes(currentUser.id);
        }
        return false;
      });
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching groups:", error);
    throw error;
  }
};

export const getGroupById = async (groupId: string): Promise<Group | undefined> => {
  try {
    const groupSnapshot = await get(dbRef(db, `groups/${groupId}`));
    if (groupSnapshot.exists()) {
      return { id: groupId, ...groupSnapshot.val() } as Group;
    }
    return undefined;
  } catch (error: any) {
    console.error(`Error fetching group ${groupId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      throw error;
    }
    return undefined;
  }
};

export const addGroup = async (
  groupName: string,
  description: string | undefined,
  creatorUserId: string,
  memberAccess: GroupMemberAccess,
  selectedMemberIds?: string[]
): Promise<Group> => {
  const groupsRef = dbRef(db, 'groups');
  const newGroupRef = push(groupsRef);
  const newGroupId = newGroupRef.key;
  if (!newGroupId) throw new Error("Failed to generate group ID");

  let membersToStore: string[] | null = null;
  if (memberAccess === 'selected' && selectedMemberIds && selectedMemberIds.length > 0) {
    // Ensure creator is always part of 'selected' members
    membersToStore = [...new Set([...selectedMemberIds, creatorUserId])];
  } else if (memberAccess === 'only_me') {
    membersToStore = [creatorUserId];
  } else if (memberAccess === 'all') {
    membersToStore = null; // Explicitly set to null for 'all' access
  }


  const newGroupData: Omit<Group, 'id'> = {
    name: groupName,
    description: description || "",
    createdBy: creatorUserId,
    memberAccess: memberAccess,
    members: membersToStore, 
  };
  try {
    await set(newGroupRef, newGroupData);
    return { id: newGroupId, ...newGroupData, members: membersToStore || [] };
  } catch (error: any) {
    console.error(`Error adding group ${groupName}:`, error);
    throw error;
  }
};

export const editGroup = async (
  currentUser: User,
  groupId: string,
  newName: string,
  newDescription?: string,
  newMemberAccess?: GroupMemberAccess,
  newSelectedMemberIds?: string[]
): Promise<Group | undefined> => {
  const groupRef = dbRef(db, `groups/${groupId}`);
  try {
    const groupSnapshot = await get(groupRef);
    if (!groupSnapshot.exists()) {
      throw new Error("Group not found.");
    }
    const groupData = groupSnapshot.val() as Group;

    if (currentUser.email !== CEO_EMAIL && !(currentUser.role === 'CTO' && groupData.createdBy === currentUser.id)) {
      throw new Error("Unauthorized: You do not have permission to edit this group.");
    }

    const updates: Partial<Omit<Group, 'id' | 'createdBy'>> = {
      name: newName,
      description: newDescription || ""
    };

    if (newMemberAccess) {
      updates.memberAccess = newMemberAccess;
      let membersToStore: string[] | null = null; 
      if (newMemberAccess === 'selected') {
        membersToStore = newSelectedMemberIds || [];
        // Ensure creator is always part of 'selected' if not already
        if (groupData.createdBy && !membersToStore.includes(groupData.createdBy)) {
            membersToStore.push(groupData.createdBy);
        }
         membersToStore = membersToStore.length > 0 ? [...new Set(membersToStore)] : null; 
      } else if (newMemberAccess === 'only_me' && groupData.createdBy) {
        membersToStore = [groupData.createdBy];
      } else if (newMemberAccess === 'all') {
        membersToStore = null; 
      }
      updates.members = membersToStore; 
    }


    await update(groupRef, updates);

    const updatedSnapshot = await get(groupRef);
    if (updatedSnapshot.exists()) {
      return { id: groupId, ...updatedSnapshot.val() } as Group;
    }
  } catch (error: any) {
    console.error(`Error editing group ${groupId}:`, error);
    throw error;
  }
  return undefined;
};

export const deleteGroup = async (currentUser: User, groupId: string): Promise<boolean> => {
  const groupRef = dbRef(db, `groups/${groupId}`);
  try {
    const groupSnapshot = await get(groupRef);
    if (!groupSnapshot.exists()) {
      throw new Error("Group not found.");
    }
    const groupData = groupSnapshot.val() as Group;

    if (currentUser.email !== CEO_EMAIL && !(currentUser.role === 'CTO' && groupData.createdBy === currentUser.id) ) {
      throw new Error("Unauthorized: You do not have permission to delete this group.");
    }

    const projectsInGroupSnapshot = await get(query(dbRef(db, 'projects'), orderByChild('groupId'), equalTo(groupId)));
    const updates: Record<string, any> = {};
    if (projectsInGroupSnapshot.exists()) {
      const projectsData = projectsInGroupSnapshot.val();
      const projectDeletionPromises: Promise<void>[] = [];

      Object.keys(projectsData).forEach(projectId => {
        updates[`/projects/${projectId}`] = null; // Mark project for deletion

        // Asynchronously fetch tasks for this project and mark them for deletion
        const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(projectId));
        projectDeletionPromises.push(
          get(tasksQuery).then(tasksSnapshot => {
            if (tasksSnapshot.exists()) {
                tasksSnapshot.forEach(taskSnapshot => {
                    updates[`/tasks/${taskSnapshot.key}`] = null;
                    updates[`/task_comments/${taskSnapshot.key}`] = null;
                });
            }
          })
        );
      });
      await Promise.all(projectDeletionPromises); // Wait for all task fetching to complete
    }
    updates[`/groups/${groupId}`] = null; // Mark group for deletion
    await update(dbRef(db), updates); // Batched delete

    return true;
  } catch (error: any) {
    console.error(`Error deleting group ${groupId}:`, error);
    throw error;
  }
};


// --- Project Management Functions (RTDB Integrated) ---
export const getAllProjects = async (): Promise<Project[]> => {
  try {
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
  } catch (error: any) {
    console.error("Error fetching all projects:", error);
    throw error;
  }
};

export const getProjectById = async (projectId: string): Promise<Project | undefined> => {
  try {
    const projectSnapshot = await get(dbRef(db, `projects/${projectId}`));
    if (projectSnapshot.exists()) {
      let projectData = projectSnapshot.val();
      
      return {
        id: projectId,
        ...projectData,
        members: projectData.members || [],
        // columns are handled by ensureProjectHasColumns on page load
      } as Project;
    }
    return undefined;
  } catch (error: any) {
    console.error(`Error fetching project ${projectId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      throw error;
    }
    return undefined;
  }
};

export const addProject = async (
  projectName: string,
  groupId: string,
  description: string | undefined,
  initialMembers: string[],
  creatorUserId: string,
  creatorRole?: User['role']
): Promise<Project> => {
  const projectsRef = dbRef(db, 'projects');
  const newProjectRef = push(projectsRef);
  const newProjectId = newProjectRef.key;
  if (!newProjectId) throw new Error("Failed to generate project ID");

  let finalMembers = new Set<string>(initialMembers);
  finalMembers.add(creatorUserId); 

  if (creatorRole === 'CTO') {
    try {
      const allUsers = await getUsers();
      const ceo = allUsers.find(u => u.email === CEO_EMAIL);
      const cgo = allUsers.find(u => u.role === 'CGO');
      if (ceo) finalMembers.add(ceo.id);
      if (cgo) finalMembers.add(cgo.id);
    } catch (e) {
      console.error("Error fetching users to auto-add CEO/CGO to CTO project:", e);
    }
  }

  const newProjectData: Omit<Project, 'id'> = {
    name: projectName,
    groupId,
    description: description || "",
    members: Array.from(finalMembers),
    columns: DEFAULT_PROJECT_COLUMNS, 
    createdBy: creatorUserId,
  };
  try {
    await set(newProjectRef, newProjectData);

    for (const memberId of finalMembers) {
      if (memberId !== creatorUserId) { 
        sendUserNotification(memberId, {
          type: 'project_assignment',
          title: "Added to Project",
          messageSnippet: `You have been added to project: ${projectName}`,
          entityId: newProjectId,
          entityName: projectName,
          navigateTo: `/projects/${newProjectId}`,
        });
      }
    }
    return { id: newProjectId, ...newProjectData };
  } catch (error: any) {
    console.error(`Error adding project ${projectName}:`, error);
    throw error;
  }
};

export const editProject = async (
  currentUser: User,
  projectId: string,
  newName: string,
  newDescription?: string,
  newMembersInput?: string[],
  newColumns?: ProjectColumn[]
): Promise<Project | undefined> => {
  const projectRef = dbRef(db, `projects/${projectId}`);
  try {
    const projectSnapshot = await get(projectRef);
    if (!projectSnapshot.exists()) {
      throw new Error("Project not found.");
    }
    const projectData = projectSnapshot.val() as Project;
    const parentGroup = projectData.groupId ? await getGroupById(projectData.groupId) : null;

    let canEdit = false;
    if (currentUser.email === CEO_EMAIL) {
      canEdit = true;
    } else if (currentUser.role === 'CTO') {
       if (parentGroup && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME) {
         canEdit = true;
       }
      // else if (projectData.createdBy === currentUser.id) { // CTO can edit own projects if this rule is desired
      //   canEdit = true;
      // }
    }

    if (!canEdit) {
        throw new Error("Unauthorized: You do not have permission to edit this project.");
    }

    const updates: Partial<Omit<Project, 'id'>> = {
      name: newName,
      description: newDescription || "" ,
    };

    if (newMembersInput !== undefined) {
      let finalNewMembers = new Set<string>(newMembersInput);
      if (currentUser.role === 'CTO' && ( (parentGroup && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME) /*|| projectData.createdBy === currentUser.id*/ ) ) {
        finalNewMembers.add(currentUser.id); 
        try {
            const allUsers = await getUsers();
            const ceo = allUsers.find(u => u.email === CEO_EMAIL);
            const cgo = allUsers.find(u => u.role === 'CGO');
            if (ceo && (projectData.members?.includes(ceo.id) || (parentGroup && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME)) ) finalNewMembers.add(ceo.id);
            if (cgo && (projectData.members?.includes(cgo.id) || (parentGroup && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME)) ) finalNewMembers.add(cgo.id);
        } catch (e) {
            console.error("Error fetching users to ensure CEO/CGO in CTO edited project:", e);
        }
      }
      updates.members = Array.from(finalNewMembers);

      const oldMembers = new Set(projectData.members || []);
      const newlyAddedMembers = Array.from(finalNewMembers).filter(id => !oldMembers.has(id) && id !== currentUser.id);
      for (const memberId of newlyAddedMembers) {
        sendUserNotification(memberId, {
          type: 'project_assignment',
          title: "Added to Project",
          messageSnippet: `You have been added to project: ${newName}`,
          entityId: projectId,
          entityName: newName,
          navigateTo: `/projects/${projectId}`,
        });
      }
    }


    if (newColumns !== undefined) {
      updates.columns = newColumns;
    }

    await update(projectRef, updates);

    const updatedSnapshot = await get(projectRef);
    if (updatedSnapshot.exists()) {
      const updatedProjectData = updatedSnapshot.val();
      return {
          id: projectId,
          ...updatedProjectData,
          members: updatedProjectData.members || [],
          columns: updatedProjectData.columns || DEFAULT_PROJECT_COLUMNS,
      } as Project;
    }
  } catch (error: any) {
    console.error(`Error editing project ${projectId}:`, error);
    throw error;
  }
  return undefined;
};

export const deleteProject = async (currentUser: User, projectId: string): Promise<boolean> => {
  try {
    const projectSnapshot = await get(dbRef(db, `projects/${projectId}`));
    if (!projectSnapshot.exists()) {
      throw new Error("Project not found.");
    }
    const projectData = projectSnapshot.val() as Project;
    const parentGroup = projectData.groupId ? await getGroupById(projectData.groupId) : null;

    let canDelete = false;
    if (currentUser.email === CEO_EMAIL) {
      canDelete = true;
    } else if (currentUser.role === 'CTO') {
      if (parentGroup && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME) {
          canDelete = true;
      } 
      // else if (projectData.createdBy === currentUser.id) { // CTO can delete own projects if this rule is desired
      //   canDelete = true;
      // }
    }
    if (!canDelete) {
        throw new Error("Unauthorized: You do not have permission to delete this project.");
    }

    const updates: Record<string, any> = {};
    updates[`/projects/${projectId}`] = null;

    const tasksSnapshot = await get(query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(projectId)));
    if (tasksSnapshot.exists()) {
      tasksSnapshot.forEach(taskChild => {
        updates[`/tasks/${taskChild.key}`] = null;
        updates[`/task_comments/${taskChild.key}`] = null;
      });
    }
    await update(dbRef(db), updates);

    return true;
  } catch (error: any) {
    console.error(`Error deleting project ${projectId}:`, error);
    throw error;
  }
};

// --- Task Management (RTDB Integrated) ---

export const getTasksByProjectId = async (projectId: string): Promise<Task[]> => {
  const tasksRef = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(projectId));
  try {
    const snapshot = await get(tasksRef);
    if (snapshot.exists()) {
      const tasksData = snapshot.val();
      return Object.keys(tasksData).map(key => ({
        id: key,
        ...tasksData[key]
      } as Task)).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching tasks for project ${projectId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
        throw error;
    }
    return [];
  }
};

export const getTasksByUserId = async (userId: string): Promise<Task[]> => {
  const tasksRef = query(dbRef(db, 'tasks'), orderByChild('assignedTo'), equalTo(userId));
  try {
    const snapshot = await get(tasksRef);
    if (snapshot.exists()) {
      const tasksData = snapshot.val();
       return Object.keys(tasksData).map(key => ({
        id: key,
        ...tasksData[key]
      } as Task)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching tasks for user ${userId}:`, error);
     if (error.code === 'PERMISSION_DENIED') {
        throw error;
    }
    return [];
  }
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
    try {
      const projectSnapshot = await get(dbRef(db, `projects/${projectId}`));
      if (projectSnapshot.exists()) {
        const projectData = projectSnapshot.val() as Project;
        const sortedColumns = projectData.columns ? [...projectData.columns].sort((a,b) => a.order - b.order) : DEFAULT_PROJECT_COLUMNS;
        effectiveColumnId = sortedColumns.length > 0 ? sortedColumns[0].id : DEFAULT_PROJECT_COLUMNS[0].id;
      } else {
        effectiveColumnId = DEFAULT_PROJECT_COLUMNS[0].id;
      }
    } catch (projectError) {
        console.error("Error fetching project to determine default column for new task:", projectError);
        effectiveColumnId = DEFAULT_PROJECT_COLUMNS[0].id;
    }
  }

  const newTaskData: Omit<Task, 'id' | 'createdAt'> & { createdAt: object } = {
    title,
    projectId,
    description: description || "",
    assignedTo: (assignedTo && assignedTo !== "unassigned") ? assignedTo : null,
    columnId: effectiveColumnId!,
    dueDate: dueDate || null,
    createdAt: serverTimestamp(),
    commentCount: 0,
  };
  try {
    await set(newTaskRef, newTaskData);
    const taskSnapshot = await get(newTaskRef); // Get the data with server timestamp
    if(taskSnapshot.exists()){
        const savedTaskData = taskSnapshot.val();
        const finalTask = { id: newTaskId, ...savedTaskData } as Task;

        if (finalTask.assignedTo && finalTask.assignedTo !== "unassigned") {
          sendUserNotification(finalTask.assignedTo, {
            type: 'task_assignment',
            title: "New Task Assigned",
            messageSnippet: `Task '${finalTask.title}' has been assigned to you.`,
            entityId: finalTask.id,
            entityName: finalTask.title,
            navigateTo: `/projects/${finalTask.projectId}`,
          });
        }
        return finalTask;
    }
    throw new Error("Failed to confirm task creation in DB.");
  } catch (error: any) {
    console.error(`Error adding task "${title}":`, error);
    throw error;
  }
};

export const updateTask = async (
  taskId: string,
  updates: Partial<Omit<Task, 'id' | 'createdAt' | 'projectId'>>
): Promise<Task | undefined> => {
  const taskRef = dbRef(db, `tasks/${taskId}`);
  try {
    const snapshot = await get(taskRef);
    if (!snapshot.exists()) {
      throw new Error("Task not found.");
    }
    const originalTaskData = {id: taskId, ...snapshot.val()} as Task;

    const finalUpdates = {...updates};
    if (updates.hasOwnProperty('assignedTo') && (updates.assignedTo === undefined || updates.assignedTo === 'unassigned')) {
        finalUpdates.assignedTo = null;
    }
    if (updates.hasOwnProperty('dueDate') && updates.dueDate === undefined) {
        finalUpdates.dueDate = null;
    }

    await update(taskRef, finalUpdates);
    const updatedSnapshot = await get(taskRef);
    if (updatedSnapshot.exists()) {
      const updatedTaskData = { id: taskId, ...updatedSnapshot.val() } as Task;

      // Send notification if assignee changed
      if (finalUpdates.assignedTo && finalUpdates.assignedTo !== originalTaskData.assignedTo) {
        sendUserNotification(finalUpdates.assignedTo, {
          type: 'task_assignment',
          title: "Task Reassigned",
          messageSnippet: `Task '${updatedTaskData.title}' has been assigned to you.`,
          entityId: updatedTaskData.id,
          entityName: updatedTaskData.title,
          navigateTo: `/projects/${updatedTaskData.projectId}`,
        });
      }
      // Send notification if other details changed and task is assigned
      else if (updatedTaskData.assignedTo && (
                 finalUpdates.title !== originalTaskData.title ||
                 finalUpdates.description !== originalTaskData.description ||
                 finalUpdates.dueDate !== originalTaskData.dueDate ||
                 finalUpdates.columnId !== originalTaskData.columnId
               )) {
        sendUserNotification(updatedTaskData.assignedTo, {
          type: 'task_update',
          title: "Task Updated",
          messageSnippet: `Task '${updatedTaskData.title}' has been updated.`,
          entityId: updatedTaskData.id,
          entityName: updatedTaskData.title,
          navigateTo: `/projects/${updatedTaskData.projectId}`,
        });
      }

      return updatedTaskData;
    }
  } catch (error: any) {
    console.error(`Error updating task ${taskId}:`, error);
    throw error;
  }
  return undefined;
};

export const deleteTaskData = async (taskId: string): Promise<void> => {
  const taskRef = dbRef(db, `tasks/${taskId}`);
  const taskCommentsRef = dbRef(db, `task_comments/${taskId}`);
  try {
    // Atomically delete task and its comments
    const updates: Record<string, any> = {};
    updates[`/tasks/${taskId}`] = null;
    updates[`/task_comments/${taskId}`] = null;
    await update(dbRef(db), updates);
  } catch (error: any) {
    console.error(`Error deleting task ${taskId} and its comments:`, error);
    throw error;
  }
};

export const updateTaskColumnId = async (taskId: string, newColumnId: string): Promise<{id: string, columnId: string } | undefined> => {
  const taskRef = dbRef(db, `tasks/${taskId}`);
  try {
    const snapshot = await get(taskRef);
    if (!snapshot.exists()) throw new Error("Task not found for column update.");
    const originalTaskData = {id: taskId, ...snapshot.val()} as Task;

    await update(taskRef, { columnId: newColumnId });

    if (originalTaskData.assignedTo && originalTaskData.columnId !== newColumnId) {
      sendUserNotification(originalTaskData.assignedTo, {
        type: 'task_update',
        title: "Task Status Changed",
        messageSnippet: `Task '${originalTaskData.title}' moved to a new column.`,
        entityId: taskId,
        entityName: originalTaskData.title,
        navigateTo: `/projects/${originalTaskData.projectId}`,
      });
    }
    return { id: taskId, columnId: newColumnId };
  } catch (error: any) {
    console.error(`Error updating task ${taskId} columnId to ${newColumnId}:`, error);
    throw error;
  }
};

export const getTaskById = async (taskId: string): Promise<Task | undefined> => {
  const taskRef = dbRef(db, `tasks/${taskId}`);
  try {
    const snapshot = await get(taskRef);
    if (snapshot.exists()) {
      return { id: taskId, ...snapshot.val() } as Task;
    }
    return undefined;
  } catch (error: any) {
    console.error(`Error fetching task ${taskId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
        throw error;
    }
    return undefined;
  }
};

export const ensureProjectHasColumns = async (projectData: Project): Promise<Project> => {
  if (!projectData.columns || projectData.columns.length === 0) {
    const projectWithDefaultColumns = { ...projectData, columns: DEFAULT_PROJECT_COLUMNS };
    try {
      await update(dbRef(db, `projects/${projectData.id}`), { columns: DEFAULT_PROJECT_COLUMNS });
      return projectWithDefaultColumns;
    } catch (error: any) {
      console.error(`Error ensuring project ${projectData.id} has columns:`, error);
      return { ...projectData, columns: DEFAULT_PROJECT_COLUMNS }; // Return with in-memory defaults if update fails
    }
  }
  return projectData;
};

// --- Task Comments Functions ---
export const addTaskComment = async (
  taskId: string,
  userId: string,
  userName: string,
  userAvatarUrl: string | undefined | null,
  text: string
): Promise<TaskComment> => {
  const commentsRef = dbRef(db, `task_comments/${taskId}`);
  const newCommentRef = push(commentsRef);
  const newCommentId = newCommentRef.key;
  if (!newCommentId) throw new Error("Failed to generate comment ID");

  const newComment: Omit<TaskComment, 'id'> = {
    taskId,
    userId,
    userName,
    userAvatarUrl: userAvatarUrl || null,
    text,
    timestamp: serverTimestamp() as unknown as number,
  };

  try {
    await set(newCommentRef, newComment);
    const taskRef = dbRef(db, `tasks/${taskId}/commentCount`);
    await set(taskRef, increment(1)); 

    const commentSnapshot = await get(newCommentRef);
    if (commentSnapshot.exists()) {
      return { id: newCommentId, ...commentSnapshot.val() } as TaskComment;
    }
    throw new Error("Failed to confirm comment creation in DB");
  } catch (error: any)
{
    console.error(`Error adding comment to task ${taskId}:`, error);
    throw error;
  }
};

export const getTaskComments = async (taskId: string): Promise<TaskComment[]> => {
  const commentsRef = query(dbRef(db, `task_comments/${taskId}`), orderByChild('timestamp'));
  try {
    const snapshot = await get(commentsRef);
    if (snapshot.exists()) {
      const commentsData = snapshot.val();
      return Object.keys(commentsData).map(key => ({
        id: key,
        ...commentsData[key]
      } as TaskComment)); 
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching comments for task ${taskId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      throw error;
    }
    return [];
  }
};


// --- Announcement and Notification Functions ---
export const addAnnouncement = async (
  ceoUser: User,
  message: string,
  targetType: 'all' | 'selected',
  selectedUserIds?: string[]
): Promise<void> => {
  if (ceoUser.email !== CEO_EMAIL) {
    throw new Error("Unauthorized: Only CEO can send announcements.");
  }

  const announcementsRef = dbRef(db, 'announcements');
  const newAnnouncementRef = push(announcementsRef);
  const newAnnouncementId = newAnnouncementRef.key;
  if (!newAnnouncementId) throw new Error("Failed to generate announcement ID");

  const announcementData: Omit<Announcement, 'id'> = {
    message,
    senderId: ceoUser.id,
    timestamp: serverTimestamp() as unknown as number,
    targetType,
    ...(targetType === 'selected' && { targetUserIds: selectedUserIds || [] }),
  };

  await set(newAnnouncementRef, announcementData);

  let finalTargetUserIds: string[] = [];
  if (targetType === 'all') {
    const allUsers = await getUsers();
    finalTargetUserIds = allUsers.filter(u => u.id !== ceoUser.id).map(u => u.id);
  } else {
    finalTargetUserIds = selectedUserIds || [];
  }

  const notificationPromises = finalTargetUserIds.map(userId => {
    return sendUserNotification(userId, {
        type: 'announcement',
        title: "New Announcement",
        messageSnippet: message.substring(0, 100) + (message.length > 100 ? "..." : ""),
        fullMessage: message, 
        announcementId: newAnnouncementId,
        navigateTo: '#', // Or a specific announcements page if you build one
    });
  });

  await Promise.all(notificationPromises);
};


export const markUserNotificationAsRead = async (userId: string, notificationId: string): Promise<void> => {
  const notificationRef = dbRef(db, `user_notifications/${userId}/${notificationId}`);
  try {
    await update(notificationRef, { isRead: true });
  } catch (error) {
    console.error(`Error marking notification ${notificationId} as read for user ${userId}:`, error);
    throw error;
  }
};

export const dismissUserNotification = async (userId: string, notificationId: string): Promise<void> => {
  const notificationRef = dbRef(db, `user_notifications/${userId}/${notificationId}`);
  try {
    await remove(notificationRef);
  } catch (error) {
    console.error(`Error dismissing notification ${notificationId} for user ${userId}:`, error);
    throw error;
  }
};

export const dismissAllUserNotifications = async (userId: string): Promise<void> => {
  const userNotificationsPath = `user_notifications/${userId}`;
  try {
    const snapshot = await get(dbRef(db, userNotificationsPath));
    if (snapshot.exists()) {
        await remove(dbRef(db, userNotificationsPath));
    }
  } catch (error) {
    console.error(`Error dismissing all general notifications for user ${userId}:`, error);
    throw error;
  }
};

export const dismissCeoNewUserRegistrationNotification = async (newUserId: string): Promise<void> => {
    const notificationRef = dbRef(db, `notifications/ceo_new_users/${newUserId}`);
    try {
        await remove(notificationRef);
    } catch (error) {
        console.error(`Error dismissing new user registration notification for ${newUserId}:`, error);
        throw error;
    }
};

export const dismissAllCeoNewUserRegistrationNotifications = async (): Promise<void> => {
    const notificationsPath = `notifications/ceo_new_users`;
    try {
        await remove(dbRef(db, notificationsPath));
    } catch (error) {
        console.error(`Error dismissing all new user registration notifications:`, error);
        throw error;
    }
};

// --- CRM Lead Management Functions ---
export const addLead = async (leadData: Omit<Lead, 'id' | 'createdAt'>, creatorId: string): Promise<Lead> => {
  const leadsRef = dbRef(db, 'crm/leads');
  const newLeadRef = push(leadsRef);
  const newLeadId = newLeadRef.key;
  if (!newLeadId) throw new Error("Failed to generate lead ID");

  const fullLeadData: Omit<Lead, 'id'> & { createdAt: object } = {
    ...leadData,
    createdAt: serverTimestamp(),
  };

  try {
    await set(newLeadRef, fullLeadData);
    const leadSnapshot = await get(newLeadRef);
    if (leadSnapshot.exists()) {
      return { id: newLeadId, ...leadSnapshot.val() } as Lead;
    }
    throw new Error("Failed to confirm lead creation in DB.");
  } catch (error: any) {
    console.error(`Error adding lead "${leadData.clientName}":`, error);
    throw error;
  }
};

export const getLeads = async (): Promise<Lead[]> => {
  try {
    const leadsSnapshot = await get(dbRef(db, 'crm/leads'));
    if (leadsSnapshot.exists()) {
      const leadsData = leadsSnapshot.val();
      return Object.keys(leadsData)
        .map(key => ({
          id: key,
          ...leadsData[key]
        } as Lead))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching leads:", error);
    if (error.code === 'PERMISSION_DENIED') {
      throw error;
    }
    return [];
  }
};

export const updateLead = async (
  leadId: string,
  updates: Partial<Omit<Lead, 'id' | 'createdAt'>>,
  currentUserId: string
): Promise<Lead | undefined> => {
  const leadRef = dbRef(db, `crm/leads/${leadId}`);
  try {
    const leadSnapshot = await get(leadRef);
    if (!leadSnapshot.exists()) {
      throw new Error("Lead not found.");
    }
    
    const finalUpdates = { ...updates };

    // Only update lastContactBy if lastContactDate is explicitly part of the updates
    if (updates.hasOwnProperty('lastContactDate')) {
      if (updates.lastContactDate) { // If a new date is provided
        finalUpdates.lastContactBy = currentUserId;
      } else { // If lastContactDate is being cleared (set to null or empty string)
        finalUpdates.lastContactBy = null;
      }
    }

    await update(leadRef, finalUpdates);
    const updatedSnapshot = await get(leadRef);
    if (updatedSnapshot.exists()) {
      return { id: leadId, ...updatedSnapshot.val() } as Lead;
    }
  } catch (error:any) {
    console.error(`Error updating lead ${leadId}:`, error);
    throw error;
  }
  return undefined;
};

export const deleteLead = async (leadId: string): Promise<void> => {
  const leadRef = dbRef(db, `crm/leads/${leadId}`);
  try {
    await remove(leadRef);
    // Future: Delete associated lead comments if/when that feature is added
  } catch (error: any) {
    console.error(`Error deleting lead ${leadId}:`, error);
    throw error;
  }
};

export const deleteMultipleLeadsFromDB = async (leadIds: string[]): Promise<void> => {
  const updates: Record<string, null> = {};
  leadIds.forEach(id => {
    updates[`/crm/leads/${id}`] = null;
    // Future: Mark associated lead comments for deletion if/when that feature is added
    // updates[`/crm/lead_comments/${id}`] = null; 
  });
  try {
    await update(dbRef(db), updates);
  } catch (error: any) {
    console.error("Error deleting multiple leads:", error);
    throw error;
  }
};

export const updateMultipleLeadsStatus = async (
  leadIds: string[],
  newStatus: LeadStatus,
  currentUserId: string // For potential future use with lastContactBy, not used currently
): Promise<void> => {
  const updates: Record<string, any> = {};
  leadIds.forEach(id => {
    updates[`/crm/leads/${id}/status`] = newStatus;
    // If we wanted to also update lastContactDate/By here:
    // updates[`/crm/leads/${id}/lastContactDate`] = new Date().toISOString();
    // updates[`/crm/leads/${id}/lastContactBy`] = currentUserId;
  });
  try {
    await update(dbRef(db), updates);
  } catch (error: any) {
    console.error("Error performing bulk status update for leads:", error);
    throw error;
  }
};
```
  </change>
  <change>
    <file>/src/app/(app)/crm/page.tsx</file>
    <content><![CDATA[
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Briefcase, PlusCircle, Edit, Trash2, Loader2, ChevronDown, ArrowUp, ArrowDown, ListFilter, CheckSquare } from "lucide-react"; // Added CheckSquare
import { useEffect, useState, useCallback } from "react";
import { getLeads, deleteLead as deleteLeadFromDB, updateLead, deleteMultipleLeadsFromDB, getUsers, updateMultipleLeadsStatus } from "@/lib/mock-data"; // Added getUsers, updateMultipleLeadsStatus
import type { Lead, LeadStatus, User } from "@/types"; // Added User
import { LEAD_STATUSES } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { AddLeadDialog } from "@/components/crm/AddLeadDialog";
import { EditLeadDialog } from "@/components/crm/EditLeadDialog";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"; 
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuPortal,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface ColumnConfig {
  key: keyof Lead | 'leadIndex' | 'select';
  label: string;
  defaultVisible: boolean;
  alwaysVisible?: boolean;
  isAction?: boolean;
}

const DEFAULT_COLUMN_CONFIGS: ColumnConfig[] = [
  { key: 'select', label: '', defaultVisible: true, alwaysVisible: true },
  { key: 'leadIndex', label: 'Lead ID', defaultVisible: true },
  { key: 'clientName', label: 'Client Name', defaultVisible: true },
  { key: 'companyName', label: 'Company', defaultVisible: true },
  { key: 'roleDesignation', label: 'Role/Designation', defaultVisible: true },
  { key: 'email', label: 'Email', defaultVisible: true },
  { key: 'phone', label: 'Phone', defaultVisible: false },
  { key: 'country', label: 'Country', defaultVisible: true },
  { key: 'status', label: 'Status', defaultVisible: true },
  { key: 'lastContactDate', label: 'Last Contact', defaultVisible: true },
  { key: 'createdAt', label: 'Created At', defaultVisible: true },
  { key: 'address', label: 'Address', defaultVisible: false },
  { key: 'notes', label: 'Notes', defaultVisible: false },
];

type TabValue = "activeLeads" | "customers" | "dropped";

export default function CrmPage() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [allLeads, setAllLeads] = useState<Lead[]>([]);
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]);
  const [isLoadingLeads, setIsLoadingLeads] = useState(true);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [isAddLeadDialogOpen, setIsAddLeadDialogOpen] = useState(false);
  const [leadToEdit, setLeadToEdit] = useState<Lead | null>(null);
  const [isEditLeadDialogOpen, setIsEditLeadDialogOpen] = useState(false);
  const [leadToDelete, setLeadToDelete] = useState<Lead | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [updatingStatusLeadId, setUpdatingStatusLeadId] = useState<string | null>(null);
  const [orderedColumns, setOrderedColumns] = useState<ColumnConfig[]>(DEFAULT_COLUMN_CONFIGS);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    const initialVisibility: Record<string, boolean> = {};
    DEFAULT_COLUMN_CONFIGS.forEach(col => {
      initialVisibility[col.key] = col.defaultVisible || col.alwaysVisible || false;
    });
    return initialVisibility;
  });
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkDeleteConfirmOpen, setIsBulkDeleteConfirmOpen] = useState(false);
  const [isBulkUpdatingStatus, setIsBulkUpdatingStatus] = useState(false);
  const [activeTab, setActiveTab] = useState<TabValue>("activeLeads");

  const fetchData = useCallback(async () => {
    setIsLoadingLeads(true);
    setIsLoadingUsers(true); 
    try {
      const fetchedLeads = await getLeads();
      setAllLeads(fetchedLeads);
    } catch (error: any) {
      console.error("Failed to fetch leads:", error);
      toast({ title: "Error", description: "Could not load leads.", variant: "destructive" });
    } finally {
      setIsLoadingLeads(false);
    }

    try {
      const users = await getUsers();
      setAllSystemUsers(users);
    } catch (error: any) {
      console.error("Failed to fetch users:", error);
      toast({ title: "Error", description: "Could not load users for display.", variant: "destructive" });
    } finally {
      setIsLoadingUsers(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleLeadAddedOrUpdated = () => {
    fetchData(); 
  };

  const handleOpenEditDialog = (lead: Lead) => {
    setLeadToEdit(lead);
    setIsEditLeadDialogOpen(true);
  };

  const handleOpenDeleteDialog = (lead: Lead) => {
    setLeadToDelete(lead);
    setIsDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!leadToDelete) return;
    setIsDeleting(true);
    try {
      await deleteLeadFromDB(leadToDelete.id);
      toast({ title: "Lead Deleted", description: `${leadToDelete.clientName} has been removed.` });
      setAllLeads(prevLeads => prevLeads.filter(l => l.id !== leadToDelete.id)); 
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete lead.", variant: "destructive" });
      fetchData(); 
    } finally {
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
      setLeadToDelete(null);
    }
  };

  const handleStatusChange = async (leadId: string, newStatus: LeadStatus) => {
    if (!currentUser) return;
    setUpdatingStatusLeadId(leadId);
    try {
      await updateLead(leadId, { status: newStatus }, currentUser.id);
      
      setAllLeads(prevLeads =>
        prevLeads.map(l =>
          l.id === leadId
            ? { ...l, status: newStatus }
            : l
        )
      );
      toast({ title: "Status Updated", description: `Lead status changed to ${newStatus}.` });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update status.", variant: "destructive" });
      fetchData(); 
    } finally {
      setUpdatingStatusLeadId(null);
    }
  };
  
  const getStatusBadgeColorClass = (status: Lead['status']) => {
    if (status === 'Deal Closed' || status === 'Customer') {
        return 'bg-green-600 hover:bg-green-600/90 text-white border-transparent';
    }
    if (status === 'Negotiation' || status === 'Contacted') {
        return 'bg-primary hover:bg-primary/90 text-primary-foreground border-transparent';
    }
    return '';
  }

  const handleMoveColumn = (index: number, direction: 'up' | 'down') => {
    setOrderedColumns(currentColumns => {
      const newOrderedColumns = [...currentColumns];
      const isFixed = (colKey: string) => colKey === 'select' || colKey === 'actions';
      
      // Find the actual index in orderedColumns based on the filtered visible columns index if needed,
      // but here we assume `index` refers to the index in `orderedColumns` directly from how it's called.
      const actualIndex = orderedColumns.findIndex(c => c.key === currentColumns[index].key);
      if (isFixed(orderedColumns[actualIndex].key)) return newOrderedColumns;


      let targetIndex = direction === 'up' ? actualIndex - 1 : actualIndex + 1;
      
      // Skip over fixed columns when moving
      while(targetIndex >= 0 && targetIndex < newOrderedColumns.length && isFixed(newOrderedColumns[targetIndex].key)) {
        targetIndex = direction === 'up' ? targetIndex - 1 : targetIndex + 1;
      }

      if (targetIndex < 0 || targetIndex >= newOrderedColumns.length || isFixed(newOrderedColumns[targetIndex].key)) {
         // If target is out of bounds or fixed, don't move
        return newOrderedColumns;
      }
      
      const temp = newOrderedColumns[actualIndex];
      newOrderedColumns[actualIndex] = newOrderedColumns[targetIndex];
      newOrderedColumns[targetIndex] = temp;
      return newOrderedColumns;
    });
  };

  const handleSelectLead = (leadId: string, checked: boolean) => {
    setSelectedLeadIds(prev => 
      checked ? [...prev, leadId] : prev.filter(id => id !== leadId)
    );
  };

  const handleSelectAllLeadsForTab = (checked: boolean, leadsInTab: Lead[]) => {
    if (checked) {
      const newSelectedIds = Array.from(new Set([...selectedLeadIds, ...leadsInTab.map(lead => lead.id)]));
      setSelectedLeadIds(newSelectedIds);
    } else {
      const idsInTabSet = new Set(leadsInTab.map(lead => lead.id));
      setSelectedLeadIds(selectedLeadIds.filter(id => !idsInTabSet.has(id)));
    }
  };

  const handleOpenBulkDeleteDialog = () => {
    if (selectedLeadIds.length === 0) {
      toast({ title: "No Leads Selected", description: "Please select leads to delete.", variant: "destructive"});
      return;
    }
    setIsBulkDeleteConfirmOpen(true);
  };

  const handleConfirmBulkDelete = async () => {
    setIsBulkDeleting(true);
    try {
      await deleteMultipleLeadsFromDB(selectedLeadIds);
      toast({ title: "Leads Deleted", description: `${selectedLeadIds.length} lead(s) have been removed.`});
      setAllLeads(prevLeads => prevLeads.filter(l => !selectedLeadIds.includes(l.id)));
      setSelectedLeadIds([]);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete selected leads.", variant: "destructive"});
      fetchData();
    } finally {
      setIsBulkDeleting(false);
      setIsBulkDeleteConfirmOpen(false);
    }
  };

  const handleBulkStatusUpdate = async (newStatus: LeadStatus) => {
    if (selectedLeadIds.length === 0) {
      toast({ title: "No Leads Selected", description: "Please select leads to update status.", variant: "destructive"});
      return;
    }
    if (!currentUser) return;

    setIsBulkUpdatingStatus(true);
    try {
      await updateMultipleLeadsStatus(selectedLeadIds, newStatus, currentUser.id);
      toast({ title: "Status Updated", description: `${selectedLeadIds.length} lead(s) status updated to ${newStatus}.`});
      
      // Optimistically update local state
      setAllLeads(prevLeads => 
        prevLeads.map(lead => 
          selectedLeadIds.includes(lead.id) ? { ...lead, status: newStatus } : lead
        )
      );
      setSelectedLeadIds([]);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update status for selected leads.", variant: "destructive"});
      fetchData(); // Re-fetch on error to ensure consistency
    } finally {
      setIsBulkUpdatingStatus(false);
    }
  };


  const activeLeadStatuses: LeadStatus[] = ['Lead', 'Contacted', 'In Discussion', 'Negotiation', 'Deal Closed'];
  const customerStatuses: LeadStatus[] = ['Customer'];
  const droppedStatuses: LeadStatus[] = ['Dropped'];

  const filteredLeadsForTabs = {
    activeLeads: allLeads.filter(lead => activeLeadStatuses.includes(lead.status)),
    customers: allLeads.filter(lead => customerStatuses.includes(lead.status)),
    dropped: allLeads.filter(lead => droppedStatuses.includes(lead.status)),
  };
  
  const renderCellContent = (lead: Lead, columnKey: ColumnConfig['key'], leadIndex: number, currentTabKey: TabValue) => {
    switch (columnKey) {
      case 'select':
        return (
          <Checkbox
            checked={selectedLeadIds.includes(lead.id)}
            onCheckedChange={(checked) => handleSelectLead(lead.id, !!checked)}
            aria-label={`Select lead ${lead.clientName}`}
          />
        );
      case 'leadIndex':
        let prefix = 'L-';
        if (currentTabKey === 'customers') prefix = 'C-';
        else if (currentTabKey === 'dropped') prefix = 'D-';
        return <span className="font-mono text-xs truncate" title={lead.id}>{prefix}{leadIndex + 1}</span>;
      case 'clientName':
        return <span className="font-medium">{lead.clientName}</span>;
      case 'companyName':
        return lead.companyName || '-';
      case 'roleDesignation':
        return lead.roleDesignation || '-';
      case 'email':
        return lead.email || '-';
      case 'phone':
        return lead.phone || '-';
      case 'country':
        return lead.country || '-';
      case 'status':
        return (
          <Select
            value={lead.status}
            onValueChange={(newStatus) => handleStatusChange(lead.id, newStatus as LeadStatus)}
            disabled={updatingStatusLeadId === lead.id}
          >
            <SelectTrigger className="w-[160px] h-8 text-xs">
              {updatingStatusLeadId === lead.id && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
              <SelectValue placeholder="Set status" />
            </SelectTrigger>
            <SelectContent>
              {LEAD_STATUSES.map(statusVal => (
                <SelectItem key={statusVal} value={statusVal} className="text-xs">
                  {statusVal}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      case 'lastContactDate':
        const contactUser = lead.lastContactBy ? allSystemUsers.find(u => u.id === lead.lastContactBy) : null;
        return (
          <div className="flex items-center space-x-2">
            {contactUser && (
              <Avatar className="h-6 w-6">
                <AvatarImage src={contactUser.avatarUrl || undefined} alt={contactUser.name || 'User'} data-ai-hint={contactUser.dataAiHint || 'person'} />
                <AvatarFallback>{contactUser.name ? contactUser.name.charAt(0).toUpperCase() : 'U'}</AvatarFallback>
              </Avatar>
            )}
            <div className="flex flex-col">
                <span>
                    {lead.lastContactDate ? format(new Date(lead.lastContactDate), "PP") : '-'}
                </span>
                {contactUser && (
                    <span className="text-xs text-muted-foreground">
                        by {currentUser?.id === contactUser.id ? 'You' : contactUser.name}
                    </span>
                )}
            </div>
          </div>
        );
      case 'createdAt':
        return format(new Date(lead.createdAt), "PP pp");
      case 'address':
        return <span className="max-w-[150px] truncate" title={lead.address || undefined}>{lead.address || '-'}</span>;
      case 'notes':
        return <span className="max-w-[150px] truncate" title={lead.notes || undefined}>{lead.notes || '-'}</span>;
      default:
        return '-';
    }
  };

  const displayedColumns = orderedColumns.filter(col => visibleColumns[col.key] || col.alwaysVisible);

  const renderTableForTab = (leadsForTab: Lead[], tabKey: TabValue) => {
    const isAllSelectedForTab = leadsForTab.length > 0 && leadsForTab.every(lead => selectedLeadIds.includes(lead.id));
    const isSomeSelectedForTab = leadsForTab.length > 0 && leadsForTab.some(lead => selectedLeadIds.includes(lead.id)) && !isAllSelectedForTab;

    return (
      <Card>
        <CardContent className="pt-6">
          {leadsForTab.length === 0 && !isLoadingLeads && !isLoadingUsers ? (
            <div className="text-center py-10 text-muted-foreground">
              <p>No leads found in this category.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {displayedColumns.map(colConfig => (
                      <TableHead key={colConfig.key} className="whitespace-nowrap">
                        {colConfig.key === 'select' ? (
                          <Checkbox
                            checked={isAllSelectedForTab}
                            onCheckedChange={(checked) => handleSelectAllLeadsForTab(!!checked, leadsForTab)}
                            aria-label={`Select all ${tabKey}`}
                            indeterminate={isSomeSelectedForTab ? true : undefined}
                          />
                        ) : colConfig.label}
                      </TableHead>
                    ))}
                    <TableHead className="text-right whitespace-nowrap">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leadsForTab.map((lead, leadIndex) => (
                    <TableRow key={lead.id} data-state={selectedLeadIds.includes(lead.id) ? "selected" : ""}>
                      {displayedColumns.map(colConfig => (
                        <TableCell key={`${lead.id}-${colConfig.key}`}>
                          {renderCellContent(lead, colConfig.key, leadIndex, tabKey)}
                        </TableCell>
                      ))}
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => handleOpenEditDialog(lead)} title="Edit Lead">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleOpenDeleteDialog(lead)} title="Delete Lead" className="text-destructive hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  const isLoading = isLoadingLeads || isLoadingUsers;

  if (isLoading) {
    return (
      <div className="container mx-auto py-8">
        <div className="flex items-center justify-center min-h-[calc(100vh-12rem)]">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="container mx-auto py-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <Briefcase className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">CRM - Leads & Customers</h1>
          </div>
          <div className="flex items-center gap-2">
            {selectedLeadIds.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline">
                    Actions ({selectedLeadIds.length}) <ChevronDown className="ml-2 h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleOpenBulkDeleteDialog} className="text-destructive focus:text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" /> Delete Selected
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <CheckSquare className="mr-2 h-4 w-4" /> Change Status
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                       <DropdownMenuSubContent>
                          <DropdownMenuLabel>Set new status</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          {LEAD_STATUSES.map((status) => (
                            <DropdownMenuItem key={status} onSelect={() => handleBulkStatusUpdate(status)} disabled={isBulkUpdatingStatus}>
                              {isBulkUpdatingStatus && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
                              {status}
                            </DropdownMenuItem>
                          ))}
                       </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                  </DropdownMenuSub>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <ListFilter className="mr-2 h-4 w-4" /> Columns <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Toggle & Order Columns</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {orderedColumns.filter(col => !col.alwaysVisible && !col.isAction).map((column, index) => (
                  <DropdownMenuItem key={column.key} onSelect={(e) => e.preventDefault()} className="focus:bg-transparent p-1">
                    <div className="flex items-center justify-between w-full gap-1">
                      <div className="flex items-center flex-grow">
                        <Checkbox
                          id={`col-toggle-${column.key}`}
                          checked={visibleColumns[column.key]}
                          onCheckedChange={(checked) =>
                            setVisibleColumns((prev) => ({ ...prev, [column.key]: !!checked }))
                          }
                          className="mr-2 ml-1"
                        />
                        <Label htmlFor={`col-toggle-${column.key}`} className="text-sm font-normal cursor-pointer flex-grow truncate" title={column.label}>
                          {column.label}
                        </Label>
                      </div>
                      <div className="flex items-center space-x-0.5 shrink-0">
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleMoveColumn(orderedColumns.findIndex(c => c.key === column.key), 'up')} disabled={index === 0 || orderedColumns.filter(c => !c.alwaysVisible && !c.isAction)[0].key === column.key} title="Move up">
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleMoveColumn(orderedColumns.findIndex(c => c.key === column.key), 'down')} disabled={index === orderedColumns.filter(c => !c.alwaysVisible && !c.isAction).length - 1 || orderedColumns.filter(c => !c.alwaysVisible && !c.isAction)[orderedColumns.filter(c => !c.alwaysVisible && !c.isAction).length - 1].key === column.key} title="Move down">
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="default" onClick={() => setIsAddLeadDialogOpen(true)}>
              <PlusCircle className="mr-2 h-4 w-4" /> Add New Lead
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as TabValue)} className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-4">
            <TabsTrigger value="activeLeads">Leads ({filteredLeadsForTabs.activeLeads.length})</TabsTrigger>
            <TabsTrigger value="customers">Customers ({filteredLeadsForTabs.customers.length})</TabsTrigger>
            <TabsTrigger value="dropped">Dropped ({filteredLeadsForTabs.dropped.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="activeLeads">
            {renderTableForTab(filteredLeadsForTabs.activeLeads, "activeLeads")}
          </TabsContent>
          <TabsContent value="customers">
            {renderTableForTab(filteredLeadsForTabs.customers, "customers")}
          </TabsContent>
          <TabsContent value="dropped">
            {renderTableForTab(filteredLeadsForTabs.dropped, "dropped")}
          </TabsContent>
        </Tabs>

      </div>

      {currentUser && (
        <AddLeadDialog
          isOpen={isAddLeadDialogOpen}
          onClose={() => setIsAddLeadDialogOpen(false)}
          onLeadAdded={handleLeadAddedOrUpdated}
          currentUser={currentUser}
        />
      )}

      {leadToEdit && currentUser && (
        <EditLeadDialog
          isOpen={isEditLeadDialogOpen}
          onClose={() => { setIsEditLeadDialogOpen(false); setLeadToEdit(null); }}
          onLeadUpdated={handleLeadAddedOrUpdated}
          lead={leadToEdit}
          currentUser={currentUser}
        />
      )}

      {leadToDelete && (
        <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This action will permanently delete the lead <span className="font-semibold">{leadToDelete.clientName}</span>.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setLeadToDelete(null)} disabled={isDeleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete Lead
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      <AlertDialog open={isBulkDeleteConfirmOpen} onOpenChange={setIsBulkDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Selected Leads?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {selectedLeadIds.length} selected lead(s)? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setIsBulkDeleteConfirmOpen(false)} disabled={isBulkDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmBulkDelete} disabled={isBulkDeleting} className="bg-destructive hover:bg-destructive/90">
              {isBulkDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete Selected Leads
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

    