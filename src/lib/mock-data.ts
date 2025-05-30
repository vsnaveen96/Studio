
import type { User, Group, Project, Task, ProjectColumn, Announcement, UserNotification, GroupMemberAccess, TaskComment, Lead, LeadStatus, LeadComment, ProjectDocument, SiteSettings, NotificationSetting, UserNotificationType, UserRole, AttendanceLog } from '@/types';
import { ALL_AVAILABLE_ROLES } from '@/types'; // Import ALL_AVAILABLE_ROLES
import { db } from '@/lib/firebase';
import { ref as dbRef, get, set, update, remove, child, push, serverTimestamp, query, orderByChild, equalTo, type Unsubscribe, off, increment } from 'firebase/database';
import { format } from 'date-fns';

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
  // Invoices are CEO only by UI logic, not defined here by default roles
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSetting[] = [
  { type: 'new_user_registration', label: 'New User Registrations', allowedRoles: ['CEO'] },
  { type: 'announcement', label: 'General Announcements', allowedRoles: [...ALL_AVAILABLE_ROLES] },
  { type: 'project_assignment', label: 'Project Assignments', allowedRoles: [...ALL_AVAILABLE_ROLES] },
  { type: 'task_assignment', label: 'Task Assignments', allowedRoles: [...ALL_AVAILABLE_ROLES] },
  { type: 'task_update', label: 'Task Updates', allowedRoles: [...ALL_AVAILABLE_ROLES] },
  { type: 'task_overdue', label: 'Task Overdue Alerts', allowedRoles: ['CEO', 'CTO'] },
  { type: 'task_due_soon', label: 'Task Due Soon Alerts', allowedRoles: ['CTO'] },
  { type: 'task_comment_mention', label: 'Task Comment Mentions', allowedRoles: [...ALL_AVAILABLE_ROLES] },
  { type: 'lead_comment_mention', label: 'Lead Comment Mentions', allowedRoles: ['CEO', 'CRM Manager'] },
];


// --- Notification Helper ---
export const sendUserNotification = async (
  userId: string, // The user to potentially notify
  notificationPayload: Omit<UserNotification, 'id' | 'timestamp' | 'isRead'>
): Promise<void> => {
  if (!userId) {
    console.warn("sendUserNotification: Attempted to send notification to undefined userId.");
    return;
  }

  try {
    const siteSettingsSnapshot = await get(dbRef(db, 'site_settings'));
    const userSnapshot = await get(dbRef(db, `users/${userId}`));

    if (!siteSettingsSnapshot.exists()) {
      console.warn("Site settings not found. Cannot check notification preferences. Notification will not be sent for type:", notificationPayload.type);
      return;
    }
    if (!userSnapshot.exists()) {
      console.warn(`User data for ${userId} not found. Cannot check roles for notification type:`, notificationPayload.type);
      return;
    }

    const settings = siteSettingsSnapshot.val() as SiteSettings;
    const userToNotify = userSnapshot.val() as User;
    const userRoles = userToNotify.roles || [];

    const notificationTypeSetting = settings.notificationSettings?.find(
      s => s.type === notificationPayload.type
    );

    if (!notificationTypeSetting) {
      console.warn(`Notification setting for type "${notificationPayload.type}" not found. Notification not sent to user ${userId}.`);
      return; 
    }
    
    if (notificationTypeSetting.allowedRoles && notificationTypeSetting.allowedRoles.length > 0) {
      const canReceive = userRoles.some(role => notificationTypeSetting.allowedRoles.includes(role as UserRole));
      if (!canReceive) {
        // console.log(`User ${userId} (roles: ${userRoles.join(',')}) not allowed to receive notification type "${notificationPayload.type}" (allowed: ${notificationTypeSetting.allowedRoles.join(',')}). Notification not sent.`);
        return; 
      }
    } else {
      // If allowedRoles is empty or not defined for this type, assume no one should receive it.
      // console.log(`No allowed roles defined for notification type "${notificationPayload.type}". Notification not sent to user ${userId}.`);
      return;
    }

    const userNotificationsRef = dbRef(db, `user_notifications/${userId}`);
    const newNotificationRef = push(userNotificationsRef);

    const fullPayload: Omit<UserNotification, 'id'> = {
      ...notificationPayload,
      timestamp: serverTimestamp() as unknown as number,
      isRead: false,
    };
    await set(newNotificationRef, fullPayload);

  } catch (error) {
    console.error(`Failed to send notification or check preferences for user ${userId}, type ${notificationPayload.type}:`, error);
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
        roles: usersData[key].roles || [],
      } as User));
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching users from RTDB:", error);
    if (error.code === 'PERMISSION_DENIED') {
       console.error("RTDB Permission denied while fetching users. Ensure database rules allow access.");
    }
    throw error; // Re-throw so UI can handle it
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
    console.error(`Error fetching user ${userId} from RTDB:`, error);
     if (error.code === 'PERMISSION_DENIED') {
       console.error(`RTDB Permission denied fetching user ${userId}.`);
       throw error; // Re-throw
    }
  }
  return undefined;
};


export const updateUserRoles = async (userId: string, newRolesArray?: UserRole[]): Promise<User | undefined> => {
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
    console.error(`Error updating roles for user ${userId} in RTDB:`, error);
    throw error;
  }
  return undefined;
};

export const adminUpdateUser = async (adminUser: User, targetUserId: string, newName: string): Promise<User | undefined> => {
  if (adminUser.email !== CEO_EMAIL ) {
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
    console.error(`Error admin updating user ${targetUserId} in RTDB:`, error);
    throw error;
  }
  return undefined;
};

