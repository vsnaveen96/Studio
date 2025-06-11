

import type { User, Group, Project, Task, ProjectColumn, Announcement, UserNotification, GroupMemberAccess, TaskComment, Lead, LeadStatus, LeadComment, ProjectDocument, SiteSettings, NotificationSetting, UserNotificationType, UserRole, AttendanceLog, ProjectPhase, CgoYearlyTarget, CgoYearlyProgress } from '@/types';
import { ALL_AVAILABLE_ROLES, PROJECT_PHASE_STATUSES } from '@/types'; // Import ALL_AVAILABLE_ROLES
import { db } from '@/lib/firebase';
import { ref as dbRef, get, set, update, remove, child, push, serverTimestamp, query, orderByChild, equalTo, type Unsubscribe, off, increment } from 'firebase/database';
import { format } from 'date-fns';
import { docCategoriesConfig } from '@/config/documentCategories';

const CEO_EMAIL = "ceo@saraswate.com";
export const SARASWATE_PROJECTS_GROUP_NAME = "Saraswate Projects";

export const DEFAULT_PROJECT_COLUMNS: ProjectColumn[] = [
  { id: 'col_todo', name: 'To Do', order: 0 },
  { id: 'col_inprogress', name: 'In Progress', order: 1 },
  { id: 'col_completed', name: 'Completed', order: 2 }
];

export const DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS: Project['docCategoryAccess'] =
  docCategoriesConfig.reduce((acc, category) => {
    if (category.defaultAccess && category.id !== 'invoices') { // 'invoices' is CEO only by UI
      acc[category.id] = category.defaultAccess;
    }
    return acc;
  }, {} as Record<string, UserRole[]>);


export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSetting[] = [
  { type: 'new_user_registration', label: 'New User Registrations', allowedRoles: ['CEO'] },
  { type: 'announcement', label: 'General Announcements', allowedRoles: [...ALL_AVAILABLE_ROLES] },
  { type: 'project_assignment', label: 'Project Assignments', allowedRoles: [...ALL_AVAILABLE_ROLES] },
  { type: 'task_assignment', label: 'Task Assignments', allowedRoles: [...ALL_AVAILABLE_ROLES] },
  { type: 'task_update', label: 'Task Updates', allowedRoles: [...ALL_AVAILABLE_ROLES] },
  { type: 'task_overdue', label: 'Task Overdue Alerts', allowedRoles: ['CEO', 'CTO'] },
  { type: 'task_due_soon', label: 'Task Due Soon Alerts', allowedRoles: ['CTO'] },
  { type: 'task_comment_mention', label: 'Task Comment Mentions', allowedRoles: [...ALL_AVAILABLE_ROLES] },
  { type: 'lead_comment_mention', label: 'Lead Comment Mentions', allowedRoles: [...ALL_AVAILABLE_ROLES] },
];


