
import type { User, Group, Project, Task, ProjectColumn, Announcement, UserNotification, GroupMemberAccess, TaskComment, Lead, LeadStatus, LeadComment, ProjectDocument, SiteSettings } from '@/types';
import { db } from '@/lib/firebase';
import { ref as dbRef, get, set, update, remove, child, push, serverTimestamp, query, orderByChild, equalTo, type Unsubscribe, off, increment } from 'firebase/database';

const CEO_EMAIL = "ceo@saraswate.com";
export const SARASWATE_PROJECTS_GROUP_NAME = "Saraswate Projects"; 

export const DEFAULT_PROJECT_COLUMNS: ProjectColumn[] = [
  { id: 'col_todo', name: 'To Do', order: 0 },
  { id: 'col_inprogress', name: 'In Progress', order: 1 },
  { id: 'col_completed', name: 'Completed', order: 2 }
];

export const DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS: Project['docCategoryAccess'] = {
  'proposal': ['CGO'],
  'client_meetings': ['CGO', 'CTO'],
  'dev_meetings': ['CGO', 'CTO', 'Developer', 'CRM Manager'],
  'testing': ['CGO', 'CTO', 'Developer', 'CRM Manager'],
  'closure': ['CGO'],
  // 'invoices' is CEO only by UI logic
};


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
  } catch (error) {
    console.error(`Failed to send notification to user ${userId}:`, error);
  }
};

// --- User Management Functions ---

export const getUsers = async (): Promise<User[]> => {
  try {
    const usersSnapshot = await get(dbRef(db, 'users'));
    if (usersSnapshot.exists()) {
      const usersData = usersSnapshot.val();
      return Object.keys(usersData).map(key => ({
        id: key,
        ...usersData[key],
        roles: usersData[key].roles || [], // Ensure roles is always an array
      } as User));
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching users:", error);
    if (error.code === 'PERMISSION_DENIED') {
       console.error("Permission denied while fetching users. Ensure database rules allow access.");
    }
    // For critical data like all users, re-throw to be caught by UI if necessary
    // or return empty if the UI can gracefully handle no users.
    // For now, let's re-throw if permission denied, otherwise return empty.
    if (error.code === 'PERMISSION_DENIED') throw error;
    return [];
  }
};

export const getUserById = async (userId?: string): Promise<User | undefined> => {
  if (!userId || userId === "unassigned") return undefined;
  try {
    const userSnapshot = await get(dbRef(db, `users/${userId}`));
    if (userSnapshot.exists()) {
      const userData = userSnapshot.val();
      return { id: userId, ...userData, roles: userData.roles || [] } as User;
    }
  } catch (error: any) {
    console.error(`Error fetching user ${userId}:`, error);
     if (error.code === 'PERMISSION_DENIED') {
       console.error(`Permission denied fetching user ${userId}.`);
    }
    // Do not throw here, let UI handle undefined user gracefully for enrichment
  }
  return undefined;
};

export const updateUserRoles = async (userId: string, newRolesArray: User['roles']): Promise<User | undefined> => {
  const userToUpdateRef = dbRef(db, `users/${userId}`);
  try {
    const snapshot = await get(userToUpdateRef);

    if (!snapshot.exists()) {
      throw new Error("User not found.");
    }
    
    const rolesToStore = (newRolesArray && newRolesArray.length > 0) ? newRolesArray : null;
    await update(userToUpdateRef, { roles: rolesToStore });

    const updatedUserSnapshot = await get(userToUpdateRef);
    if (updatedUserSnapshot.exists()) {
        const updatedData = updatedUserSnapshot.val();
        return { id: userId, ...updatedData, roles: updatedData.roles || [] } as User;
    }
  } catch (error: any) {
    console.error(`Error updating roles for user ${userId}:`, error);
    throw error;
  }
  return undefined;
};

export const adminUpdateUser = async (adminUser: User, targetUserId: string, newName: string): Promise<User | undefined> => {
  if (adminUser.email !== CEO_EMAIL && !(adminUser.roles || []).includes('CEO')) {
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
      const updatedData = updatedSnapshot.val();
      return { id: targetUserId, ...updatedData, roles: updatedData.roles || [] } as User;
    }
  } catch (error: any) {
    console.error(`Error admin updating user ${targetUserId}:`, error);
    throw error;
  }
  return undefined;
};

export const deleteUser = async (adminUser: User, targetUserId: string): Promise<boolean> => {
  if (adminUser.email !== CEO_EMAIL && !(adminUser.roles || []).includes('CEO')) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }

  const targetUserRef = dbRef(db, `users/${targetUserId}`);
  try {
    const snapshot = await get(targetUserRef);
    if (!snapshot.exists()) {
      throw new Error("User not found.");
    }
    const targetUser = { id: targetUserId, ...snapshot.val() } as User;

    // It's safer to prevent deletion of the primary CEO account via this UI function.
    // This can be managed directly in Firebase console if truly needed.
    if (targetUser.email === CEO_EMAIL) {
      throw new Error("Primary CEO account (identified by email) cannot be deleted from here.");
    }

    // Prepare updates for RTDB to unassign tasks, remove from groups/projects, then delete user
    const updates: Record<string, any> = {};
    
    // Find and unassign tasks
    const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('assignedTo'), equalTo(targetUserId));
    const tasksSnapshot = await get(tasksQuery);
    if (tasksSnapshot.exists()) {
      tasksSnapshot.forEach(childSnapshot => {
        updates[`/tasks/${childSnapshot.key}/assignedTo`] = null; // Set to null to unassign
      });
    }
    
    // Remove user from groups
    const groupsSnapshot = await get(dbRef(db, 'groups'));
    if (groupsSnapshot.exists()) {
        groupsSnapshot.forEach(groupSnapshot => {
            const group = groupSnapshot.val() as Group;
            if (group.members && group.members.includes(targetUserId)) {
                const updatedMembers = group.members.filter(memberId => memberId !== targetUserId);
                updates[`/groups/${groupSnapshot.key}/members`] = updatedMembers.length > 0 ? updatedMembers : null;
            }
        });
    }

    // Remove user from projects
    const projectsSnapshot = await get(dbRef(db, 'projects'));
    if (projectsSnapshot.exists()) {
        projectsSnapshot.forEach(projectSnapshot => {
            const project = projectSnapshot.val() as Project;
            if (project.members && project.members.includes(targetUserId)) {
                const updatedMembers = project.members.filter(memberId => memberId !== targetUserId);
                updates[`/projects/${projectSnapshot.key}/members`] = updatedMembers.length > 0 ? updatedMembers : null;
            }
        });
    }
    
    // Finally, mark the user node for deletion
    updates[`/users/${targetUserId}`] = null; 

    // Apply all updates
    await update(dbRef(db), updates);
    return true;
  } catch (error: any) {
    console.error(`Error deleting user ${targetUserId}:`, error);
    throw error;
  }
};