export const deleteUser = async (adminUser: User, targetUserId: string): Promise<boolean> => {
  if (adminUser.email !== CEO_EMAIL ) {
    throw new Error("Unauthorized: Only CEO can perform this action.");
  }

  const targetUserRef = dbRef(db, `users/${targetUserId}`);
  try {
    const snapshot = await get(targetUserRef);
    if (!snapshot.exists()) {
      throw new Error("User not found.");
    }

    const updates: Record<string, any> = {};

    const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('assignedTo'), equalTo(targetUserId));
    const tasksSnapshot = await get(tasksQuery);
    if (tasksSnapshot.exists()) {
      tasksSnapshot.forEach(childSnapshot => {
        updates[`/tasks/${childSnapshot.key}/assignedTo`] = null;
      });
    }

    const groupsSnapshot = await get(dbRef(db, 'groups'));
    if (groupsSnapshot.exists()) {
        groupsSnapshot.forEach(groupSnapshot => {
            const group = groupSnapshot.val() as Group;
            if (group.members && group.members.includes(targetUserId)) {
                const updatedMembers = group.members.filter(memberId => memberId !== targetUserId);
                updates[`/groups/${groupSnapshot.key}/members`] = updatedMembers.length > 0 ? updatedMembers : null;
            }
             if (group.createdBy === targetUserId) {
                updates[`/groups/${groupSnapshot.key}/createdBy`] = null; // Or assign to a default admin
            }
        });
    }

    const projectsSnapshot = await get(dbRef(db, 'projects'));
    if (projectsSnapshot.exists()) {
        projectsSnapshot.forEach(projectSnapshot => {
            const project = projectSnapshot.val() as Project;
            if (project.members && project.members.includes(targetUserId)) {
                const updatedMembers = project.members.filter(memberId => memberId !== targetUserId);
                updates[`/projects/${projectSnapshot.key}/members`] = updatedMembers.length > 0 ? updatedMembers : null;
            }
            if (project.createdBy === targetUserId) {
                updates[`/projects/${projectSnapshot.key}/createdBy`] = null; // Or assign to a default admin
            }
        });
    }

    updates[`/users/${targetUserId}`] = null;
    updates[`/attendance/${targetUserId}`] = null; 
    updates[`/user_notifications/${targetUserId}`] = null; // Also remove user-specific notifications


    await update(dbRef(db), updates);
    return true;
  } catch (error: any) {
    console.error(`Error deleting user ${targetUserId} from RTDB:`, error);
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
        createdBy: groupsData[key].createdBy,
      } as Group));

      if (!currentUser || currentUser.email === CEO_EMAIL ) {
        return allGroups.sort((a, b) => a.name.localeCompare(b.name));
      }

      return allGroups.filter(group => {
        if (!group.memberAccess || group.memberAccess === 'all') return true;
        if (group.memberAccess === 'only_me') return group.createdBy === currentUser.id;
        if (group.memberAccess === 'selected') {
            if (group.createdBy === currentUser.id) return true; // Creator always has access if selected or only_me
            return Array.isArray(group.members) && group.members.includes(currentUser.id);
        }
        return false;
      }).sort((a, b) => a.name.localeCompare(b.name));
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching groups from RTDB:", error);
    if (error.code === 'PERMISSION_DENIED') {
        console.error("RTDB Permission denied while fetching groups.");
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
        createdBy: groupData.createdBy,
      } as Group;
    }
    return undefined;
  } catch (error: any) {
    console.error(`Error fetching group ${groupId} from RTDB:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error(`RTDB Permission denied fetching group ${groupId}.`);
       throw error;
    }
  }
  return undefined;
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

  if (memberAccess === 'selected') {
    const finalSelectedIds = selectedMemberIds && selectedMemberIds.length > 0 ? [...selectedMemberIds] : [];
    // Creator is always implicitly a member if they choose 'selected' or 'only_me'
    if (!finalSelectedIds.includes(creatorUserId)) {
        finalSelectedIds.push(creatorUserId);
    }
    membersToStore = finalSelectedIds.length > 0 ? [...new Set(finalSelectedIds)] : null;
  } else if (memberAccess === 'only_me') {
    membersToStore = [creatorUserId];
  } else { // 'all'
    membersToStore = null; // Or an empty array [] if you prefer consistency, but null is fine for RTDB.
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
    return {
        id: newGroupId,
        ...newGroupData,
        members: membersToStore || [], // Ensure members is an array in the returned object
    };
  } catch (error: any) {
    console.error(`Error adding group ${groupName} to RTDB:`, error);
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
    const groupData = {id: groupId, ...groupSnapshot.val()} as Group;

    if (currentUser.email !== CEO_EMAIL ) { // Only CEO can edit groups for now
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
        const finalSelectedIds = newSelectedMemberIds && newSelectedMemberIds.length > 0 ? [...newSelectedMemberIds] : [];
        if (groupData.createdBy && !finalSelectedIds.includes(groupData.createdBy)) { // Ensure creator is always part of 'selected' if selected
            finalSelectedIds.push(groupData.createdBy);
        }
        membersToStore = finalSelectedIds.length > 0 ? [...new Set(finalSelectedIds)] : null;
      } else if (newMemberAccess === 'only_me' && groupData.createdBy) {
        membersToStore = [groupData.createdBy];
      } else if (newMemberAccess === 'all') {
        membersToStore = null; // Clear specific members if access becomes 'all'
      }
      updates.members = membersToStore; 
    }


    await update(groupRef, updates);

    const updatedSnapshot = await get(groupRef);
    if (updatedSnapshot.exists()) {
      const data = updatedSnapshot.val();
      return {
        id: groupId,
        ...data,
        members: data.members || [], // Ensure members is an array
        createdBy: data.createdBy, // createdBy should not change on edit
      } as Group;
    }
  } catch (error: any) {
    console.error(`Error editing group ${groupId} in RTDB:`, error);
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

    if (currentUser.email !== CEO_EMAIL) { // Only CEO can delete groups
      throw new Error("Unauthorized: You do not have permission to delete this group.");
    }

    const projectsInGroupQuery = query(dbRef(db, 'projects'), orderByChild('groupId'), equalTo(groupId));
    const projectsInGroupSnapshot = await get(projectsInGroupQuery);
    const updates: Record<string, any> = {};

    if (projectsInGroupSnapshot.exists()) {
      const projectsData = projectsInGroupSnapshot.val();
      const projectDeletionPromises: Promise<void>[] = [];

      Object.keys(projectsData).forEach(projectId => {
        updates[`/projects/${projectId}`] = null;
        updates[`/project_documents/${projectId}`] = null; 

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
      await Promise.all(projectDeletionPromises);
    }

    updates[`/groups/${groupId}`] = null;

    await update(dbRef(db), updates);

    return true;
  } catch (error: any) {
    console.error(`Error deleting group ${groupId} from RTDB:`, error);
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
        createdBy: projectsData[key].createdBy,
        createdAt: projectsData[key].createdAt || 0,
        dueDate: projectsData[key].dueDate || null,
      } as Project));
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching all projects from RTDB:", error);
    if (error.code === 'PERMISSION_DENIED') {
        console.error("RTDB Permission denied while fetching all projects.");
         throw error;
    }
    return []; 
  }
};

export const getProjectById = async (projectId: string): Promise<Project | undefined> => {
  try {
    const projectSnapshot = await get(dbRef(db, `projects/${projectId}`));
    if (projectSnapshot.exists()) {
      let projectData = projectSnapshot.val();
      projectData = await ensureProjectHasColumns({ id: projectId, ...projectData } as Project);

      return {
        id: projectId,
        ...projectData,
        members: projectData.members || [],
        docCategoryAccess: projectData.docCategoryAccess || DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS,
        createdBy: projectData.createdBy,
        createdAt: projectData.createdAt || 0,
        dueDate: projectData.dueDate || null,
      } as Project;
    }
    return undefined;
  } catch (error: any) {
    console.error(`Error fetching project ${projectId} from RTDB:`, error);
    if (error.code === 'PERMISSION_DENIED') {
       console.error(`RTDB Permission denied fetching project ${projectId}.`);
        throw error;
    }
  }
  return undefined;
};

export const addProject = async (
  projectName: string,
  groupId: string,
  description: string | undefined,
  initialMembers: string[],
  creatorUserId: string,
  creatorRoles?: UserRole[],
  dueDate?: string | null,
): Promise<Project> => {
  const projectsRef = dbRef(db, 'projects');
  const newProjectRef = push(projectsRef);
  const newProjectId = newProjectRef.key;
  if (!newProjectId) throw new Error("Failed to generate project ID");

  let finalMembers = new Set<string>(initialMembers);
  finalMembers.add(creatorUserId);

  if (creatorRoles?.includes('CTO')) {
    try {
      const allUsers = await getUsers();
      const ceo = allUsers.find(u => u.email === CEO_EMAIL || u.roles?.includes('CEO'));
      const cgoUsers = allUsers.filter(u => u.roles?.includes('CGO'));
      if (ceo) finalMembers.add(ceo.id);
      cgoUsers.forEach(cgo => finalMembers.add(cgo.id));
    } catch (e) {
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
    const projectSnapshot = await get(newProjectRef);
    if (projectSnapshot.exists()) {
        const savedProjectData = projectSnapshot.val();
        const finalProject = {
            id: newProjectId,
            ...savedProjectData,
            members: savedProjectData.members || [],
            createdBy: savedProjectData.createdBy,
            createdAt: savedProjectData.createdAt || 0,
        } as Project;

        for (const memberId of finalMembers) {
          if (memberId !== creatorUserId) {
            sendUserNotification(memberId, {
              type: 'project_assignment',
              title: "Added to Project",
              messageSnippet: `You have been added to project: ${projectName}`,
              entityId: newProjectId,
              entityName: projectName,
              navigateTo: `/projects/${newProjectId}`,
            }).catch(console.error);
          }
        }
        return finalProject;
    }
    throw new Error("Failed to confirm project creation.");

  } catch (error: any) {
    console.error(`Error adding project ${projectName} to RTDB:`, error);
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
  newDocCategoryAccess?: Record<string, UserRole[]>,
  newDueDate?: string | null,
): Promise<Project | undefined> => {
  const projectRef = dbRef(db, `projects/${projectId}`);
  try {
    const projectSnapshot = await get(projectRef);
    if (!projectSnapshot.exists()) {
      throw new Error("Project not found.");
    }
    const projectData = {id: projectId, ...projectSnapshot.val()} as Project;
    const parentGroup = projectData.groupId ? await getGroupById(projectData.groupId) : null;

    let canEdit = false;
    if (currentUser.email === CEO_EMAIL) {
      canEdit = true;
    } else if (currentUser.roles?.includes('CTO')) {
       if ( (parentGroup && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME && projectData.groupId === parentGroup.id) ) {
         canEdit = true;
       }
    }

    if (!canEdit) {
        throw new Error("Unauthorized: You do not have permission to edit this project.");
    }

    const updates: Partial<Omit<Project, 'id' | 'createdBy' | 'createdAt'>> = {
      name: newName,
      description: newDescription || "" ,
    };

    if (newMembersInput !== undefined) {
      let finalNewMembers = new Set<string>(newMembersInput);
      if (currentUser.roles?.includes('CTO') && canEdit) { // Ensure creator (if CTO) is part of members
        finalNewMembers.add(currentUser.id);
        // Auto-add CEO/CGO if they were originally part or if CTO is editing
        try {
            const allUsers = await getUsers();
            const ceo = allUsers.find(u => u.email === CEO_EMAIL || u.roles?.includes('CEO'));
            const cgoUsers = allUsers.filter(u => u.roles?.includes('CGO'));
            if (ceo && (projectData.members?.includes(ceo.id) || newMembersInput.includes(ceo.id)) ) finalNewMembers.add(ceo.id);
            cgoUsers.forEach(cgo => {
              if (projectData.members?.includes(cgo.id) || newMembersInput.includes(cgo.id)) finalNewMembers.add(cgo.id);
            });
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
        }).catch(console.error);
      }
    }

    if (newColumns !== undefined) {
      updates.columns = newColumns;
    }

    if (newDocCategoryAccess !== undefined && currentUser.email === CEO_EMAIL) { // Only CEO can change doc access
      updates.docCategoryAccess = newDocCategoryAccess;
    }

    if (newDueDate !== undefined) { // Allow dueDate to be set to null or a new date
        updates.dueDate = newDueDate;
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
          docCategoryAccess: updatedProjectData.docCategoryAccess || DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS,
          createdAt: updatedProjectData.createdAt || 0,
          createdBy: updatedProjectData.createdBy,
          dueDate: updatedProjectData.dueDate || null,
      } as Project;
    }
  } catch (error: any) {
    console.error(`Error editing project ${projectId} in RTDB:`, error);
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
    const projectData = {id: projectId, ...projectSnapshot.val()} as Project;
    const parentGroup = projectData.groupId ? await getGroupById(projectData.groupId) : null;

    let canDelete = false;
    if (currentUser.email === CEO_EMAIL) {
      canDelete = true;
    } else if (currentUser.roles?.includes('CTO')) {
      if ( (parentGroup && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME && projectData.groupId === parentGroup.id) ) {
          canDelete = true;
      }
    }
    if (!canDelete) {
        throw new Error("Unauthorized: You do not have permission to delete this project.");
    }

    const updates: Record<string, any> = {};
    updates[`/projects/${projectId}`] = null;
    updates[`/project_documents/${projectId}`] = null;

    const tasksSnapshot = await get(query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(projectId)));
    if (tasksSnapshot.exists()) {
      tasksSnapshot.forEach(taskChild => {
        updates[`/tasks/${taskChild.key}`] = null;
        updates[`/task_comments/${taskChild.key}`] = null;
      });
    }

    await update(dbRef(db), updates);

    return true;
  } catch (error: any)  {
    console.error(`Error deleting project ${projectId} from RTDB:`, error);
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
  dueDate?: string | null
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
        effectiveColumnId = DEFAULT_PROJECT_COLUMNS[0].id;
      }
    } catch (projectError) {
        console.error("Error fetching project to determine default column for new task:", projectError);
        effectiveColumnId = DEFAULT_PROJECT_COLUMNS[0].id;
    }
  }

  const newTaskData: Omit<Task, 'id'> & { createdAt: object } = {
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
    const taskSnapshot = await get(newTaskRef);
    if(taskSnapshot.exists()){
        const savedTaskData = taskSnapshot.val();
        const finalTask = { id: newTaskId, ...savedTaskData, createdAt: savedTaskData.createdAt || 0 } as Task;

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
    console.error(`Error adding task "${title}" to RTDB:`, error);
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
      const updatedTaskData = { id: taskId, ...updatedSnapshot.val(), createdAt: updatedSnapshot.val().createdAt || 0 } as Task;

      const assigneeChanged = finalUpdates.assignedTo !== undefined && finalUpdates.assignedTo !== originalTaskData.assignedTo;

      let relevantFieldChangedForCurrentAssignee = false;
      if (updatedTaskData.assignedTo && !assigneeChanged) {
        relevantFieldChangedForCurrentAssignee = (
            (finalUpdates.title && finalUpdates.title !== originalTaskData.title) ||
            (finalUpdates.description && finalUpdates.description !== originalTaskData.description) ||
            (finalUpdates.dueDate !== undefined && finalUpdates.dueDate !== originalTaskData.dueDate) ||
            (finalUpdates.columnId && finalUpdates.columnId !== originalTaskData.columnId)
        );
      }


      if (assigneeChanged && finalUpdates.assignedTo) {
        sendUserNotification(finalUpdates.assignedTo, {
          type: 'task_assignment',
          title: "Task Assigned To You",
          messageSnippet: `Task '${updatedTaskData.title}' has been assigned to you.`,
          entityId: updatedTaskData.id,
          entityName: updatedTaskData.title,
          navigateTo: `/projects/${updatedTaskData.projectId}`,
        }).catch(console.error);
      } else if (relevantFieldChangedForCurrentAssignee && updatedTaskData.assignedTo) {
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
    console.error(`Error updating task ${taskId} in RTDB:`, error);
    throw error;
  }
  return undefined;
};

export const deleteTaskData = async (taskId: string): Promise<void> => {
  const updates: Record<string, any> = {};
  updates[`/tasks/${taskId}`] = null;
  updates[`/task_comments/${taskId}`] = null;
  try {
    await update(dbRef(db), updates);
  } catch (error: any) {
    console.error(`Error deleting task ${taskId} and its comments from RTDB:`, error);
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
      }).catch(console.error);
    }
    return { id: taskId, columnId: newColumnId };
  } catch (error: any) {
    console.error(`Error updating task ${taskId} columnId to ${newColumnId} in RTDB:`, error);
    throw error;
  }
};

export const getTaskById = async (taskId: string): Promise<Task | undefined> => {
  const taskRef = dbRef(db, `tasks/${taskId}`);
  try {
    const snapshot = await get(taskRef);
    if (snapshot.exists()) {
      const data = snapshot.val();
      return { id: taskId, ...data, createdAt: data.createdAt || 0 } as Task;
    }
    return undefined;
  } catch (error: any) {
    console.error(`Error fetching task ${taskId} from RTDB:`, error);
    if (error.code === 'PERMISSION_DENIED') {
        console.error(`RTDB Permission denied fetching task ${taskId}.`);
         throw error;
    }
  }
  return undefined;
};

export const getTasksByProjectId = async (projectId: string): Promise<Task[]> => {
  const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(projectId));
  try {
    const snapshot = await get(tasksQuery);
    if (snapshot.exists()) {
      const tasksData = snapshot.val();
      return Object.keys(tasksData)
        .map(key => ({ id: key, ...tasksData[key], createdAt: tasksData[key].createdAt || 0 } as Task))
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); // Sort by oldest first for display
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching tasks for project ${projectId} from RTDB:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error(`RTDB Permission denied fetching tasks for project ${projectId}.`);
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
      return Object.keys(tasksData)
        .map(key => ({ id: key, ...tasksData[key], createdAt: tasksData[key].createdAt || 0 } as Task))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); // Newest first for "My Tasks"
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching tasks for user ${userId} from RTDB:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error(`RTDB Permission denied fetching tasks for user ${userId}.`);
       throw error;
    }
    return [];
  }
};

export const ensureProjectHasColumns = async (projectData: Project): Promise<Project> => {
  if (!projectData.columns || projectData.columns.length === 0) {
    const projectWithDefaultColumns = { ...projectData, columns: DEFAULT_PROJECT_COLUMNS };
    try {
      await update(dbRef(db, `projects/${projectData.id}`), { columns: DEFAULT_PROJECT_COLUMNS });
      return projectWithDefaultColumns;
    } catch (error: any) {
      console.error(`Error ensuring project ${projectData.id} has columns in RTDB:`, error);
      return { ...projectData, columns: DEFAULT_PROJECT_COLUMNS }; 
    }
  }
  return projectData;
};

// --- Mention Parsing and Notification Helper ---
async function parseMentionsAndNotify(
  text: string,
  allUsers: User[],
  commenter: User, // Changed from individual fields to full User object
  entityType: 'task' | 'lead',
  entityId: string,
  entityName: string,
  navigateTo: string
): Promise<void> {
  const mentionRegex = /@([\w\s.-]+)/g; 
  let match;
  const mentionedUserIds = new Set<string>();

  while ((match = mentionRegex.exec(text)) !== null) {
    const mentionedName = match[1].trim();
    const foundUser = allUsers.find(u => u.name.toLowerCase() === mentionedName.toLowerCase());
    if (foundUser && foundUser.id !== commenter.id) { // Ensure user exists and is not self-mention
      mentionedUserIds.add(foundUser.id);
    }
  }

  if (mentionedUserIds.size > 0) {
    const notificationType: UserNotificationType = entityType === 'task' ? 'task_comment_mention' : 'lead_comment_mention';
    const title = entityType === 'task' ? "Mention in Task Comment" : "Mention in Lead Follow-up";
    
    const messageSnippet = `${commenter.name} mentioned you in a ${entityType === 'task' ? 'comment on' : 'follow-up for'} ${entityName}.`;

    for (const userId of mentionedUserIds) {
      sendUserNotification(userId, {
        type: notificationType,
        title: title,
        messageSnippet: messageSnippet,
        commentText: text, // Send full comment text
        mentionedBy: commenter.name,
        entityId: entityId,
        entityName: entityName,
        navigateTo: navigateTo,
      }).catch(console.error);
    }
  }
}


// --- Task Comments Functions ---
export const addTaskComment = async (
  taskId: string,
  commenter: User, // Changed to full User object
  text: string
): Promise<TaskComment> => {
  const commentsRef = dbRef(db, `task_comments/${taskId}`);
  const newCommentRef = push(commentsRef);
  const newCommentId = newCommentRef.key;
  if (!newCommentId) throw new Error("Failed to generate comment ID");

  const newComment: Omit<TaskComment, 'id'> = {
    taskId,
    userId: commenter.id,
    userName: commenter.name,
    userAvatarUrl: commenter.avatarUrl || null,
    text,
    timestamp: serverTimestamp() as unknown as number,
  };

  try {
    await set(newCommentRef, newComment);
    const taskRef = dbRef(db, `tasks/${taskId}/commentCount`);
    await set(taskRef, increment(1)); // Atomically increment comment count

    // Fetch task details for mention notification
    const taskData = await getTaskById(taskId);
    const allUsers = await getUsers(); // Fetch all users for mention parsing
    if (taskData) {
      parseMentionsAndNotify(
        text,
        allUsers,
        commenter, // Pass full commenter object
        'task',
        taskId,
        taskData.title,
        `/projects/${taskData.projectId}`
      ).catch(console.error);
    }

    const commentSnapshot = await get(newCommentRef);
    if (commentSnapshot.exists()) {
      return { id: newCommentId, ...commentSnapshot.val() } as TaskComment;
    }
    throw new Error("Failed to confirm comment creation in DB");
  } catch (error: any) {
    console.error(`Error adding comment to task ${taskId} in RTDB:`, error);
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
    console.error(`Error fetching comments for task ${taskId} from RTDB:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error(`RTDB Permission denied fetching comments for task ${taskId}.`);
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
  if (ceoUser.email !== CEO_EMAIL ) {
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

  const notificationPayloadBase: Partial<UserNotification> = {
    type: 'announcement',
    title: "New Announcement",
    messageSnippet: message.substring(0, 100) + (message.length > 100 ? "..." : ""),
    fullMessage: message, // Store the full message for viewing later
    announcementId: newAnnouncementId,
    navigateTo: '#', // No specific navigation for general announcements, or link to a dedicated announcements page
  };

  const notificationPromises = finalTargetUserIds.map(userId => {
    return sendUserNotification(userId, notificationPayloadBase as Omit<UserNotification, 'id' | 'timestamp' | 'isRead'>);
  });

  await Promise.all(notificationPromises);
};

export const markUserNotificationAsRead = async (userId: string, notificationId: string): Promise<void> => {
  const notificationRef = dbRef(db, `user_notifications/${userId}/${notificationId}`);
  try {
    await update(notificationRef, { isRead: true });
  } catch (error: any) {
    console.error(`Error marking notification ${notificationId} as read for user ${userId}:`, error);
    // Do not throw, as this is a non-critical UI update
  }
};

export const dismissUserNotification = async (userId: string, notificationId: string): Promise<void> => {
  const notificationRef = dbRef(db, `user_notifications/${userId}/${notificationId}`);
  try {
    await remove(notificationRef);
  } catch (error: any) {
    console.error(`Error dismissing notification ${notificationId} for user ${userId}:`, error);
    // Do not throw
  }
};

export const dismissAllUserNotifications = async (userId: string): Promise<void> => {
  const userNotificationsPath = `user_notifications/${userId}`;
  try {
    const snapshot = await get(dbRef(db, userNotificationsPath));
    if (snapshot.exists()) {
        const updates: Record<string, null> = {};
        snapshot.forEach(childSnapshot => {
            // Keep new_user_registration notifications if this function is only for general ones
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
  }
};

export const dismissCeoNewUserRegistrationNotification = async (newUserId: string): Promise<void> => {
    // The newUserId is the key for this specific notification type
    const notificationRef = dbRef(db, `notifications/ceo_new_users/${newUserId}`);
    try {
        await remove(notificationRef);
    } catch (error: any) {
        console.error(`Error dismissing new user registration notification for ${newUserId}:`, error);
    }
};

export const dismissAllCeoNewUserRegistrationNotifications = async (): Promise<void> => {
    const notificationsPath = `notifications/ceo_new_users`;
    try {
        await remove(dbRef(db, notificationsPath));
    } catch (error: any) {
        console.error(`Error dismissing all new user registration notifications:`, error);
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
    projectIds: leadData.projectIds || [],
    createdAt: serverTimestamp(),
    commentCount: 0, // Initialize comment count
    // lastContactBy is set based on lastContactDate in the dialog, or null if no date.
    lastContactBy: leadData.lastContactDate ? creatorId : null,
  };

  try {
    await set(newLeadRef, fullLeadData);
    const leadSnapshot = await get(newLeadRef);
    if (leadSnapshot.exists()) {
      const data = leadSnapshot.val();
      return { id: newLeadId, ...data, projectIds: data.projectIds || [], createdAt: data.createdAt || 0 } as Lead;
    }
    throw new Error("Failed to confirm lead creation in DB.");
  } catch (error: any) {
    console.error(`Error adding lead "${leadData.clientName}" to RTDB:`, error);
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
          projectIds: leadsData[key].projectIds || [],
          createdAt: leadsData[key].createdAt || 0,
        } as Lead))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching leads from RTDB:", error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error("RTDB Permission denied while fetching leads.");
       throw error;
    }
    return [];
  }
};

export const getLeadById = async (leadId: string): Promise<Lead | undefined> => {
  const leadRef = dbRef(db, `crm/leads/${leadId}`);
  try {
    const snapshot = await get(leadRef);
    if (snapshot.exists()) {
      const data = snapshot.val();
      return { id: leadId, ...data, projectIds: data.projectIds || [], createdAt: data.createdAt || 0 } as Lead;
    }
    return undefined;
  } catch (error: any) {
    console.error(`Error fetching lead ${leadId} from RTDB:`, error);
     if (error.code === 'PERMISSION_DENIED') {
      console.error(`RTDB Permission denied fetching lead ${leadId}.`);
       throw error;
    }
  }
  return undefined;
};

export const updateLead = async (
  leadId: string,
  updates: Partial<Omit<Lead, 'id' | 'createdAt'>>,
  currentUserId: string // User performing the update
): Promise<Lead | undefined> => {
  const leadRef = dbRef(db, `crm/leads/${leadId}`);
  try {
    const leadSnapshot = await get(leadRef);
    if (!leadSnapshot.exists()) {
      throw new Error("Lead not found.");
    }

    const finalUpdates: Partial<Omit<Lead, 'id' | 'createdAt'>> = { ...updates };

    // If lastContactDate is being explicitly updated or set, update lastContactBy.
    // If lastContactDate is being cleared (set to null), clear lastContactBy.
    // If lastContactDate is not in 'updates', lastContactBy is not touched.
    if (updates.hasOwnProperty('lastContactDate')) {
      if (updates.lastContactDate) { // If a new date is provided
        finalUpdates.lastContactBy = currentUserId;
      } else { // If lastContactDate is being set to null
        finalUpdates.lastContactBy = null;
      }
    }
    
    // Ensure projectIds is always an array if provided
    if (updates.hasOwnProperty('projectIds')) {
      finalUpdates.projectIds = Array.isArray(updates.projectIds) ? updates.projectIds : [];
    }


    await update(leadRef, finalUpdates);
    const updatedSnapshot = await get(leadRef);
    if (updatedSnapshot.exists()) {
      const data = updatedSnapshot.val();
      return { id: leadId, ...data, projectIds: data.projectIds || [], createdAt: data.createdAt || 0 } as Lead;
    }
  } catch (error:any) {
    console.error(`Error updating lead ${leadId} in RTDB:`, error);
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
    console.error(`Error deleting lead ${leadId} and its comments from RTDB:`, error);
    throw error;
  }
};

export const deleteMultipleLeadsFromDB = async (leadIds: string[]): Promise<void> => {
  const updates: Record<string, null> = {};
  leadIds.forEach(id => {
    updates[`/crm/leads/${id}`] = null;
    updates[`/crm_lead_comments/${id}`] = null; // Also delete associated comments
  });
  try {
    await update(dbRef(db), updates);
  } catch (error: any) {
    console.error("Error deleting multiple leads and their comments from RTDB:", error);
    throw error;
  }
};

export const updateMultipleLeadsStatus = async (
  leadIds: string[],
  newStatus: LeadStatus,
  currentUserId: string // User performing the update
): Promise<void> => {
  const updates: Record<string, any> = {};
  const timestamp = serverTimestamp(); // Use a consistent timestamp for all updates
  leadIds.forEach(id => {
    updates[`/crm/leads/${id}/status`] = newStatus;
    // Optionally, update lastContactDate and lastContactBy for bulk status changes
    // updates[`/crm/leads/${id}/lastContactDate`] = timestamp;
    // updates[`/crm/leads/${id}/lastContactBy`] = currentUserId;
  });
  try {
    await update(dbRef(db), updates);
  } catch (error: any) {
    console.error("Error performing bulk status update for leads in RTDB:", error);
    throw error;
  }
};


// --- CRM Lead Comments Functions ---
export const addLeadComment = async (
  leadId: string,
  commenter: User, // Changed to full User object
  text: string
): Promise<LeadComment> => {
  const commentsRef = dbRef(db, `crm_lead_comments/${leadId}`);
  const newCommentRef = push(commentsRef);
  const newCommentId = newCommentRef.key;
  if (!newCommentId) throw new Error("Failed to generate lead comment ID");

  const newComment: Omit<LeadComment, 'id'> = {
    leadId,
    userId: commenter.id,
    userName: commenter.name,
    userAvatarUrl: commenter.avatarUrl || null,
    text,
    timestamp: serverTimestamp() as unknown as number,
  };

  try {
    await set(newCommentRef, newComment);

    // Update lastContactDate, lastContactBy, and increment commentCount on the lead
    const leadRef = dbRef(db, `crm/leads/${leadId}`);
    await update(leadRef, {
      commentCount: increment(1), // Atomically increment comment count
      lastContactDate: serverTimestamp(),
      lastContactBy: commenter.id,
    });

    // Fetch lead details for mention notification
    const leadData = await getLeadById(leadId);
    const allUsers = await getUsers(); // Fetch all users for mention parsing
    if (leadData) {
      parseMentionsAndNotify(
        text,
        allUsers,
        commenter, // Pass full commenter object
        'lead',
        leadId,
        leadData.clientName,
        `/crm` // Navigate to general CRM page, or a specific lead page if available
      ).catch(console.error);
    }

    const commentSnapshot = await get(newCommentRef);
    if (commentSnapshot.exists()) {
      return { id: newCommentId, ...commentSnapshot.val() } as LeadComment;
    }
    throw new Error("Failed to confirm lead comment creation in DB");
  } catch (error: any) {
    console.error(`Error adding comment to lead ${leadId} in RTDB:`, error);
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
      } as LeadComment));
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching comments for lead ${leadId} from RTDB:`, error);
    if (error.code === 'PERMISSION_DENIED') {
      console.error(`RTDB Permission denied fetching comments for lead ${leadId}.`);
       throw error;
    }
    return [];
  }
};


// --- Project Document Metadata Functions ---
export const addProjectDocumentMetadata = async (
  projectId: string,
  categoryId: string,
  documentData: Pick<ProjectDocument, 'fileName' | 'description' | 'uploadedBy' | 'uploadedByName'>
): Promise<ProjectDocument> => {
  const docsMetadataPath = `project_documents/${projectId}/${categoryId}`;
  const newDocRef = push(dbRef(db, docsMetadataPath));
  const newDocId = newDocRef.key;

  if (!newDocId) {
    throw new Error("Failed to generate document ID for metadata.");
  }
  
  const docPayload: Partial<Omit<ProjectDocument, 'id' | 'projectId' | 'categoryId'>> & { uploadedAt: object, status: string, downloadURL: string } = {
    fileName: documentData.fileName.trim(),
    uploadedBy: documentData.uploadedBy,
    uploadedByName: documentData.uploadedByName,
    uploadedAt: serverTimestamp(),
    status: "processing", // Initial status
    downloadURL: "placeholder_link_pending_gdrive_creation", // Placeholder
  };

  if (documentData.description && documentData.description.trim()) {
    docPayload.description = documentData.description.trim();
  } else {
    docPayload.description = null; // Explicitly set to null if empty
  }
  
  console.log("[addProjectDocumentMetadata] Saving initial metadata to Firebase. Path:", `${docsMetadataPath}/${newDocId}`, "Payload:", JSON.stringify(docPayload));
  await set(newDocRef, docPayload);
  console.log(`[addProjectDocumentMetadata] Initial metadata saved. Doc ID: ${newDocId}`);


  try {
    const siteSettingsSnapshot = await get(dbRef(db, 'site_settings'));
    const siteSettings = siteSettingsSnapshot.exists() ? siteSettingsSnapshot.val() as SiteSettings : null;
    const appsScriptUrl = siteSettings?.appsScriptWebAppUrl;

    const payloadToAppsScript = {
      projectId: projectId,
      categoryId: categoryId,
      documentId: newDocId, 
      fileName: docPayload.fileName,
      description: docPayload.description || "", 
    };

    console.log("[addProjectDocumentMetadata] Payload to send to Apps Script:", JSON.stringify(payloadToAppsScript));

    if (appsScriptUrl) {
      console.log("[addProjectDocumentMetadata] Calling Apps Script. URL:", appsScriptUrl);
      
      const response = await fetch(appsScriptUrl, {
        method: 'POST',
        mode: 'cors',
        cache: 'no-cache',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payloadToAppsScript),
      });

      console.log("[addProjectDocumentMetadata] Apps Script fetch response status:", response.status, "StatusText:", response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        const errorMessage = `Apps Script HTTP Error: ${response.status} ${errorText.substring(0,200)}`;
        console.error(`[addProjectDocumentMetadata] Apps Script call failed: ${errorMessage}`);
        await update(newDocRef, { status: "failed_gdrive_creation", error: errorMessage });
        throw new Error(`Failed to trigger document creation. Server script error. Details: ${errorMessage}. Check browser console for more.`);
      } else {
        const appsScriptResponse = await response.json();
        console.log("[addProjectDocumentMetadata] Response from Apps Script:", appsScriptResponse);
        if (appsScriptResponse.status === 'error') {
            const scriptErrorMessage = `Apps Script Internal Error: ${String(appsScriptResponse.message).substring(0,200)}`;
            console.error(`[addProjectDocumentMetadata] Apps Script reported an error: ${scriptErrorMessage}`);
            await update(newDocRef, { status: "failed_gdrive_creation", error: scriptErrorMessage });
            throw new Error(`Google Apps Script reported an error during document creation: ${scriptErrorMessage}. Check browser console for more.`);
        }
        // Apps Script should update Firebase with downloadURL and status: "completed"
        console.log("[addProjectDocumentMetadata] Apps Script call successful. Script should update Firebase with the real link and status.");
      }
    } else {
      const noUrlMessage = "Apps Script Web App URL not configured in site settings. Document creation in Drive not triggered.";
      console.warn(`[addProjectDocumentMetadata] ${noUrlMessage}`);
      await update(newDocRef, { status: "pending_configuration", downloadURL: "apps_script_url_not_set", error: noUrlMessage });
    }
  } catch (error: any) {
    let errorDetails: string;
    if (error.name === 'TypeError' && error.message.toLowerCase().includes('failed to fetch')) {
       errorDetails = "[addProjectDocumentMetadata] 'Failed to fetch' error. This is a NETWORK or CORS issue. \n" +
           "IMPERATIVE: CHECK THESE ON YOUR GOOGLE APPS SCRIPT:\n" +
           "1. Web App DEPLOYMENT -> 'Who has access': MUST BE 'Anyone' or 'Anyone, even anonymous'.\n" +
           "2. Code.gs -> 'doPost(e)' function: MUST RETURN 'Access-Control-Allow-Origin' header. Example: output.setHeader('Access-Control-Allow-Origin', '*');\n" +
           "3. DEPLOYMENT: After ANY Code.gs change, you MUST deploy a NEW VERSION of the web app.\n" +
           "4. EXECUTION LOGS: Check Google Apps Script Execution Logs for server-side errors when called from your website.\n" +
           "5. URL: Verify the Web App URL in Site Settings is the correct '/exec' URL from the LATEST deployment.";
        console.error(errorDetails);
   } else {
     errorDetails = `Client-side error during Apps Script call: ${String(error.message || error).substring(0,200)}`;
     console.error("[addProjectDocumentMetadata] CRITICAL: Error during Apps Script call or processing: ", error); 
   }
   try {
     await update(newDocRef, { status: "failed_gdrive_creation", error: errorDetails });
   } catch (updateError) {
     console.error("[addProjectDocumentMetadata] Failed to update error status in Firebase after fetch error:", updateError);
   }
    throw new Error(`Failed to process document creation. Error: ${errorDetails.substring(0, 150)}... Check browser console for full diagnostic steps.`);
  }

  const snapshot = await get(newDocRef);
  if (snapshot.exists()) {
    return {
      id: newDocId,
      projectId,
      categoryId,
      ...snapshot.val()
    } as ProjectDocument;
  }
  throw new Error("Failed to retrieve document metadata after processing.");
};


export const getProjectDocuments = async (projectId: string, categoryId: string): Promise<ProjectDocument[]> => {
  const categoryDocsRef = query(dbRef(db, `project_documents/${projectId}/${categoryId}`), orderByChild('uploadedAt'));
  try {
    const snapshot = await get(categoryDocsRef);
    if (snapshot.exists()) {
      const docsData = snapshot.val();
      return Object.keys(docsData).map(key => ({
        id: key,
        projectId,
        categoryId,
        ...docsData[key]
      } as ProjectDocument)).sort((a,b) => (b.uploadedAt || 0) - (a.uploadedAt || 0));
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching documents for project ${projectId}, category ${categoryId} from RTDB:`, error);
     if (error.code === 'PERMISSION_DENIED') {
       console.error(`RTDB Permission denied fetching documents for project ${projectId}, category ${categoryId}.`);
        throw error;
    }
    return [];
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
  } catch (error: any) {
    console.error(`Error deleting document metadata ${documentId} for project ${projectId}, category ${categoryId} from RTDB:`, error);
    throw error;
  }
};