// --- Notification Helper ---
export const sendUserNotification = async (
  userId: string, // The user to potentially notify
  notificationPayload: Omit<UserNotification, 'id' | 'timestamp' | 'isRead'>
): Promise<void> => {
  if (!userId) {
    console.warn("[sendUserNotification] Attempted to send notification to undefined userId for payload:", notificationPayload);
    return;
  }
  // console.log(`[sendUserNotification DEBUG] Saving to DB for user ${userId} (Type: ${notificationPayload.type}). Full Payload:`, JSON.stringify(notificationPayload, null, 2));

  // For direct mentions, always send the notification regardless of role-based site settings for that notification type.
  if (notificationPayload.type !== 'task_comment_mention' && notificationPayload.type !== 'lead_comment_mention') {
    // console.log(`[sendUserNotification] Non-mention type '${notificationPayload.type}'. Checking site settings for user ${userId}.`);
    try {
      const siteSettingsSnapshot = await get(dbRef(db, 'site_settings'));
      const userSnapshot = await get(dbRef(db, `users/${userId}`));

      let currentSiteSettings: SiteSettings;
      if (siteSettingsSnapshot.exists()) {
        currentSiteSettings = siteSettingsSnapshot.val() as SiteSettings;
        // console.log(`[sendUserNotification] Fetched site settings for user ${userId} role check.`, currentSiteSettings);
      } else {
        console.warn("[sendUserNotification] Site settings not found in DB. Using DEFAULT_NOTIFICATION_SETTINGS for non-mention notifications for user:", userId);
        currentSiteSettings = {
          notificationSettings: DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []}))
        };
      }

      if (!userSnapshot.exists()) {
        console.warn(`[sendUserNotification] User data for ${userId} not found. Cannot check roles for notification type:`, notificationPayload.type);
        return;
      }

      const userToNotify = userSnapshot.val() as User;
      const userRoles = userToNotify.roles || [];

      const effectiveNotificationSettings = currentSiteSettings?.notificationSettings || DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []}));

      const notificationTypeSetting = effectiveNotificationSettings.find(
        s => s.type === notificationPayload.type
      );

      // console.log(`[sendUserNotification] User ${userId} roles: ${userRoles.join(',')}. Notification type: ${notificationPayload.type}.`);

      if (!notificationTypeSetting) {
        // console.warn(`[sendUserNotification] Notification setting for type "${notificationPayload.type}" not found. Notification not sent to user ${userId}.`);
        return;
      }

      // console.log(`[sendUserNotification] Setting for type "${notificationPayload.type}": Allowed roles: ${(notificationTypeSetting.allowedRoles || []).join(',') || 'None'}`);

      if (notificationTypeSetting.allowedRoles && notificationTypeSetting.allowedRoles.length > 0) {
        const canReceive = userRoles.some(role => (notificationTypeSetting.allowedRoles || []).includes(role as UserRole));
        if (!canReceive) {
          // console.log(`[sendUserNotification] User ${userId} (roles: ${userRoles.join(',')}) not allowed to receive type "${notificationPayload.type}" (allowed: ${(notificationTypeSetting.allowedRoles || []).join(',')}). Not sent.`);
          return;
        }
      } else {
        // console.log(`[sendUserNotification] No allowed roles defined for type "${notificationPayload.type}". Notification not sent to user ${userId}.`);
        return;
      }

    } catch (error) {
      console.error(`[sendUserNotification] Error checking preferences for user ${userId}, type ${notificationPayload.type}:`, error);
      return;
    }
  } else {
    // console.log(`[sendUserNotification] Mention type '${notificationPayload.type}', bypassing role check for user ${userId}.`);
  }

  // Proceed to send the notification if not returned above
  try {
    const userNotificationsRef = dbRef(db, `user_notifications/${userId}`);
    const newNotificationRef = push(userNotificationsRef);

    const fullPayload: Omit<UserNotification, 'id'> = {
      ...notificationPayload, // This includes navigateTo if present in notificationPayload
      timestamp: serverTimestamp() as unknown as number,
      isRead: false,
    };

    await set(newNotificationRef, fullPayload);
    // console.log(`[sendUserNotification] Notification of type '${notificationPayload.type}' successfully sent to user ${userId}, ID: ${newNotificationRef.key}`);
  } catch (error) {
     console.error(`[sendUserNotification] CRITICAL: Failed to write notification to DB for user ${userId}, type ${notificationPayload.type}:`, error);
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
      const userData = userSnapshot.val();
      return { id: userId, ...userData, roles: userData.roles || [] } as User;
    }
  } catch (error: any) {
    console.error(`Error fetching user ${userId} from RTDB:`, error);
     if (error.code === 'PERMISSION_DENIED') {
       console.error(`RTDB Permission denied fetching user ${userId}.`);
        // Do not throw, allow graceful degradation if only one user fails in a list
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
        updates[`/tasks/${childSnapshot.key}/assignedTo`] = null; // Unassign tasks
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
                updates[`/groups/${groupSnapshot.key}/createdBy`] = null;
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
                updates[`/projects/${projectSnapshot.key}/createdBy`] = null;
            }
        });
    }

    updates[`/users/${targetUserId}`] = null;
    updates[`/attendance/${targetUserId}`] = null;
    updates[`/user_notifications/${targetUserId}`] = null;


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
            if (group.createdBy === currentUser.id) return true;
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
    if (!finalSelectedIds.includes(creatorUserId)) {
        finalSelectedIds.push(creatorUserId);
    }
    membersToStore = finalSelectedIds.length > 0 ? [...new Set(finalSelectedIds)] : null;
  } else if (memberAccess === 'only_me') {
    membersToStore = [creatorUserId];
  } else {
    membersToStore = null;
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
        members: membersToStore || [],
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

    if (currentUser.email !== CEO_EMAIL ) {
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
        if (groupData.createdBy && !finalSelectedIds.includes(groupData.createdBy)) {
            finalSelectedIds.push(groupData.createdBy);
        }
        membersToStore = finalSelectedIds.length > 0 ? [...new Set(finalSelectedIds)] : null;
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
      const data = updatedSnapshot.val();
      return {
        id: groupId,
        ...data,
        members: data.members || [],
        createdBy: data.createdBy,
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

    if (currentUser.email !== CEO_EMAIL) {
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
        // Clean up phase-specific documents as well
        const project = projectsData[projectId] as Project;
        if (project.phases && project.phases.length > 0) {
            project.phases.forEach(phase => {
                updates[`/project_documents_by_phase/${projectId}/${phase.id}`] = null;
            });
        }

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

    // After deleting a group and its projects, remove references from CRM leads
    const allLeads = await getLeads();
    for (const lead of allLeads) {
      let leadNeedsUpdate = false;
      const updatedProjectIds = (lead.projectIds || []).filter(pid => {
        if (projectsInGroupSnapshot.exists() && projectsInGroupSnapshot.val()[pid]) { // Check if project was in the deleted group
          leadNeedsUpdate = true;
          return false; // Remove it
        }
        return true; // Keep it
      });
      if (leadNeedsUpdate) {
        updates[`/crm/leads/${lead.id}/projectIds`] = updatedProjectIds.length > 0 ? updatedProjectIds : null;
      }
    }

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
        phases: projectsData[key].phases || [],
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
    const projectRef = dbRef(db, `projects/${projectId}`);
    const projectSnapshot = await get(projectRef);
    if (projectSnapshot.exists()) {
      let projectData = { id: projectId, ...projectSnapshot.val() } as Project;
      projectData = await ensureProjectHasColumns(projectData); // Ensure columns exist

      return {
        ...projectData,
        members: projectData.members || [],
        phases: projectData.phases || [],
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
    return undefined; // Return undefined on other errors too
  }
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
    phases: [],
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
            phases: savedProjectData.phases || [],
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
  newPhases?: ProjectPhase[],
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
      if (currentUser.roles?.includes('CTO') && canEdit) {
        finalNewMembers.add(currentUser.id);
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
    if (newPhases !== undefined) {
      // Check for removed phases and delete their documents
      const oldPhaseIds = new Set(projectData.phases?.map(p => p.id) || []);
      const currentNewPhaseIds = new Set(newPhases.map(p => p.id)); // Renamed to avoid conflict
      const removedPhaseIds = Array.from(oldPhaseIds).filter(id => !currentNewPhaseIds.has(id));

      if (removedPhaseIds.length > 0) {
        const phaseDocDeletionUpdates: Record<string, null> = {};
        removedPhaseIds.forEach(removedPhaseId => {
            // Remove documents for each category within the removed phase
            docCategoriesConfig.forEach(category => {
                phaseDocDeletionUpdates[`/project_documents_by_phase/${projectId}/${removedPhaseId}/${category.id}`] = null;
            });
        });
        await update(dbRef(db), phaseDocDeletionUpdates);
      }
      updates.phases = newPhases;
    }


    if (newDocCategoryAccess !== undefined && currentUser.email === CEO_EMAIL) {
      updates.docCategoryAccess = newDocCategoryAccess;
    }

    if (newDueDate !== undefined) {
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
          phases: updatedProjectData.phases || [],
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

    // New: Clean up phase-specific documents
    if (projectData.phases && projectData.phases.length > 0) {
      projectData.phases.forEach(phase => {
        docCategoriesConfig.forEach(category => {
            updates[`/project_documents_by_phase/${projectId}/${phase.id}/${category.id}`] = null;
        });
      });
    }


    const tasksSnapshot = await get(query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(projectId)));
    if (tasksSnapshot.exists()) {
      tasksSnapshot.forEach(taskChild => {
        updates[`/tasks/${taskChild.key}`] = null;
        updates[`/task_comments/${taskChild.key}`] = null;
      });
    }
    
    // Clean up CRM lead links
    const allLeads = await getLeads();
    for (const lead of allLeads) {
      if (lead.projectIds && lead.projectIds.includes(projectId)) {
        const updatedProjectIds = lead.projectIds.filter(pid => pid !== projectId);
        updates[`/crm/leads/${lead.id}/projectIds`] = updatedProjectIds.length > 0 ? updatedProjectIds : null;
      }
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
  dueDate?: string | null,
  phaseId?: string | null, // Parameter received
): Promise<Task> => {
  const tasksCollRef = dbRef(db, 'tasks');
  const newProjectTaskRef = push(tasksCollRef);
  const newTaskId = newProjectTaskRef.key;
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
  
  // console.log(`[addTask MOCK-DATA] Received raw phaseId parameter: "${phaseId}" (type: ${typeof phaseId}) for task "${title}"`);

  const newTaskData: Omit<Task, 'id'> & { createdAt: object } = {
    title,
    projectId,
    // Directly use the phaseId parameter. If it's a valid non-empty string, it's used.
    // Otherwise, phaseId will be null, and Firebase RTDB omits fields with null values.
    phaseId: (typeof phaseId === 'string' && phaseId.trim() !== '') ? phaseId.trim() : null,
    description: description || "",
    assignedTo: (assignedTo && assignedTo !== "unassigned") ? assignedTo : null,
    columnId: effectiveColumnId!,
    dueDate: dueDate || null,
    createdAt: serverTimestamp(),
    commentCount: 0,
  };
  // console.log(`[addTask MOCK-DATA] >>> FINAL DATA TO SAVE to tasks/${newTaskId}:`, JSON.stringify(newTaskData, null, 2));
  try {
    await set(newProjectTaskRef, newTaskData);
    const taskSnapshot = await get(newProjectTaskRef);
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
            navigateTo: `/projects/${finalTask.projectId}${finalTask.phaseId ? '/phases/' + finalTask.phaseId : ''}`,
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
    if (updates.hasOwnProperty('phaseId') && updates.phaseId === undefined) {
        finalUpdates.phaseId = null;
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
            (finalUpdates.columnId && finalUpdates.columnId !== originalTaskData.columnId) ||
            (finalUpdates.phaseId !== undefined && finalUpdates.phaseId !== originalTaskData.phaseId)
        );
      }


      if (assigneeChanged && finalUpdates.assignedTo) {
        sendUserNotification(finalUpdates.assignedTo, {
          type: 'task_assignment',
          title: "Task Assigned To You",
          messageSnippet: `Task '${updatedTaskData.title}' has been assigned to you.`,
          entityId: updatedTaskData.id,
          entityName: updatedTaskData.title,
          navigateTo: `/projects/${updatedTaskData.projectId}${updatedTaskData.phaseId ? '/phases/' + updatedTaskData.phaseId : ''}`,
        }).catch(console.error);
      } else if (relevantFieldChangedForCurrentAssignee && updatedTaskData.assignedTo) {
        sendUserNotification(updatedTaskData.assignedTo, {
          type: 'task_update',
          title: "Task Updated",
          messageSnippet: `Task '${updatedTaskData.title}' has been updated.`,
          entityId: updatedTaskData.id,
          entityName: updatedTaskData.title,
          navigateTo: `/projects/${updatedTaskData.projectId}${updatedTaskData.phaseId ? '/phases/' + updatedTaskData.phaseId : ''}`,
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
        navigateTo: `/projects/${originalTaskData.projectId}${originalTaskData.phaseId ? '/phases/' + originalTaskData.phaseId : ''}`,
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
        .map(key => ({ id: key, ...tasksData[key], createdAt: tasksData[key].createdAt || 0 } as Task))
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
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
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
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
  if (!Array.isArray(projectData.columns) || projectData.columns.length === 0) {
    const projectWithDefaultColumns = { ...projectData, columns: DEFAULT_PROJECT_COLUMNS };
    try {
      if (projectData.id) {
        await update(dbRef(db, `projects/${projectData.id}`), { columns: DEFAULT_PROJECT_COLUMNS });
        // console.log(`Project ${projectData.id} updated with default columns.`);
      }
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
  commenter: User,
  entityType: 'task' | 'lead',
  entityId: string,
  entityName: string,
  navigateTo: string
): Promise<void> {
  const mentionRegex = /@([\w\s.-]+)/g;
  let match;
  const mentionedUserIds = new Set<string>();

  // console.log(`[parseMentionsAndNotify] Parsing comment: "${text}" for mentions. Commenter: ${commenter.name}. Entity: ${entityType} - ${entityName}. NavigateTo: ${navigateTo}`);

  while ((match = mentionRegex.exec(text)) !== null) {
    const mentionedName = match[1].trim();
    // console.log(`[parseMentionsAndNotify] Found potential mention in text: "@${mentionedName}"`);
    const foundUser = allUsers.find(u => u.name && u.name.toLowerCase() === mentionedName.toLowerCase());

    if (foundUser) {
      // console.log(`[parseMentionsAndNotify] Matched user: ${foundUser.name} (ID: ${foundUser.id})`);
      if (foundUser.id !== commenter.id) {
        mentionedUserIds.add(foundUser.id);
        // console.log(`[parseMentionsAndNotify] Added ${foundUser.name} to mentionedUserIds for notification.`);
      } else {
        // console.log(`[parseMentionsAndNotify] User ${foundUser.name} mentioned themselves. Skipping notification for self.`);
      }
    } else {
      // console.log(`[parseMentionsAndNotify] No user found matching name: "${mentionedName}"`);
    }
  }

  if (mentionedUserIds.size > 0) {
    const notificationType: UserNotificationType = entityType === 'task' ? 'task_comment_mention' : 'lead_comment_mention';
    const title = entityType === 'task' ? "Mention in Task Comment" : "Mention in Lead Follow-up";

    const messageSnippet = `${commenter.name} mentioned you in a ${entityType === 'task' ? 'comment on' : 'follow-up for'} ${entityName}.`;
    // console.log(`[parseMentionsAndNotify] Preparing to send ${mentionedUserIds.size} notifications. Type: ${notificationType}, Title: ${title}`);

    for (const userId of mentionedUserIds) {
      // console.log(`[parseMentionsAndNotify] Sending mention notification to user ID: ${userId}`);
      sendUserNotification(userId, {
        type: notificationType,
        title: title,
        messageSnippet: messageSnippet,
        commentText: text,
        mentionedBy: commenter.name,
        entityId: entityId,
        entityName: entityName,
        navigateTo: navigateTo, // This should be the correctly formatted path with query params
      }).catch(console.error);
    }
  } else {
    // console.log("[parseMentionsAndNotify] No valid users mentioned (excluding self-mentions).");
  }
}


// --- Task Comments Functions ---
export const addTaskComment = async (
  taskId: string,
  commenter: User,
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
    await set(taskRef, increment(1));

    const taskData = await getTaskById(taskId);
    const allUsers = await getUsers();
    if (taskData && allUsers) {
      parseMentionsAndNotify(
        text,
        allUsers,
        commenter,
        'task',
        taskId,
        taskData.title,
        `/projects/${taskData.projectId}${taskData.phaseId ? '/phases/'+taskData.phaseId : ''}?openCommentsForTask=${taskId}`
      ).catch(console.error);
    } else {
        console.warn("[addTaskComment] Could not fetch task details or all users for mention parsing.");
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
  const commentsRef = dbRef(db, `task_comments/${taskId}`); // Removed orderByChild
  try {
    const snapshot = await get(commentsRef); // Fetch without ordering
    if (snapshot.exists()) {
      const commentsData = snapshot.val();
      const fetchedComments: TaskComment[] = Object.keys(commentsData).map(key => ({
        id: key,
        ...commentsData[key]
      } as TaskComment));
      // Sort client-side
      return fetchedComments.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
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
    finalTargetUserIds = allUsers.map(u => u.id); // Include CEO in "All Users"
  } else {
    finalTargetUserIds = selectedUserIds || [];
  }

  const notificationPayloadBase: Omit<UserNotification, 'id' | 'timestamp' | 'isRead'> = {
    type: 'announcement',
    title: "New Announcement",
    messageSnippet: message.substring(0, 100) + (message.length > 100 ? "..." : ""),
    fullMessage: message,
    announcementId: newAnnouncementId,
    navigateTo: '#',
  };

  const notificationPromises = finalTargetUserIds.map(userId => {
    // Prevent CEO from getting their own announcement if they are the sender and "All Users" is selected
    if (targetType === 'all' && userId === ceoUser.id) {
       // Optionally, one might want the CEO to see their own "All Users" announcement.
       // If so, this condition can be removed or adjusted.
       // For now, assuming CEO doesn't need a notification for an announcement they just sent to everyone including themselves.
       // However, if "Select Users" includes CEO, they will get it.
    }
    return sendUserNotification(userId, notificationPayloadBase);
  });

  await Promise.all(notificationPromises);
};

export const markUserNotificationAsRead = async (userId: string, notificationId: string): Promise<void> => {
  const notificationRef = dbRef(db, `user_notifications/${userId}/${notificationId}`);
  try {
    await update(notificationRef, { isRead: true });
  } catch (error: any) {
    console.error(`Error marking notification ${notificationId} as read for user ${userId}:`, error);
  }
};

export const dismissUserNotification = async (userId: string, notificationId: string): Promise<void> => {
  const notificationRef = dbRef(db, `user_notifications/${userId}/${notificationId}`);
  try {
    await remove(notificationRef);
  } catch (error: any) {
    console.error(`Error dismissing notification ${notificationId} for user ${userId}:`, error);
  }
};

export const dismissAllUserNotifications = async (userId: string): Promise<void> => {
  const userNotificationsPath = `user_notifications/${userId}`;
  try {
    const snapshot = await get(dbRef(db, userNotificationsPath));
    if (snapshot.exists()) {
        const updates: Record<string, null> = {};
        snapshot.forEach(childSnapshot => {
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
export const addLead = async (leadData: Omit<Lead, 'id' | 'createdAt' | 'commentCount' | 'createdBy'>, creatorId: string): Promise<Lead> => {
  const leadsRef = dbRef(db, 'crm/leads');
  const newLeadRef = push(leadsRef);
  const newLeadId = newLeadRef.key;
  if (!newLeadId) throw new Error("Failed to generate lead ID");

  const fullLeadData: Omit<Lead, 'id'> & { createdAt: object } = {
    ...leadData,
    createdBy: creatorId,
    projectIds: leadData.projectIds || [],
    createdAt: serverTimestamp(),
    commentCount: 0,
    lastContactBy: leadData.lastContactDate ? creatorId : null,
  };

  try {
    await set(newLeadRef, fullLeadData);
    const leadSnapshot = await get(newLeadRef);
    if (leadSnapshot.exists()) {
      const data = leadSnapshot.val();
      return { id: newLeadId, ...data, projectIds: data.projectIds || [], createdAt: data.createdAt || 0, createdBy: data.createdBy } as Lead;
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
          createdBy: leadsData[key].createdBy, // Ensure createdBy is fetched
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
      return { id: leadId, ...data, projectIds: data.projectIds || [], createdAt: data.createdAt || 0, createdBy: data.createdBy } as Lead;
    }
    return undefined;
  } catch (error: any) {
    console.error(`Error fetching lead ${leadId} from RTDB:`, error);
     if (error.code === 'PERMISSION_DENIED') {
      console.error(`RTDB Permission denied fetching lead ${leadId}.`);
       throw error;
    }
    return undefined;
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

    if (updates.hasOwnProperty('lastContactDate')) {
      if (updates.lastContactDate) {
        finalUpdates.lastContactBy = currentUserId;
      } else {
        finalUpdates.lastContactBy = null;
      }
    }

    if (updates.hasOwnProperty('projectIds')) {
      finalUpdates.projectIds = Array.isArray(updates.projectIds) ? updates.projectIds : [];
    }


    await update(leadRef, finalUpdates);
    const updatedSnapshot = await get(leadRef);
    if (updatedSnapshot.exists()) {
      const data = updatedSnapshot.val();
      return { id: leadId, ...data, projectIds: data.projectIds || [], createdAt: data.createdAt || 0, createdBy: data.createdBy } as Lead;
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
  updates[`/crm_lead_comments/${leadId}`] = null;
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
    updates[`/crm_lead_comments/${id}`] = null;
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
  currentUserId: string
): Promise<void> => {
  const updates: Record<string, any> = {};
  leadIds.forEach(id => {
    updates[`/crm/leads/${id}/status`] = newStatus;
    updates[`/crm/leads/${id}/lastContactDate`] = serverTimestamp(); // Also update last contact on bulk status change
    updates[`/crm/leads/${id}/lastContactBy`] = currentUserId;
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
  commenter: User,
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

    const leadRef = dbRef(db, `crm/leads/${leadId}`);
    await update(leadRef, {
      commentCount: increment(1),
      lastContactDate: serverTimestamp(),
      lastContactBy: commenter.id,
    });

    const leadData = await getLeadById(leadId);
    const allUsers = await getUsers();
    if (leadData && allUsers) {
      parseMentionsAndNotify(
        text,
        allUsers,
        commenter,
        'lead',
        leadId,
        leadData.clientName,
        `/crm?openCommentsForLead=${leadId}`
      ).catch(console.error);
    } else {
        console.warn("[addLeadComment] Could not fetch lead details or all users for mention parsing.");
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
  const commentsRef = dbRef(db, `crm_lead_comments/${leadId}`); // Removed orderByChild
  try {
    const snapshot = await get(commentsRef); // Fetch without ordering
    if (snapshot.exists()) {
      const commentsData = snapshot.val();
      const fetchedComments: LeadComment[] = Object.keys(commentsData).map(key => ({
        id: key,
        ...commentsData[key]
      } as LeadComment));
      // Sort client-side
      return fetchedComments.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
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
  phaseId: string, // Added phaseId
  categoryId: string,
  documentData: Pick<ProjectDocument, 'fileName' | 'description' | 'uploadedBy' | 'uploadedByName'>
): Promise<ProjectDocument> => {
  const docsMetadataPath = `project_documents_by_phase/${projectId}/${phaseId}/${categoryId}`; // Updated path
  const newDocRef = push(dbRef(db, docsMetadataPath));
  const newDocId = newDocRef.key;

  if (!newDocId) {
    throw new Error("Failed to generate document ID for metadata.");
  }

  const docPayload: Partial<Omit<ProjectDocument, 'id' | 'projectId' | 'categoryId' | 'phaseId'>> & { uploadedAt: object, status: string, downloadURL: string } = {
    fileName: documentData.fileName.trim(),
    uploadedBy: documentData.uploadedBy,
    uploadedByName: documentData.uploadedByName,
    uploadedAt: serverTimestamp(),
    status: "processing",
    downloadURL: "placeholder_link_pending_gdrive_creation",
  };

  if (documentData.description && documentData.description.trim()) {
    docPayload.description = documentData.description.trim();
  } else {
    docPayload.description = null;
  }

  await set(newDocRef, docPayload);

  try {
    const siteSettingsSnapshot = await get(dbRef(db, 'site_settings'));
    const siteSettings = siteSettingsSnapshot.exists() ? siteSettingsSnapshot.val() as SiteSettings : null;
    const appsScriptUrl = siteSettings?.appsScriptWebAppUrl;

    const payloadToAppsScript = {
      projectId: projectId,
      phaseId: phaseId, // Include phaseId in payload to Apps Script
      categoryId: categoryId,
      documentId: newDocId,
      fileName: docPayload.fileName,
      description: docPayload.description || "",
    };

    if (appsScriptUrl) {
      const response = await fetch(appsScriptUrl, {
        method: 'POST',
        mode: 'cors',
        cache: 'no-cache',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payloadToAppsScript),
      });

      if (!response.ok) {
        const errorText = await response.text();
        const errorMessage = `Apps Script HTTP Error: ${response.status} ${errorText.substring(0,200)}`;
        console.error(`[addProjectDocumentMetadata] Apps Script call failed: ${errorMessage}`);
        await update(newDocRef, { status: "failed_gdrive_creation", error: errorMessage });
        throw new Error(`Failed to trigger document creation. Server script error. Details: ${errorMessage}. Check browser console for detailed steps. Ensure Apps Script is deployed with 'Anyone' access and CORS is handled.`);
      } else {
        const appsScriptResponse = await response.json();
        if (appsScriptResponse.status === 'error') {
            const scriptErrorMessage = `Apps Script Internal Error: ${String(appsScriptResponse.message).substring(0,200)}`;
            console.error(`[addProjectDocumentMetadata] Apps Script reported an error: ${scriptErrorMessage}`);
            await update(newDocRef, { status: "failed_gdrive_creation", error: scriptErrorMessage });
            throw new Error(`Google Apps Script reported an error during document creation: ${scriptErrorMessage}. Check Apps Script Execution Logs for more details.`);
        }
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
    } else {
     errorDetails = `Client-side error during Apps Script call: ${String(error.message || error).substring(0,200)}`;
    }
    try {
     await update(newDocRef, { status: "failed_gdrive_creation", error: errorDetails });
    } catch (updateError) {
     console.error("[addProjectDocumentMetadata] Failed to update error status in Firebase after fetch error:", updateError);
    }
    throw new Error(`Failed to process document creation. Likely an issue with Apps Script or Network. Check browser console for detailed steps. Original Error: ${error.message || 'Unknown fetch error'}`);
  }

  const snapshot = await get(newDocRef);
  if (snapshot.exists()) {
    return {
      id: newDocId,
      projectId,
      phaseId, // Include phaseId in returned document
      categoryId,
      ...snapshot.val()
    } as ProjectDocument;
  }
  throw new Error("Failed to retrieve document metadata after processing.");
};


export const getProjectDocuments = async (projectId: string, phaseId: string, categoryId: string): Promise<ProjectDocument[]> => {
  const categoryDocsRef = query(dbRef(db, `project_documents_by_phase/${projectId}/${phaseId}/${categoryId}`), orderByChild('uploadedAt')); // Updated path
  try {
    const snapshot = await get(categoryDocsRef);
    if (snapshot.exists()) {
      const docsData = snapshot.val();
      return Object.keys(docsData).map(key => ({
        id: key,
        projectId,
        phaseId, // Include phaseId
        categoryId,
        ...docsData[key]
      } as ProjectDocument)).sort((a,b) => (b.uploadedAt || 0) - (a.uploadedAt || 0));
    }
    return [];
  } catch (error: any) {
    console.error(`Error fetching documents for project ${projectId}, phase ${phaseId}, category ${categoryId} from RTDB:`, error);
     if (error.code === 'PERMISSION_DENIED') {
       console.error(`RTDB Permission denied fetching documents for project ${projectId}, phase ${phaseId}, category ${categoryId}.`);
       throw error;
    }
    return [];
  }
};

export const deleteProjectDocumentMetadata = async (
  projectId: string,
  phaseId: string, // Added phaseId
  categoryId: string,
  documentId: string
): Promise<void> => {
  const docRef = dbRef(db, `project_documents_by_phase/${projectId}/${phaseId}/${categoryId}/${documentId}`); // Updated path
  try {
    await remove(docRef);
  } catch (error: any) {
    console.error(`Error deleting document metadata ${documentId} for project ${projectId}, phase ${phaseId}, category ${categoryId} from RTDB:`, error);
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

export const updateSiteSettings = async (adminUser: User, newSettings: Partial<SiteSettings>): Promise<void> => {
  if (adminUser.email !== CEO_EMAIL ) {
    throw new Error("Unauthorized: Only designated administrators can update site settings.");
  }
  try {
    const updates: Record<string, any> = {};
    if (newSettings.hasOwnProperty('logoUrl')) {
        updates['logoUrl'] = newSettings.logoUrl || null;
    }
    if (newSettings.hasOwnProperty('googleDriveDocFolderUrl')) {
        updates['googleDriveDocFolderUrl'] = newSettings.googleDriveDocFolderUrl || null;
    }
    if (newSettings.hasOwnProperty('appsScriptWebAppUrl')) {
        updates['appsScriptWebAppUrl'] = newSettings.appsScriptWebAppUrl || null;
    }
    if (newSettings.hasOwnProperty('notificationSettings')) {
        updates['notificationSettings'] = newSettings.notificationSettings?.map(s => ({...s, allowedRoles: s.allowedRoles || []})) || DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []}));
    }
    if (newSettings.hasOwnProperty('globalNotificationToneDataUri')) {
        updates['globalNotificationToneDataUri'] = newSettings.globalNotificationToneDataUri || null;
    }
    if (newSettings.hasOwnProperty('globalNotificationToneFileName')) {
        updates['globalNotificationToneFileName'] = newSettings.globalNotificationToneFileName || null;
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

// --- CGO Target and Progress Functions ---
// financialYearId is a string like "YYYY-MM" (e.g., "2024-03" for FY starting April 2024)
export const setCgoYearlyTarget = async (financialYearId: string, amount: number, ceoId: string): Promise<void> => {
  if (!ceoId) throw new Error("CEO ID is required to set target.");
  const targetRef = dbRef(db, `cgo_targets/${financialYearId}`);
  try {
    await set(targetRef, {
      amount,
      updatedBy: ceoId,
      updatedAt: serverTimestamp(),
    });
  } catch (error: any) {
    console.error(`Error setting CGO target for financial year ${financialYearId}:`, error);
    throw error;
  }
};

export const updateCgoYearlyProgress = async (financialYearId: string, cgoUserId: string, achievedAmount: number): Promise<void> => {
  const progressRef = dbRef(db, `cgo_progress/${financialYearId}/${cgoUserId}`);
  try {
    await update(progressRef, { // Use update instead of set to preserve other fields if they exist
      achievedAmount,
      updatedAt: serverTimestamp(),
    });
  } catch (error: any) {
    console.error(`Error updating CGO progress for financial year ${financialYearId}, user ${cgoUserId}:`, error);
    throw error;
  }
};

export const getCgoYearlyTarget = async (financialYearId: string): Promise<CgoYearlyTarget | null> => {
  const targetRef = dbRef(db, `cgo_targets/${financialYearId}`);
  try {
    const snapshot = await get(targetRef);
    if (snapshot.exists()) {
      return { id: financialYearId, ...snapshot.val() } as CgoYearlyTarget;
    }
    return null;
  } catch (error: any) {
    console.error(`Error fetching CGO yearly target for financial year ${financialYearId}:`, error);
    return null;
  }
};

export const getCgoYearlyProgress = async (financialYearId: string, cgoUserId: string): Promise<CgoYearlyProgress | null> => {
  const progressRef = dbRef(db, `cgo_progress/${financialYearId}/${cgoUserId}`);
  try {
    const snapshot = await get(progressRef);
    if (snapshot.exists()) {
      return { financialYearId, cgoUserId, ...snapshot.val() } as CgoYearlyProgress;
    }
    return null;
  } catch (error: any) {
    console.error(`Error fetching CGO yearly progress for financial year ${financialYearId}, user ${cgoUserId}:`, error);
    return null;
  }
};