// --- Group Management Functions ---
export const getGroups = async (currentUser: User | null): Promise<Group[]> => {
  try {
    const groupsSnapshot = await get(dbRef(db, 'groups'));
    if (groupsSnapshot.exists()) {
      const groupsData = groupsSnapshot.val();
      const allGroups = Object.keys(groupsData).map(key => ({
        id: key,
        ...groupsData[key],
        memberAccess: groupsData[key].memberAccess || 'all', 
        members: groupsData[key].members || [],
      } as Group));

      if (!currentUser || currentUser.email === CEO_EMAIL || (currentUser.roles || []).includes('CEO') ) {
        return allGroups.sort((a, b) => a.name.localeCompare(b.name));
      }
      
      return allGroups.filter(group => {
        if (group.memberAccess === 'all') return true; 
        if (group.memberAccess === 'only_me') return group.createdBy === currentUser.id;
        if (group.memberAccess === 'selected') {
            if (group.createdBy === currentUser.id) return true; // Creator always has access
            return Array.isArray(group.members) && group.members.includes(currentUser.id);
        }
        return false; // Default to no access if memberAccess is undefined or unexpected
      }).sort((a, b) => a.name.localeCompare(b.name));
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching groups:", error);
    if (error.code === 'PERMISSION_DENIED') {
        console.error("Permission denied while fetching groups.");
    }
    throw error;
  }
};

export const getGroupById = async (groupId: string): Promise<Group | undefined> => {
  try {
    const groupSnapshot = await get(dbRef(db, `groups/${groupId}`));
    if (groupSnapshot.exists()) {
      const groupData = groupSnapshot.val();
      return { 
        id: groupId, 
        ...groupData,
        memberAccess: groupData.memberAccess || 'all',
        members: groupData.members || [],
      } as Group;
    }
    return undefined;
  } catch (error: any) {
    console.error(`Error fetching group ${groupId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error(`Permission denied fetching group ${groupId}.`);
    }
    throw error;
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

  let membersToStore: string[] | null = null; // Use null for empty or 'all' access

  if (memberAccess === 'selected') {
    membersToStore = selectedMemberIds && selectedMemberIds.length > 0 ? [...new Set([...selectedMemberIds, creatorUserId])] : [creatorUserId];
  } else if (memberAccess === 'only_me') {
    membersToStore = [creatorUserId];
  } else if (memberAccess === 'all') {
    membersToStore = null; // Explicitly null for 'all' or if no members selected
  }


  const newGroupData: Omit<Group, 'id'> = {
    name: groupName,
    description: description || "",
    createdBy: creatorUserId,
    memberAccess: memberAccess,
    members: membersToStore === null ? undefined : membersToStore, // Store as undefined if null
  };
  try {
    await set(newGroupRef, newGroupData);
    return { id: newGroupId, ...newGroupData, members: membersToStore || [] }; // Return empty array for context if membersToStore is null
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

    if (currentUser.email !== CEO_EMAIL && !(currentUser.roles || []).includes('CEO')) {
      throw new Error("Unauthorized: Only CEO can edit groups.");
    }

    const updates: Partial<Omit<Group, 'id' | 'createdBy'>> = {
      name: newName,
      description: newDescription || ""
    };

    if (newMemberAccess) {
      updates.memberAccess = newMemberAccess;
      let membersToStore: string[] | null = null; 
      if (newMemberAccess === 'selected') {
        membersToStore = newSelectedMemberIds && newSelectedMemberIds.length > 0 ? [...newSelectedMemberIds] : [];
        if (groupData.createdBy && !membersToStore.includes(groupData.createdBy)) {
            membersToStore.push(groupData.createdBy); 
        }
        membersToStore = membersToStore.length > 0 ? [...new Set(membersToStore)] : null;
      } else if (newMemberAccess === 'only_me' && groupData.createdBy) {
        membersToStore = [groupData.createdBy];
      } else if (newMemberAccess === 'all') {
        membersToStore = null; 
      }
      updates.members = membersToStore === null ? null : (membersToStore.length > 0 ? membersToStore : null); // Store null to remove field
    }


    await update(groupRef, updates);
    
    const updatedSnapshot = await get(groupRef);
    if (updatedSnapshot.exists()) {
      const data = updatedSnapshot.val();
      return { 
        id: groupId, 
        ...data,
        members: data.members || [], 
      } as Group;
    }
  } catch (error: any)
{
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

     if (currentUser.email !== CEO_EMAIL && !(currentUser.roles || []).includes('CEO')) {
      throw new Error("Unauthorized: Only CEO can delete groups.");
    }

    // Find projects associated with this group
    const projectsInGroupSnapshot = await get(query(dbRef(db, 'projects'), orderByChild('groupId'), equalTo(groupId)));
    const updates: Record<string, any> = {};
    
    if (projectsInGroupSnapshot.exists()) {
      const projectsData = projectsInGroupSnapshot.val();
      const projectDeletionPromises: Promise<void>[] = [];

      Object.keys(projectsData).forEach(projectId => {
        // Mark project for deletion
        updates[`/projects/${projectId}`] = null; 
        // Mark project documents for deletion
        updates[`/project_documents/${projectId}`] = null;

        // Find and mark tasks for deletion for this project
        const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(projectId));
        projectDeletionPromises.push(
          get(tasksQuery).then(tasksSnapshot => {
            if (tasksSnapshot.exists()) {
                tasksSnapshot.forEach(taskSnapshot => {
                    updates[`/tasks/${taskSnapshot.key}`] = null;
                    updates[`/task_comments/${taskSnapshot.key}`] = null; // Also delete comments for these tasks
                });
            }
          })
        );
      });
      await Promise.all(projectDeletionPromises); // Wait for all task queries to complete
    }

    // Finally, mark the group for deletion
    updates[`/groups/${groupId}`] = null; 

    // Apply all batched deletions
    await update(dbRef(db), updates); 

    return true;
  } catch (error: any) {
    console.error(`Error deleting group ${groupId}:`, error);
    throw error;
  }
};

// --- Project Management Functions ---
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
        docCategoryAccess: projectsData[key].docCategoryAccess || DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS,
        createdAt: projectsData[key].createdAt || 0,
        dueDate: projectsData[key].dueDate || null,
      } as Project));
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching all projects:", error);
    if (error.code === 'PERMISSION_DENIED') {
        console.error("Permission denied while fetching all projects.");
    }
    // For critical data like all projects, re-throw.
    throw error;
  }
};

export const getProjectById = async (projectId: string): Promise<Project | undefined> => {
  try {
    const projectSnapshot = await get(dbRef(db, `projects/${projectId}`));
    if (projectSnapshot.exists()) {
      let projectData = projectSnapshot.val();
      // Ensure project has columns, applying defaults if necessary (but don't save back here, ProjectPage handles it)
      const columns = projectData.columns && projectData.columns.length > 0 ? projectData.columns : DEFAULT_PROJECT_COLUMNS;
      const docAccess = projectData.docCategoryAccess && Object.keys(projectData.docCategoryAccess).length > 0 
                        ? projectData.docCategoryAccess 
                        : DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS;

      return {
        id: projectId,
        ...projectData,
        members: projectData.members || [],
        columns: columns, 
        docCategoryAccess: docAccess,
        createdAt: projectData.createdAt || 0,
        dueDate: projectData.dueDate || null,
      } as Project;
    }
    return undefined;
  } catch (error: any) {
    console.error(`Error fetching project ${projectId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error(`Permission denied fetching project ${projectId}.`);
    }
    // Re-throw to allow UI to handle it, e.g., show "Project not found"
    throw error;
  }
};

export const addProject = async (
  projectName: string,
  groupId: string,
  description: string | undefined,
  initialMembers: string[],
  creatorUserId: string,
  creatorRoles?: User['roles'],
  dueDate?: string | null,
): Promise<Project> => {
  const projectsRef = dbRef(db, 'projects');
  const newProjectRef = push(projectsRef);
  const newProjectId = newProjectRef.key;
  if (!newProjectId) throw new Error("Failed to generate project ID");

  let finalMembers = new Set<string>(initialMembers);
  finalMembers.add(creatorUserId); 

  if ((creatorRoles || []).includes('CTO')) {
    try {
      const allUsers = await getUsers();
      const ceo = allUsers.find(u => u.email === CEO_EMAIL || (u.roles || []).includes('CEO'));
      const cgoUsers = allUsers.filter(u => (u.roles || []).includes('CGO'));
      if (ceo) finalMembers.add(ceo.id);
      cgoUsers.forEach(cgo => finalMembers.add(cgo.id));
    } catch (e) {
      // If getUsers fails (e.g., permission issue for CTO), log but continue
      console.error("Error fetching users to auto-add CEO/CGO to CTO project:", e);
    }
  }

  const newProjectData: Omit<Project, 'id'> & { createdAt: object } = {
    name: projectName,
    groupId,
    description: description || "",
    members: Array.from(finalMembers),
    columns: DEFAULT_PROJECT_COLUMNS,
    createdBy: creatorUserId,
    docCategoryAccess: DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS,
    createdAt: serverTimestamp(),
    dueDate: dueDate || null,
  };
  try {
    await set(newProjectRef, newProjectData);
    const projectSnapshot = await get(newProjectRef); // Fetch to get server timestamp
    if (projectSnapshot.exists()) {
        const savedProjectData = projectSnapshot.val();
        const finalProject = { id: newProjectId, ...savedProjectData } as Project;

        // Send notifications to newly added members (excluding creator)
        for (const memberId of finalMembers) {
          if (memberId !== creatorUserId) {
            sendUserNotification(memberId, {
              type: 'project_assignment',
              title: "Added to Project",
              messageSnippet: `You have been added to project: ${projectName}`,
              entityId: newProjectId,
              entityName: projectName,
              navigateTo: `/projects/${newProjectId}`,
            }).catch(console.error); // Log notification error but don't fail project creation
          }
        }
        return finalProject;
    }
    throw new Error("Failed to confirm project creation.");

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
  newColumns?: ProjectColumn[],
  newDocCategoryAccess?: Record<string, string[]>,
  newDueDate?: string | null,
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
    if (currentUser.email === CEO_EMAIL || (currentUser.roles || []).includes('CEO')) {
      canEdit = true;
    } else if ((currentUser.roles || []).includes('CTO')) {
       if (parentGroup && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME) {
         canEdit = true;
       } else if (projectData.createdBy === currentUser.id) { // CTO can edit projects they created
         canEdit = true;
       }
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
      // If editor is CTO and it's a Saraswate Project or their own project, ensure CEO/CGO are preserved if they were there.
      if ((currentUser.roles || []).includes('CTO') && (parentGroup?.name === SARASWATE_PROJECTS_GROUP_NAME || projectData.createdBy === currentUser.id)) {
        finalNewMembers.add(currentUser.id); // Ensure CTO (editor) is a member
        try {
            const allUsers = await getUsers(); // Might fail if CTO has no permission for /users
            const ceo = allUsers.find(u => u.email === CEO_EMAIL || (u.roles || []).includes('CEO'));
            const cgoUsers = allUsers.filter(u => (u.roles || []).includes('CGO'));
            // Only re-add CEO/CGO if they were part of the original members (auto-added or explicitly)
            if (ceo && projectData.members?.includes(ceo.id)) finalNewMembers.add(ceo.id); 
            cgoUsers.forEach(cgo => {
              if (projectData.members?.includes(cgo.id)) finalNewMembers.add(cgo.id); 
            });
        } catch (e) {
            console.error("Error fetching users to ensure CEO/CGO in CTO edited project:", e);
        }
      }
      updates.members = Array.from(finalNewMembers);

      // Notify newly added members (excluding the current editor)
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
        }).catch(console.error);
      }
    }

    if (newColumns !== undefined) {
      updates.columns = newColumns;
    }

    // Only CEO can change document category access settings
    if (newDocCategoryAccess !== undefined && (currentUser.email === CEO_EMAIL || (currentUser.roles || []).includes('CEO'))) { 
      updates.docCategoryAccess = newDocCategoryAccess;
    }
    
    if (newDueDate !== undefined) { // Allows clearing the due date by passing null
        updates.dueDate = newDueDate;
    }

    await update(projectRef, updates);

    // Fetch and return the updated project
    const updatedSnapshot = await get(projectRef);
    if (updatedSnapshot.exists()) {
      const updatedProjectData = updatedSnapshot.val();
      return {
          id: projectId,
          ...updatedProjectData,
          members: updatedProjectData.members || [],
          columns: updatedProjectData.columns || DEFAULT_PROJECT_COLUMNS,
          docCategoryAccess: updatedProjectData.docCategoryAccess || DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS,
          createdAt: updatedProjectData.createdAt || 0,
          dueDate: updatedProjectData.dueDate || null,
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
    if (currentUser.email === CEO_EMAIL || (currentUser.roles || []).includes('CEO')) {
      canDelete = true;
    } else if ((currentUser.roles || []).includes('CTO')) {
      if (parentGroup && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME) {
          canDelete = true;
      } else if (projectData.createdBy === currentUser.id) { // CTO can delete projects they created
          canDelete = true;
      }
    }
    if (!canDelete) {
        throw new Error("Unauthorized: You do not have permission to delete this project.");
    }

    const updates: Record<string, any> = {};
    // Mark project for deletion
    updates[`/projects/${projectId}`] = null;
    // Mark project documents for deletion
    updates[`/project_documents/${projectId}`] = null; 

    // Find and mark tasks for deletion for this project
    const tasksSnapshot = await get(query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(projectId)));
    if (tasksSnapshot.exists()) {
      tasksSnapshot.forEach(taskChild => {
        updates[`/tasks/${taskChild.key}`] = null;
        updates[`/task_comments/${taskChild.key}`] = null; // Also delete comments for these tasks
      });
    }

    // Apply all batched deletions
    await update(dbRef(db), updates);

    return true;
  } catch (error: any) {
    console.error(`Error deleting project ${projectId}:`, error);
    throw error;
  }
};