// --- Site Settings Functions ---
export const getSiteSettings = async (): Promise<SiteSettings | null> => {
  try {
    const settingsSnapshot = await get(dbRef(db, 'site_settings'));
    if (settingsSnapshot.exists()) {
      const data = settingsSnapshot.val() as SiteSettings; 
      const mergedNotificationSettings = DEFAULT_NOTIFICATION_SETTINGS.map(defaultSetting => {
        const savedSetting = data.notificationSettings?.find((s: NotificationSetting) => s.type === defaultSetting.type);
        return savedSetting 
          ? { ...defaultSetting, ...savedSetting, allowedRoles: savedSetting.allowedRoles || defaultSetting.allowedRoles || [] } 
          : { ...defaultSetting, allowedRoles: defaultSetting.allowedRoles || [] };
      });

      return {
        logoUrl: data.logoUrl || null,
        googleDriveDocFolderUrl: data.googleDriveDocFolderUrl || null,
        appsScriptWebAppUrl: data.appsScriptWebAppUrl || null,
        notificationSettings: mergedNotificationSettings,
        globalNotificationToneDataUri: data.globalNotificationToneDataUri || null,
        globalNotificationToneFileName: data.globalNotificationToneFileName || null,
      } as SiteSettings;
    }
    // Return defaults if no settings found in DB
    return {
        logoUrl: null,
        googleDriveDocFolderUrl: null,
        appsScriptWebAppUrl: null,
        notificationSettings: DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []})),
        globalNotificationToneDataUri: null,
        globalNotificationToneFileName: null,
    } as SiteSettings;
  } catch (error: any) {
    console.error("Error fetching site settings from RTDB:", error);
    // Return defaults on error
    return {
        logoUrl: null,
        googleDriveDocFolderUrl: null,
        appsScriptWebAppUrl: null,
        notificationSettings: DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []})),
        globalNotificationToneDataUri: null,
        globalNotificationToneFileName: null,
    } as SiteSettings;
  }
};