// --- Task Management ---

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
        const sortedColumns = projectData.columns && projectData.columns.length > 0 
            ? [...projectData.columns].sort((a,b) => a.order - b.order) 
            : DEFAULT_PROJECT_COLUMNS;
        effectiveColumnId = sortedColumns.length > 0 ? sortedColumns[0].id : DEFAULT_PROJECT_COLUMNS[0].id;
      } else {
        // Fallback if project data not found (should ideally not happen if project exists)
        effectiveColumnId = DEFAULT_PROJECT_COLUMNS[0].id;
      }
    } catch (projectError) {
        console.error("Error fetching project to determine default column for new task:", projectError);
        effectiveColumnId = DEFAULT_PROJECT_COLUMNS[0].id; // Fallback
    }
  }

  const newTaskData: Omit<Task, 'id' | 'createdAt'> & { createdAt: object } = {
    title,
    projectId,
    description: description || "",
    assignedTo: (assignedTo && assignedTo !== "unassigned") ? assignedTo : null, // Save null if unassigned
    columnId: effectiveColumnId!,
    dueDate: dueDate || null, // Save null if no due date
    createdAt: serverTimestamp(),
    commentCount: 0,
  };
  try {
    await set(newTaskRef, newTaskData);
    const taskSnapshot = await get(newTaskRef); // Fetch to get server timestamp
    if(taskSnapshot.exists()){
        const savedTaskData = taskSnapshot.val();
        const finalTask = { id: newTaskId, ...savedTaskData } as Task;

        // Send notification if assigned
        if (finalTask.assignedTo && finalTask.assignedTo !== "unassigned") {
          sendUserNotification(finalTask.assignedTo, {
            type: 'task_assignment',
            title: "New Task Assigned",
            messageSnippet: `Task '${finalTask.title}' has been assigned to you.`,
            entityId: finalTask.id,
            entityName: finalTask.title,
            navigateTo: `/projects/${finalTask.projectId}`,
          }).catch(console.error);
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
    // Ensure 'assignedTo' is explicitly null if it's being unassigned
    if (updates.hasOwnProperty('assignedTo') && (updates.assignedTo === undefined || updates.assignedTo === 'unassigned')) {
        finalUpdates.assignedTo = null;
    }
    // Ensure 'dueDate' is explicitly null if it's being cleared
    if (updates.hasOwnProperty('dueDate') && updates.dueDate === undefined) {
        finalUpdates.dueDate = null;
    }


    await update(taskRef, finalUpdates);
    const updatedSnapshot = await get(taskRef); // Fetch the updated task
    if (updatedSnapshot.exists()) {
      const updatedTaskData = { id: taskId, ...updatedSnapshot.val() } as Task;

      // Send notification if assignee changes or if task details change for the current assignee
      if (finalUpdates.assignedTo && finalUpdates.assignedTo !== originalTaskData.assignedTo) {
        sendUserNotification(finalUpdates.assignedTo, {
          type: 'task_assignment',
          title: "Task Reassigned",
          messageSnippet: `Task '${updatedTaskData.title}' has been assigned to you.`,
          entityId: updatedTaskData.id,
          entityName: updatedTaskData.title,
          navigateTo: `/projects/${updatedTaskData.projectId}`,
        }).catch(console.error);
      }
      else if (updatedTaskData.assignedTo && ( // Check if there's an assignee
                 finalUpdates.title !== originalTaskData.title ||
                 finalUpdates.description !== originalTaskData.description ||
                 finalUpdates.dueDate !== originalTaskData.dueDate ||
                 finalUpdates.columnId !== originalTaskData.columnId
               )) {
        // Send update notification only if assigned and something meaningful changed
        sendUserNotification(updatedTaskData.assignedTo, {
          type: 'task_update',
          title: "Task Updated",
          messageSnippet: `Task '${updatedTaskData.title}' has been updated.`,
          entityId: updatedTaskData.id,
          entityName: updatedTaskData.title,
          navigateTo: `/projects/${updatedTaskData.projectId}`,
        }).catch(console.error);
      }

      return updatedTaskData;
    }
  } catch (error:any) {
    console.error(`Error updating task ${taskId}:`, error);
    throw error;
  }
  return undefined;
};

export const deleteTaskData = async (taskId: string): Promise<void> => {
  const taskRef = dbRef(db, `tasks/${taskId}`);
  const taskCommentsRef = dbRef(db, `task_comments/${taskId}`);
  try {
    // Use a multi-path update to delete both task and its comments atomically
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

    // Send notification if assigned and column changed
    if (originalTaskData.assignedTo && originalTaskData.columnId !== newColumnId) {
      sendUserNotification(originalTaskData.assignedTo, {
        type: 'task_update',
        title: "Task Status Changed",
        messageSnippet: `Task '${originalTaskData.title}' moved to a new column.`,
        entityId: taskId,
        entityName: originalTaskData.title,
        navigateTo: `/projects/${originalTaskData.projectId}`,
      }).catch(console.error);
    }
    return { id: taskId, columnId: newColumnId }; // Return minimal confirmation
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
        console.error(`Permission denied fetching task ${taskId}.`);
    }
    // Do not throw for simple gets if UI can handle undefined, but log
    return undefined;
  }
};

export const getTasksByProjectId = async (projectId: string): Promise<Task[]> => {
  const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(projectId));
  try {
    const snapshot = await get(tasksQuery);
    if (snapshot.exists()) {
      const tasksData = snapshot.val();
      return Object.keys(tasksData)
        .map(key => ({ id: key, ...tasksData[key] } as Task))
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); // Sort by oldest first for Kanban display
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching tasks for project ${projectId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error(`Permission denied fetching tasks for project ${projectId}.`);
    }
    // Re-throw to allow UI to handle, e.g., show error message
    throw error;
  }
};


export const getTasksByUserId = async (userId: string): Promise<Task[]> => {
  const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('assignedTo'), equalTo(userId));
  try {
    const snapshot = await get(tasksQuery);
    if (snapshot.exists()) {
      const tasksData = snapshot.val();
      return Object.keys(tasksData)
        .map(key => ({ id: key, ...tasksData[key] } as Task))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); // Newest first for "My Tasks"
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching tasks for user ${userId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error(`Permission denied fetching tasks for user ${userId}.`);
    }
    // Re-throw to allow UI to handle
    throw error;
  }
};


export const ensureProjectHasColumns = async (projectData: Project): Promise<Project> => {
  if (!projectData.columns || projectData.columns.length === 0) {
    const projectWithDefaultColumns = { ...projectData, columns: DEFAULT_PROJECT_COLUMNS };
    try {
      // Only update if columns are genuinely missing or empty
      await update(dbRef(db, `projects/${projectData.id}`), { columns: DEFAULT_PROJECT_COLUMNS });
      return projectWithDefaultColumns;
    } catch (error: any) {
      console.error(`Error ensuring project ${projectData.id} has columns:`, error);
      // Return the project data with in-memory default columns if RTDB update fails,
      // so the UI doesn't break, but log the error.
      return { ...projectData, columns: DEFAULT_PROJECT_COLUMNS }; 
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
    // Increment comment count on the task
    const taskRef = dbRef(db, `tasks/${taskId}/commentCount`);
    await set(taskRef, increment(1));

    // Fetch the saved comment to get the server timestamp
    const commentSnapshot = await get(newCommentRef);
    if (commentSnapshot.exists()) {
      return { id: newCommentId, ...commentSnapshot.val() } as TaskComment;
    }
    throw new Error("Failed to confirm comment creation in DB");
  } catch (error: any) {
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
      } as TaskComment)); // Already ordered by Firebase
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching comments for task ${taskId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error(`Permission denied fetching comments for task ${taskId}.`);
    }
    // Re-throw to allow UI to handle
    throw error;
  }
};