// This function is less used now that SiteSettingsContext handles updates, but kept for potential direct use.
export const updateSiteSettings = async (adminUser: User, newSettings: Partial<SiteSettings>): Promise<void> => {
  if (adminUser.email !== CEO_EMAIL ) {
    throw new Error("Unauthorized: Only designated administrators can update site settings.");
  }
  try {
    const updates: Record<string, any> = {};
    if (newSettings.hasOwnProperty('logoUrl')) {
        updates['logoUrl'] = newSettings.logoUrl === "" || newSettings.logoUrl === undefined ? null : newSettings.logoUrl;
    }
    if (newSettings.hasOwnProperty('googleDriveDocFolderUrl')) {
        updates['googleDriveDocFolderUrl'] = newSettings.googleDriveDocFolderUrl === "" || newSettings.googleDriveDocFolderUrl === undefined ? null : newSettings.googleDriveDocFolderUrl;
    }
    if (newSettings.hasOwnProperty('appsScriptWebAppUrl')) {
        updates['appsScriptWebAppUrl'] = newSettings.appsScriptWebAppUrl === "" || newSettings.appsScriptWebAppUrl === undefined ? null : newSettings.appsScriptWebAppUrl;
    }
    if (newSettings.hasOwnProperty('notificationSettings')) {
        updates['notificationSettings'] = newSettings.notificationSettings?.map(s => ({...s, allowedRoles: s.allowedRoles || []})) || DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []}));
    }
    if (newSettings.hasOwnProperty('globalNotificationToneDataUri')) {
        updates['globalNotificationToneDataUri'] = newSettings.globalNotificationToneDataUri; // Allow null
    }
    if (newSettings.hasOwnProperty('globalNotificationToneFileName')) {
        updates['globalNotificationToneFileName'] = newSettings.globalNotificationToneFileName; // Allow null
    }


    if (Object.keys(updates).length > 0) {
        await update(dbRef(db, 'site_settings'), updates);
    }
  } catch (error: any) {
    console.error("Error updating site settings in RTDB:", error);
    throw error;
  }
};