// --- Announcement and Notification Functions ---
export const addAnnouncement = async (
  ceoUser: User,
  message: string,
  targetType: 'all' | 'selected',
  selectedUserIds?: string[]
): Promise<void> => {
  if (ceoUser.email !== CEO_EMAIL && !(ceoUser.roles || []).includes('CEO')) {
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
    const allUsers = await getUsers(); // This might throw if CEO has no permission for /users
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
        navigateTo: '#', // Or a page to view all announcements
    });
  });

  await Promise.all(notificationPromises);
};

export const markUserNotificationAsRead = async (userId: string, notificationId: string): Promise<void> => {
  const notificationRef = dbRef(db, `user_notifications/${userId}/${notificationId}`);
  try {
    await update(notificationRef, { isRead: true });
  } catch (error: any) {
    console.error(`Error marking notification ${notificationId} as read for user ${userId}:`, error);
    throw error;
  }
};

export const dismissUserNotification = async (userId: string, notificationId: string): Promise<void> => {
  const notificationRef = dbRef(db, `user_notifications/${userId}/${notificationId}`);
  try {
    await remove(notificationRef);
  } catch (error: any) {
    console.error(`Error dismissing notification ${notificationId} for user ${userId}:`, error);
    throw error;
  }
};

export const dismissAllUserNotifications = async (userId: string): Promise<void> => {
  const userNotificationsPath = `user_notifications/${userId}`;
  try {
    const snapshot = await get(dbRef(db, userNotificationsPath));
    if (snapshot.exists()) {
        const updates: Record<string, null> = {};
        snapshot.forEach(childSnapshot => {
            // Ensure not to delete new_user_registration type if they are stored here
            // For now, assuming all notifications under user_notifications/{userId} are general ones
            if (childSnapshot.val().type !== 'new_user_registration') { 
                 updates[childSnapshot.key!] = null;
            }
        });
        if (Object.keys(updates).length > 0) {
            await update(dbRef(db, userNotificationsPath), updates);
        }
    }
  } catch (error: any) {
    console.error(`Error dismissing all general notifications for user ${userId}:`, error);
    throw error;
  }
};

export const dismissCeoNewUserRegistrationNotification = async (newUserId: string): Promise<void> => {
    // newUserId is the key for the notification under /notifications/ceo_new_users/
    const notificationRef = dbRef(db, `notifications/ceo_new_users/${newUserId}`);
    try {
        await remove(notificationRef);
    } catch (error: any) {
        console.error(`Error dismissing new user registration notification for ${newUserId}:`, error);
        throw error;
    }
};

export const dismissAllCeoNewUserRegistrationNotifications = async (): Promise<void> => {
    const notificationsPath = `notifications/ceo_new_users`;
    try {
        await remove(dbRef(db, notificationsPath));
    } catch (error: any) {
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

  const fullLeadData: Omit<Lead, 'id'> & { createdAt: object, commentCount?: number } = {
    ...leadData,
    projectIds: leadData.projectIds || [], // Ensure projectIds is an array
    createdAt: serverTimestamp(),
    commentCount: 0, // Initialize comment count
    lastContactBy: leadData.lastContactDate ? creatorId : null, // Set lastContactBy if date is provided
  };

  try {
    await set(newLeadRef, fullLeadData);
    const leadSnapshot = await get(newLeadRef); // Fetch to get server timestamp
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
          ...leadsData[key],
          projectIds: leadsData[key].projectIds || [], // Ensure projectIds is an array
        } as Lead))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); // Newest first
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching leads:", error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error("Permission denied while fetching leads.");
    }
    throw error;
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

    const finalUpdates: Partial<Omit<Lead, 'id' | 'createdAt'>> = { ...updates };

    // If lastContactDate is being updated, also update lastContactBy
    if (updates.hasOwnProperty('lastContactDate')) {
      if (updates.lastContactDate) { // If a new date is provided
        finalUpdates.lastContactBy = currentUserId;
      } else { // If lastContactDate is being cleared (set to null or removed)
        finalUpdates.lastContactBy = null;
      }
    }
    
    if (updates.hasOwnProperty('projectIds')) {
      finalUpdates.projectIds = Array.isArray(updates.projectIds) ? updates.projectIds : [];
    }


    await update(leadRef, finalUpdates);
    const updatedSnapshot = await get(leadRef); // Fetch the updated lead
    if (updatedSnapshot.exists()) {
      return { id: leadId, ...updatedSnapshot.val(), projectIds: updatedSnapshot.val().projectIds || [] } as Lead;
    }
  } catch (error:any) {
    console.error(`Error updating lead ${leadId}:`, error);
    throw error;
  }
  return undefined;
};

export const deleteLead = async (leadId: string): Promise<void> => {
  const updates: Record<string, null> = {};
  updates[`/crm/leads/${leadId}`] = null;
  updates[`/crm_lead_comments/${leadId}`] = null; // Also delete associated comments
  try {
    await update(dbRef(db), updates);
  } catch (error: any) {
    console.error(`Error deleting lead ${leadId} and its comments:`, error);
    throw error;
  }
};