// --- Attendance Logging ---
export const recordLogin = async (userId: string): Promise<void> => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const logPath = `attendance/${userId}/${today}/logs`;
  const newLogRef = push(dbRef(db, logPath));
  try {
    await set(newLogRef, {
      timestamp: serverTimestamp(),
      type: 'login'
    });
  } catch (error) {
    console.error(`Error recording login for user ${userId}:`, error);
  }
};

export const recordLogout = async (userId: string): Promise<void> => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const logPath = `attendance/${userId}/${today}/logs`;
  const newLogRef = push(dbRef(db, logPath));
  try {
    await set(newLogRef, {
      timestamp: serverTimestamp(),
      type: 'logout'
    });
  } catch (error) {
    console.error(`Error recording logout for user ${userId}:`, error);
  }
};

export const getAttendanceLogsForUserAndDate = async (userId: string, date: string): Promise<AttendanceLog[]> => {
  const logPath = `attendance/${userId}/${date}/logs`;
  try {
    const snapshot = await get(query(dbRef(db, logPath), orderByChild('timestamp')));
    if (snapshot.exists()) {
      const logsData = snapshot.val();
      return Object.keys(logsData).map(key => ({
        id: key,
        ...logsData[key]
      } as AttendanceLog));
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching attendance logs for user ${userId} on date ${date}:`, error);
    return [];
  }
};