export const deleteMultipleLeadsFromDB = async (leadIds: string[]): Promise<void> => {
  const updates: Record<string, null> = {};
  leadIds.forEach(id => {
    updates[`/crm/leads/${id}`] = null;
    updates[`/crm_lead_comments/${id}`] = null; // Also delete comments for these leads
  });
  try {
    await update(dbRef(db), updates);
  } catch (error: any) {
    console.error("Error deleting multiple leads and their comments:", error);
    throw error;
  }
};

export const updateMultipleLeadsStatus = async (
  leadIds: string[],
  newStatus: LeadStatus,
  currentUserId: string // Kept for future use, though not setting lastContactBy here
): Promise<void> => {
  const updates: Record<string, any> = {};
  leadIds.forEach(id => {
    updates[`/crm/leads/${id}/status`] = newStatus;
    // For bulk status updates, we are not automatically updating lastContactDate/By
    // This can be added if required, but it might be better handled explicitly by the user.
  });
  try {
    await update(dbRef(db), updates);
  } catch (error: any) {
    console.error("Error performing bulk status update for leads:", error);
    throw error;
  }
};

// --- CRM Lead Comments Functions ---
export const addLeadComment = async (
  leadId: string,
  userId: string,
  userName: string,
  userAvatarUrl: string | undefined | null,
  text: string
): Promise<LeadComment> => {
  const commentsRef = dbRef(db, `crm_lead_comments/${leadId}`);
  const newCommentRef = push(commentsRef);
  const newCommentId = newCommentRef.key;
  if (!newCommentId) throw new Error("Failed to generate lead comment ID");

  const newComment: Omit<LeadComment, 'id'> = {
    leadId,
    userId,
    userName,
    userAvatarUrl: userAvatarUrl || null,
    text,
    timestamp: serverTimestamp() as unknown as number,
  };

  try {
    await set(newCommentRef, newComment);
    
    // Increment comment count on the lead
    const leadCommentCountRef = dbRef(db, `crm/leads/${leadId}/commentCount`);
    await set(leadCommentCountRef, increment(1));

    // Update last contact date and by on the lead
    const leadRef = dbRef(db, `crm/leads/${leadId}`);
    await update(leadRef, {
      lastContactDate: serverTimestamp(), // Set to current server time
      lastContactBy: userId,
    });


    // Fetch the saved comment to get the server timestamp
    const commentSnapshot = await get(newCommentRef);
    if (commentSnapshot.exists()) {
      return { id: newCommentId, ...commentSnapshot.val() } as LeadComment;
    }
    throw new Error("Failed to confirm lead comment creation in DB");
  } catch (error: any) {
    console.error(`Error adding comment to lead ${leadId}:`, error);
    throw error;
  }
};

export const getLeadComments = async (leadId: string): Promise<LeadComment[]> => {
  const commentsRef = query(dbRef(db, `crm_lead_comments/${leadId}`), orderByChild('timestamp'));
  try {
    const snapshot = await get(commentsRef);
    if (snapshot.exists()) {
      const commentsData = snapshot.val();
      return Object.keys(commentsData).map(key => ({
        id: key,
        ...commentsData[key]
      } as LeadComment)); // Already ordered by Firebase
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching comments for lead ${leadId}:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error(`Permission denied fetching comments for lead ${leadId}.`);
    }
    throw error;
  }
};

// --- Project Document Metadata Functions ---
export const addProjectDocumentMetadata = async (
  projectId: string,
  categoryId: string,
  documentData: Pick<ProjectDocument, 'fileName' | 'description' | 'uploadedBy' | 'uploadedByName'>
): Promise<ProjectDocument> => {
  const categoryDocsRef = dbRef(db, `project_documents/${projectId}/${categoryId}`);
  const newDocRef = push(categoryDocsRef);
  const newDocId = newDocRef.key;
  if (!newDocId) throw new Error("Failed to generate document ID");

  const initialDocPayload: Omit<ProjectDocument, 'id' | 'projectId' | 'categoryId'> & { uploadedAt: object } = {
    fileName: documentData.fileName,
    downloadURL: `https://docs.google.com/document/d/SIMULATED_FILE_ID_FOR_${encodeURIComponent(documentData.fileName)}/edit`, // Initial placeholder
    uploadedBy: documentData.uploadedBy,
    uploadedByName: documentData.uploadedByName,
    uploadedAt: serverTimestamp(),
    status: "processing", // Initial status
  };
  if (documentData.description) {
    initialDocPayload.description = documentData.description;
  }
  
  console.log("[addProjectDocumentMetadata] Saving initial metadata to RTDB:", JSON.parse(JSON.stringify(initialDocPayload)));
  await set(newDocRef, initialDocPayload);

  try {
    const siteSettingsSnapshot = await get(dbRef(db, 'site_settings'));
    const siteSettings = siteSettingsSnapshot.exists() ? siteSettingsSnapshot.val() as SiteSettings : null;
    const appsScriptUrl = siteSettings?.appsScriptWebAppUrl;

    if (appsScriptUrl) {
      console.log("[addProjectDocumentMetadata] Calling Apps Script Web App URL:", appsScriptUrl);
      const payloadToAppsScript = {
        projectId: projectId,
        categoryId: categoryId,
        documentId: newDocId, // The Firebase key of the metadata record
        fileName: documentData.fileName,
        description: documentData.description || "", // Ensure description is always a string
      };
      
      const response = await fetch(appsScriptUrl, {
        method: 'POST',
        mode: 'cors', 
        cache: 'no-cache',
        headers: {
          'Content-Type': 'application/json', // Explicitly set Content-Type
        },
        redirect: 'follow', 
        body: JSON.stringify(payloadToAppsScript),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[addProjectDocumentMetadata] Apps Script call failed: ${response.status} ${response.statusText}`, errorText);
        // Update status in RTDB to reflect failure
        await update(newDocRef, { status: "failed_gdrive_creation", error: `Apps Script Error: ${response.status} ${errorText.substring(0,200)}` });
        // Do not throw here, let the UI reflect the processing status
      } else {
        const appsScriptResponse = await response.json();
        console.log("[addProjectDocumentMetadata] Response from Apps Script:", appsScriptResponse);
        // Apps Script is responsible for updating RTDB with final downloadURL and status.
        // If Apps Script fails internally but returns 200 OK, we might not know here
        // unless appsScriptResponse indicates an error.
        if (appsScriptResponse.status === 'error') {
            console.error(`[addProjectDocumentMetadata] Apps Script reported an error: ${appsScriptResponse.message}`);
            await update(newDocRef, { status: "failed_gdrive_creation", error: `Apps Script Internal Error: ${String(appsScriptResponse.message).substring(0,200)}` });
        }
      }

    } else {
      console.warn("[addProjectDocumentMetadata] Apps Script Web App URL not configured in site settings. Document creation in Drive will not be triggered.");
      await update(newDocRef, { status: "pending_configuration", downloadURL: "apps_script_url_not_set" });
    }
  } catch (error: any) {
    console.error("[addProjectDocumentMetadata] Error calling Apps Script or updating status:", error);
    if (error.name === 'TypeError' && error.message === 'Failed to fetch') {
        console.error("[addProjectDocumentMetadata] 'Failed to fetch' error often indicates a CORS issue or network problem. Ensure your Google Apps Script is deployed correctly as a web app, allows anonymous access (if not handling auth), and handles CORS responses properly. Check the Apps Script logs and deployment settings.");
    }
    // Update status in RTDB to reflect client-side failure to call Apps Script
    await update(newDocRef, { status: "failed_gdrive_creation", error: `Client-side error calling Apps Script: ${String(error).substring(0,200)}` });
  }
  
  // Return the initial metadata saved to RTDB
  const snapshot = await get(newDocRef);
  if (snapshot.exists()) {
    return { 
      id: newDocId, 
      projectId, // Add these back as they are not in snapshot.val()
      categoryId, 
      ...snapshot.val() 
    } as ProjectDocument;
  }
  // This should not be reached if the initial set() was successful
  throw new Error("Failed to retrieve initial document metadata after saving.");
};


export const getProjectDocuments = async (projectId: string, categoryId: string): Promise<ProjectDocument[]> => {
  const categoryDocsRef = query(dbRef(db, `project_documents/${projectId}/${categoryId}`), orderByChild('uploadedAt'));
  try {
    const snapshot = await get(categoryDocsRef);
    if (snapshot.exists()) {
      const docsData = snapshot.val();
      return Object.keys(docsData).map(key => ({
        id: key, 
        projectId, // Manually add projectId
        categoryId, // Manually add categoryId
        ...docsData[key]
      } as ProjectDocument)).sort((a,b) => (b.uploadedAt || 0) - (a.uploadedAt || 0)); // Sort client-side if Firebase order isn't guaranteed after map
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching documents for project ${projectId}, category ${categoryId}:`, error);
     if (error.code === 'PERMISSION_DENIED') {
       console.error(`Permission denied fetching documents for project ${projectId}, category ${categoryId}.`);
    }
    throw error;
  }
};

export const deleteProjectDocumentMetadata = async (
  projectId: string,
  categoryId: string,
  documentId: string
): Promise<void> => {
  const docRef = dbRef(db, `project_documents/${projectId}/${categoryId}/${documentId}`);
  try {
    await remove(docRef);
    // Note: This does NOT delete the file from Google Drive.
    // That would require a call to an Apps Script or backend function.
  } catch (error: any) {
    console.error(`Error deleting document metadata ${documentId} for project ${projectId}, category ${categoryId}:`, error);
    throw error;
  }
};

// --- Site Settings Functions ---
export const getSiteSettings = async (): Promise<SiteSettings | null> => {
  try {
    const settingsSnapshot = await get(dbRef(db, 'site_settings'));
    if (settingsSnapshot.exists()) {
      return settingsSnapshot.val() as SiteSettings;
    }
    return null; 
  } catch (error: any) {
    console.error("Error fetching site settings:", error);
    // Don't throw if public read fails, context might use defaults
    return null; 
  }
};

export const updateSiteSettings = async (adminUser: User, newSettings: Partial<SiteSettings>): Promise<void> => {
  if (adminUser.email !== CEO_EMAIL && !(adminUser.roles || []).includes('CEO')) {
    throw new Error("Unauthorized: Only CEO can update site settings.");
  }
  try {
    const updates: Record<string, any> = {};
    // Use null to remove fields from Firebase
    if (newSettings.hasOwnProperty('logoUrl')) {
        updates['logoUrl'] = newSettings.logoUrl === "" || newSettings.logoUrl === undefined ? null : newSettings.logoUrl;
    }
    if (newSettings.hasOwnProperty('googleDriveDocFolderUrl')) {
        updates['googleDriveDocFolderUrl'] = newSettings.googleDriveDocFolderUrl === "" || newSettings.googleDriveDocFolderUrl === undefined ? null : newSettings.googleDriveDocFolderUrl;
    }
    if (newSettings.hasOwnProperty('appsScriptWebAppUrl')) {
        updates['appsScriptWebAppUrl'] = newSettings.appsScriptWebAppUrl === "" || newSettings.appsScriptWebAppUrl === undefined ? null : newSettings.appsScriptWebAppUrl;
    }

    if (Object.keys(updates).length > 0) {
        await update(dbRef(db, 'site_settings'), updates);
    }
  } catch (error: any) {
    console.error("Error updating site settings:", error);
    throw error;
  }
};
