

import type { User, Group, Project, Task, ProjectColumn, Announcement, UserNotification, GroupMemberAccess, TaskComment, Lead, LeadStatus, LeadComment, ProjectDocument, SiteSettings, NotificationSetting, UserNotificationType, UserRole, AttendanceLog, ProjectPhase, CgoYearlyTarget, CgoYearlyProgress } from '@/types';
import { ALL_AVAILABLE_ROLES, PROJECT_PHASE_STATUSES } from '@/types'; 
import { db, firestoreDB, storage } from '@/lib/firebase'; // Added firestoreDB and storage
import { ref as dbRefRt, get as getRt, set as setRt, update as updateRt, remove as removeRt, push as pushRt, serverTimestamp as serverTimestampRt, query as queryRt, orderByChild as orderByChildRt, equalTo as equalToRt, type Unsubscribe, off, increment } from 'firebase/database';
import { collection, doc, addDoc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query as queryFs, where, orderBy as orderByFs, serverTimestamp as serverTimestampFs, writeBatch, Timestamp } from 'firebase/firestore'; // Firestore imports
import { ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage"; // Storage imports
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
    if (category.defaultAccess && category.id !== 'invoices') { 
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
  userId: string, 
  notificationPayload: Omit<UserNotification, 'id' | 'timestamp' | 'isRead'>
): Promise<void> => {
  if (!userId) {
    console.warn("[sendUserNotification] Attempted to send notification to undefined userId for payload:", notificationPayload);
    return;
  }

  if (notificationPayload.type !== 'task_comment_mention' && notificationPayload.type !== 'lead_comment_mention') {
    try {
      const siteSettingsSnapshot = await getRt(dbRefRt(db, 'site_settings'));
      const userSnapshot = await getRt(dbRefRt(db, `users/${userId}`));

      let currentSiteSettings: SiteSettings;
      if (siteSettingsSnapshot.exists()) {
        currentSiteSettings = siteSettingsSnapshot.val() as SiteSettings;
      } else {
        currentSiteSettings = {
          notificationSettings: DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []}))
        };
      }

      if (!userSnapshot.exists()) {
        return;
      }

      const userToNotify = userSnapshot.val() as User;
      const userRoles = userToNotify.roles || [];
      const effectiveNotificationSettings = currentSiteSettings?.notificationSettings || DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []}));
      const notificationTypeSetting = effectiveNotificationSettings.find(
        s => s.type === notificationPayload.type
      );

      if (!notificationTypeSetting) return;
      if (notificationTypeSetting.allowedRoles && notificationTypeSetting.allowedRoles.length > 0) {
        const canReceive = userRoles.some(role => (notificationTypeSetting.allowedRoles || []).includes(role as UserRole));
        if (!canReceive) return;
      } else {
        return;
      }
    } catch (error) {
      console.error(`[sendUserNotification] Error checking preferences for user ${userId}, type ${notificationPayload.type}:`, error);
      return;
    }
  }

  try {
    const userNotificationsRef = dbRefRt(db, `user_notifications/${userId}`);
    const newNotificationRef = pushRt(userNotificationsRef);
    const fullPayload: Omit<UserNotification, 'id'> = {
      ...notificationPayload, 
      timestamp: serverTimestampRt() as unknown as number,
      isRead: false,
    };
    await setRt(newNotificationRef, fullPayload);
  } catch (error) {
     console.error(`[sendUserNotification] CRITICAL: Failed to write notification to DB for user ${userId}, type ${notificationPayload.type}:`, error);
  }
};

// --- User Management Functions ---
export const getUsers = async (): Promise<User[]> => {
  try {
    const usersSnapshot = await getRt(dbRefRt(db, 'users'));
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
       throw error;
    }
    return [];
  }
};

export const getUserById = async (userId?: string): Promise<User | undefined> => {
  if (!userId || userId === "unassigned") return undefined;
  try {
    const userSnapshot = await getRt(dbRefRt(db, `users/${userId}`));
    if (userSnapshot.exists()) {
      const userData = userSnapshot.val();
      return { id: userId, ...userData, roles: userData.roles || [] } as User;
    }
  } catch (error: any) {
    console.error(`Error fetching user ${userId} from RTDB:`, error);
  }
  return undefined;
};

export const updateUserRoles = async (userId: string, newRolesArray?: UserRole[]): Promise<User | undefined> => {
  const userToUpdateRef = dbRefRt(db, `users/${userId}`);
  try {
    const snapshot = await getRt(userToUpdateRef);
    if (!snapshot.exists()) throw new Error("User not found.");
    const rolesToStore = (newRolesArray && newRolesArray.length > 0) ? newRolesArray : null;
    await updateRt(userToUpdateRef, { roles: rolesToStore });
    const updatedUserSnapshot = await getRt(userToUpdateRef);
    if (updatedUserSnapshot.exists()) {
        const updatedData = updatedUserSnapshot.val();
        return { id: userId, ...updatedData, roles: updatedData.roles || [] } as User;
    }
  } catch (error: any) {
    throw error;
  }
  return undefined;
};

export const adminUpdateUser = async (adminUser: User, targetUserId: string, newName: string): Promise<User | undefined> => {
  if (adminUser.email !== CEO_EMAIL ) throw new Error("Unauthorized: Only CEO can perform this action.");
  const targetUserRef = dbRefRt(db, `users/${targetUserId}`);
  try {
    const snapshot = await getRt(targetUserRef);
    if (!snapshot.exists()) throw new Error("Target user not found.");
    await updateRt(targetUserRef, { name: newName });
    const updatedSnapshot = await getRt(targetUserRef);
    if (updatedSnapshot.exists()) {
      const updatedData = updatedSnapshot.val();
      return { id: targetUserId, ...updatedData, roles: updatedData.roles || [] } as User;
    }
  } catch (error: any) {
    throw error;
  }
  return undefined;
};

export const deleteUser = async (adminUser: User, targetUserId: string): Promise<boolean> => {
  if (adminUser.email !== CEO_EMAIL ) throw new Error("Unauthorized: Only CEO can perform this action.");
  const targetUserRef = dbRefRt(db, `users/${targetUserId}`);
  try {
    const snapshot = await getRt(targetUserRef);
    if (!snapshot.exists()) throw new Error("User not found.");
    const updates: Record<string, any> = {};
    const tasksQuery = queryRt(dbRefRt(db, 'tasks'), orderByChildRt('assignedTo'), equalToRt(targetUserId));
    const tasksSnapshot = await getRt(tasksQuery);
    if (tasksSnapshot.exists()) {
      tasksSnapshot.forEach(childSnapshot => {
        updates[`/tasks/${childSnapshot.key}/assignedTo`] = null; 
      });
    }
    const groupsSnapshot = await getRt(dbRefRt(db, 'groups'));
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
    const projectsSnapshot = await getRt(dbRefRt(db, 'projects'));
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
    await updateRt(dbRefRt(db), updates);
    return true;
  } catch (error: any) {
    throw error;
  }
};

// --- Group Management Functions ---
export const getGroups = async (currentUser: User | null): Promise<Group[]> => {
  try {
    const groupsSnapshot = await getRt(dbRefRt(db, 'groups'));
    if (groupsSnapshot.exists()) {
      const groupsData = groupsSnapshot.val();
      const allGroups = Object.keys(groupsData).map(key => ({
        id: key, ...groupsData[key], memberAccess: groupsData[key].memberAccess || 'all',
        members: groupsData[key].members || [], createdBy: groupsData[key].createdBy,
      } as Group));
      if (!currentUser || currentUser.email === CEO_EMAIL ) return allGroups.sort((a, b) => a.name.localeCompare(b.name));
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
    if (error.code === 'PERMISSION_DENIED') console.error("RTDB Permission denied while fetching groups.");
    throw error;
  }
};

export const getGroupById = async (groupId: string): Promise<Group | undefined> => {
  try {
    const groupSnapshot = await getRt(dbRefRt(db, `groups/${groupId}`));
    if (groupSnapshot.exists()) {
      const groupData = groupSnapshot.val();
      return { id: groupId, ...groupData, memberAccess: groupData.memberAccess || 'all',
        members: groupData.members || [], createdBy: groupData.createdBy,
      } as Group;
    }
    return undefined;
  } catch (error: any) {
    if (error.code === 'PERMISSION_DENIED') console.error(`RTDB Permission denied fetching group ${groupId}.`);
  }
  return undefined;
};

export const addGroup = async (
  groupName: string, description: string | undefined, creatorUserId: string,
  memberAccess: GroupMemberAccess, selectedMemberIds?: string[]
): Promise<Group> => {
  const groupsRef = dbRefRt(db, 'groups');
  const newGroupRef = pushRt(groupsRef);
  const newGroupId = newGroupRef.key;
  if (!newGroupId) throw new Error("Failed to generate group ID");
  let membersToStore: string[] | null = null;
  if (memberAccess === 'selected') {
    const finalSelectedIds = selectedMemberIds && selectedMemberIds.length > 0 ? [...selectedMemberIds] : [];
    if (!finalSelectedIds.includes(creatorUserId)) finalSelectedIds.push(creatorUserId);
    membersToStore = finalSelectedIds.length > 0 ? [...new Set(finalSelectedIds)] : null;
  } else if (memberAccess === 'only_me') {
    membersToStore = [creatorUserId];
  } else {
    membersToStore = null;
  }
  const newGroupData: Omit<Group, 'id'> = {
    name: groupName, description: description || "", createdBy: creatorUserId,
    memberAccess: memberAccess, members: membersToStore,
  };
  try {
    await setRt(newGroupRef, newGroupData);
    return { id: newGroupId, ...newGroupData, members: membersToStore || [] };
  } catch (error: any) {
    throw error;
  }
};

export const editGroup = async (
  currentUser: User, groupId: string, newName: string, newDescription?: string,
  newMemberAccess?: GroupMemberAccess, newSelectedMemberIds?: string[]
): Promise<Group | undefined> => {
  const groupRef = dbRefRt(db, `groups/${groupId}`);
  try {
    const groupSnapshot = await getRt(groupRef);
    if (!groupSnapshot.exists()) throw new Error("Group not found.");
    const groupData = {id: groupId, ...groupSnapshot.val()} as Group;
    if (currentUser.email !== CEO_EMAIL ) throw new Error("Unauthorized: You do not have permission to edit this group.");
    const updates: Partial<Omit<Group, 'id' | 'createdBy'>> = { name: newName, description: newDescription || "" };
    if (newMemberAccess) {
      updates.memberAccess = newMemberAccess;
      let membersToStore: string[] | null = null;
      if (newMemberAccess === 'selected') {
        const finalSelectedIds = newSelectedMemberIds && newSelectedMemberIds.length > 0 ? [...newSelectedMemberIds] : [];
        if (groupData.createdBy && !finalSelectedIds.includes(groupData.createdBy)) finalSelectedIds.push(groupData.createdBy);
        membersToStore = finalSelectedIds.length > 0 ? [...new Set(finalSelectedIds)] : null;
      } else if (newMemberAccess === 'only_me' && groupData.createdBy) {
        membersToStore = [groupData.createdBy];
      } else if (newMemberAccess === 'all') {
        membersToStore = null;
      }
      updates.members = membersToStore;
    }
    await updateRt(groupRef, updates);
    const updatedSnapshot = await getRt(groupRef);
    if (updatedSnapshot.exists()) {
      const data = updatedSnapshot.val();
      return { id: groupId, ...data, members: data.members || [], createdBy: data.createdBy } as Group;
    }
  } catch (error: any) {
    throw error;
  }
  return undefined;
};

export const deleteGroup = async (currentUser: User, groupId: string): Promise<boolean> => {
  const groupRef = dbRefRt(db, `groups/${groupId}`);
  try {
    const groupSnapshot = await getRt(groupRef);
    if (!groupSnapshot.exists()) throw new Error("Group not found.");
    if (currentUser.email !== CEO_EMAIL) throw new Error("Unauthorized: You do not have permission to delete this group.");
    const projectsInGroupQuery = queryRt(dbRefRt(db, 'projects'), orderByChildRt('groupId'), equalToRt(groupId));
    const projectsInGroupSnapshot = await getRt(projectsInGroupQuery);
    const updates: Record<string, any> = {};
    if (projectsInGroupSnapshot.exists()) {
      const projectsData = projectsInGroupSnapshot.val();
      const projectDeletionPromises: Promise<void>[] = [];
      Object.keys(projectsData).forEach(projectId => {
        updates[`/projects/${projectId}`] = null;
        const project = projectsData[projectId] as Project;
        if (project.phases && project.phases.length > 0) {
            project.phases.forEach(phase => { // Delete Firestore documents for each phase
                docCategoriesConfig.forEach(async category => {
                    const firestoreDocsPath = `projects/${projectId}/phases/${phase.id}/categories/${category.id}/documents`;
                    const firestoreDocsQuery = queryFs(collection(firestoreDB, firestoreDocsPath));
                    const firestoreDocsSnapshot = await getDocs(firestoreDocsQuery);
                    firestoreDocsSnapshot.forEach(docSnap => {
                        // Additionally delete linked images from Firebase Storage
                        const docData = docSnap.data() as ProjectDocument;
                        if (docData.imageStoragePath) {
                           deleteObject(storageRef(storage, docData.imageStoragePath)).catch(e => console.error(`Failed to delete image ${docData.imageStoragePath} for deleted doc ${docSnap.id}`,e));
                        }
                        deleteDoc(doc(firestoreDB, firestoreDocsPath, docSnap.id)).catch(e => console.error(`Failed to delete Firestore doc ${docSnap.id}`, e));
                    });
                });
            });
        }
        const tasksQuery = queryRt(dbRefRt(db, 'tasks'), orderByChildRt('projectId'), equalToRt(projectId));
        projectDeletionPromises.push(
          getRt(tasksQuery).then(tasksSnapshot => {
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
    const allLeads = await getLeads();
    for (const lead of allLeads) {
      let leadNeedsUpdate = false;
      const updatedProjectIds = (lead.projectIds || []).filter(pid => {
        if (projectsInGroupSnapshot.exists() && projectsInGroupSnapshot.val()[pid]) {
          leadNeedsUpdate = true; return false; 
        }
        return true; 
      });
      if (leadNeedsUpdate) {
        updates[`/crm/leads/${lead.id}/projectIds`] = updatedProjectIds.length > 0 ? updatedProjectIds : null;
      }
    }
    await updateRt(dbRefRt(db), updates);
    return true;
  } catch (error: any) {
    throw error;
  }
};

// --- Project Management Functions ---
export const getAllProjects = async (): Promise<Project[]> => {
  try {
    const projectsSnapshot = await getRt(dbRefRt(db, 'projects'));
    if (projectsSnapshot.exists()) {
      const projectsData = projectsSnapshot.val();
      return Object.keys(projectsData).map(key => ({
        id: key, ...projectsData[key], members: projectsData[key].members || [],
        columns: projectsData[key].columns || DEFAULT_PROJECT_COLUMNS, phases: projectsData[key].phases || [],
        docCategoryAccess: projectsData[key].docCategoryAccess || DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS,
        createdBy: projectsData[key].createdBy, createdAt: projectsData[key].createdAt || 0, dueDate: projectsData[key].dueDate || null,
      } as Project));
    }
    return [];
  } catch (error: any) {
    if (error.code === 'PERMISSION_DENIED') throw error;
    return [];
  }
};

export const getProjectById = async (projectId: string): Promise<Project | undefined> => {
  try {
    const projectRef = dbRefRt(db, `projects/${projectId}`);
    const projectSnapshot = await getRt(projectRef);
    if (projectSnapshot.exists()) {
      let projectData = { id: projectId, ...projectSnapshot.val() } as Project;
      projectData = await ensureProjectHasColumns(projectData); 
      return { ...projectData, members: projectData.members || [], phases: projectData.phases || [],
        docCategoryAccess: projectData.docCategoryAccess || DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS,
        createdBy: projectData.createdBy, createdAt: projectData.createdAt || 0, dueDate: projectData.dueDate || null,
      } as Project;
    }
    return undefined;
  } catch (error: any) {
    if (error.code === 'PERMISSION_DENIED') throw error;
    return undefined; 
  }
};

export const addProject = async (
  projectName: string, groupId: string, description: string | undefined, initialMembers: string[],
  creatorUserId: string, creatorRoles?: UserRole[], dueDate?: string | null,
): Promise<Project> => {
  const projectsRef = dbRefRt(db, 'projects');
  const newProjectRef = pushRt(projectsRef);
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
    name: projectName, groupId, description: description || "", members: Array.from(finalMembers),
    columns: DEFAULT_PROJECT_COLUMNS, phases: [], createdBy: creatorUserId,
    docCategoryAccess: DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS, createdAt: serverTimestampRt(), dueDate: dueDate || null,
  };
  try {
    await setRt(newProjectRef, newProjectData);
    const projectSnapshot = await getRt(newProjectRef);
    if (projectSnapshot.exists()) {
        const savedProjectData = projectSnapshot.val();
        const finalProject = { id: newProjectId, ...savedProjectData, members: savedProjectData.members || [],
            phases: savedProjectData.phases || [], createdBy: savedProjectData.createdBy,
            createdAt: savedProjectData.createdAt || 0,
        } as Project;
        for (const memberId of finalMembers) {
          if (memberId !== creatorUserId) {
            sendUserNotification(memberId, { type: 'project_assignment', title: "Added to Project",
              messageSnippet: `You have been added to project: ${projectName}`, entityId: newProjectId,
              entityName: projectName, navigateTo: `/projects/${newProjectId}`,
            }).catch(console.error);
          }
        }
        return finalProject;
    }
    throw new Error("Failed to confirm project creation.");
  } catch (error: any) {
    throw error;
  }
};

export const editProject = async (
  currentUser: User, projectId: string, newName: string, newDescription?: string, newMembersInput?: string[],
  newColumns?: ProjectColumn[], newDocCategoryAccess?: Record<string, UserRole[]>, newDueDate?: string | null, newPhases?: ProjectPhase[],
): Promise<Project | undefined> => {
  const projectRef = dbRefRt(db, `projects/${projectId}`);
  try {
    const projectSnapshot = await getRt(projectRef);
    if (!projectSnapshot.exists()) throw new Error("Project not found.");
    const projectData = {id: projectId, ...projectSnapshot.val()} as Project;
    const parentGroup = projectData.groupId ? await getGroupById(projectData.groupId) : null;
    let canEdit = false;
    if (currentUser.email === CEO_EMAIL) canEdit = true;
    else if (currentUser.roles?.includes('CTO')) {
       if ( (parentGroup && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME && projectData.groupId === parentGroup.id) ) canEdit = true;
    }
    if (!canEdit) throw new Error("Unauthorized: You do not have permission to edit this project.");
    const updates: Partial<Omit<Project, 'id' | 'createdBy' | 'createdAt'>> = { name: newName, description: newDescription || ""  };
    if (newMembersInput !== undefined) {
      let finalNewMembers = new Set<string>(newMembersInput);
      if (currentUser.roles?.includes('CTO') && canEdit) {
        finalNewMembers.add(currentUser.id);
        try {
            const allUsers = await getUsers();
            const ceo = allUsers.find(u => u.email === CEO_EMAIL || u.roles?.includes('CEO'));
            const cgoUsers = allUsers.filter(u => u.roles?.includes('CGO'));
            if (ceo && (projectData.members?.includes(ceo.id) || newMembersInput.includes(ceo.id)) ) finalNewMembers.add(ceo.id);
            cgoUsers.forEach(cgo => { if (projectData.members?.includes(cgo.id) || newMembersInput.includes(cgo.id)) finalNewMembers.add(cgo.id); });
        } catch (e) { console.error("Error fetching users to ensure CEO/CGO in CTO edited project:", e); }
      }
      updates.members = Array.from(finalNewMembers);
      const oldMembers = new Set(projectData.members || []);
      const newlyAddedMembers = Array.from(finalNewMembers).filter(id => !oldMembers.has(id) && id !== currentUser.id);
      for (const memberId of newlyAddedMembers) {
        sendUserNotification(memberId, { type: 'project_assignment', title: "Added to Project",
          messageSnippet: `You have been added to project: ${newName}`, entityId: projectId,
          entityName: newName, navigateTo: `/projects/${projectId}`,
        }).catch(console.error);
      }
    }
    if (newColumns !== undefined) updates.columns = newColumns;
    if (newPhases !== undefined) {
      const oldPhaseIds = new Set(projectData.phases?.map(p => p.id) || []);
      const currentNewPhaseIds = new Set(newPhases.map(p => p.id)); 
      const removedPhaseIds = Array.from(oldPhaseIds).filter(id => !currentNewPhaseIds.has(id));
      if (removedPhaseIds.length > 0) {
        const batch = writeBatch(firestoreDB);
        removedPhaseIds.forEach(removedPhaseId => {
            docCategoriesConfig.forEach(async category => {
                const firestoreDocsPath = `projects/${projectId}/phases/${removedPhaseId}/categories/${category.id}/documents`;
                const firestoreDocsQuery = queryFs(collection(firestoreDB, firestoreDocsPath));
                const firestoreDocsSnapshot = await getDocs(firestoreDocsQuery);
                firestoreDocsSnapshot.forEach(docSnap => {
                    const docData = docSnap.data() as ProjectDocument;
                    if (docData.imageStoragePath) {
                       deleteObject(storageRef(storage, docData.imageStoragePath)).catch(e => console.error(`Failed to delete image ${docData.imageStoragePath} for deleted phase doc ${docSnap.id}`,e));
                    }
                    batch.delete(doc(firestoreDB, firestoreDocsPath, docSnap.id));
                });
            });
        });
        await batch.commit().catch(e => console.error("Error batch deleting Firestore documents for removed phases:", e));
      }
      updates.phases = newPhases;
    }
    if (newDocCategoryAccess !== undefined && currentUser.email === CEO_EMAIL) updates.docCategoryAccess = newDocCategoryAccess;
    if (newDueDate !== undefined) updates.dueDate = newDueDate;
    await updateRt(projectRef, updates);
    const updatedSnapshot = await getRt(projectRef);
    if (updatedSnapshot.exists()) {
      const updatedProjectData = updatedSnapshot.val();
      return { id: projectId, ...updatedProjectData, members: updatedProjectData.members || [],
          columns: updatedProjectData.columns || DEFAULT_PROJECT_COLUMNS, phases: updatedProjectData.phases || [],
          docCategoryAccess: updatedProjectData.docCategoryAccess || DEFAULT_DOC_CATEGORY_ACCESS_FOR_NEW_PROJECTS,
          createdAt: updatedProjectData.createdAt || 0, createdBy: updatedProjectData.createdBy, dueDate: updatedProjectData.dueDate || null,
      } as Project;
    }
  } catch (error: any) {
    throw error;
  }
  return undefined;
};

export const deleteProject = async (currentUser: User, projectId: string): Promise<boolean> => {
  try {
    const projectSnapshot = await getRt(dbRefRt(db, `projects/${projectId}`));
    if (!projectSnapshot.exists()) throw new Error("Project not found.");
    const projectData = {id: projectId, ...projectSnapshot.val()} as Project;
    const parentGroup = projectData.groupId ? await getGroupById(projectData.groupId) : null;
    let canDelete = false;
    if (currentUser.email === CEO_EMAIL) canDelete = true;
    else if (currentUser.roles?.includes('CTO')) {
      if ( (parentGroup && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME && projectData.groupId === parentGroup.id) ) canDelete = true;
    }
    if (!canDelete) throw new Error("Unauthorized: You do not have permission to delete this project.");
    const updates: Record<string, any> = {};
    updates[`/projects/${projectId}`] = null;
    if (projectData.phases && projectData.phases.length > 0) {
      const batch = writeBatch(firestoreDB);
      projectData.phases.forEach(phase => {
        docCategoriesConfig.forEach(async category => {
            const firestoreDocsPath = `projects/${projectId}/phases/${phase.id}/categories/${category.id}/documents`;
            const firestoreDocsQuery = queryFs(collection(firestoreDB, firestoreDocsPath));
            const firestoreDocsSnapshot = await getDocs(firestoreDocsQuery);
            firestoreDocsSnapshot.forEach(docSnap => {
                const docData = docSnap.data() as ProjectDocument;
                if (docData.imageStoragePath) {
                   deleteObject(storageRef(storage, docData.imageStoragePath)).catch(e => console.error(`Failed to delete image ${docData.imageStoragePath} for deleted project doc ${docSnap.id}`,e));
                }
                batch.delete(doc(firestoreDB, firestoreDocsPath, docSnap.id));
            });
        });
      });
      await batch.commit().catch(e => console.error("Error batch deleting Firestore documents for deleted project:", e));
    }
    const tasksSnapshot = await getRt(queryRt(dbRefRt(db, 'tasks'), orderByChildRt('projectId'), equalToRt(projectId)));
    if (tasksSnapshot.exists()) {
      tasksSnapshot.forEach(taskChild => {
        updates[`/tasks/${taskChild.key}`] = null;
        updates[`/task_comments/${taskChild.key}`] = null;
      });
    }
    const allLeads = await getLeads();
    for (const lead of allLeads) {
      if (lead.projectIds && lead.projectIds.includes(projectId)) {
        const updatedProjectIds = lead.projectIds.filter(pid => pid !== projectId);
        updates[`/crm/leads/${lead.id}/projectIds`] = updatedProjectIds.length > 0 ? updatedProjectIds : null;
      }
    }
    await updateRt(dbRefRt(db), updates);
    return true;
  } catch (error: any)  {
    throw error;
  }
};

// --- Task Management ---
export const addTask = async (
  title: string, projectId: string, description?: string, assignedTo?: string,
  columnId?: string, dueDate?: string | null, phaseId?: string | null, 
): Promise<Task> => {
  const tasksCollRef = dbRefRt(db, 'tasks');
  const newProjectTaskRef = pushRt(tasksCollRef);
  const newTaskId = newProjectTaskRef.key;
  if (!newTaskId) throw new Error("Failed to generate task ID");
  let effectiveColumnId = columnId;
  if (!effectiveColumnId) {
    try {
      const projectSnapshot = await getRt(dbRefRt(db, `projects/${projectId}`));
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
        effectiveColumnId = DEFAULT_PROJECT_COLUMNS[0].id;
    }
  }
  const newTaskData: Omit<Task, 'id'> & { createdAt: object } = {
    title, projectId, phaseId: (typeof phaseId === 'string' && phaseId.trim() !== '') ? phaseId.trim() : null,
    description: description || "", assignedTo: (assignedTo && assignedTo !== "unassigned") ? assignedTo : null,
    columnId: effectiveColumnId!, dueDate: dueDate || null, createdAt: serverTimestampRt(), commentCount: 0,
  };
  try {
    await setRt(newProjectTaskRef, newTaskData);
    const taskSnapshot = await getRt(newProjectTaskRef);
    if(taskSnapshot.exists()){
        const savedTaskData = taskSnapshot.val();
        const finalTask = { id: newTaskId, ...savedTaskData, createdAt: savedTaskData.createdAt || 0 } as Task;
        if (finalTask.assignedTo && finalTask.assignedTo !== "unassigned") {
          sendUserNotification(finalTask.assignedTo, { type: 'task_assignment', title: "New Task Assigned",
            messageSnippet: `Task '${finalTask.title}' has been assigned to you.`, entityId: finalTask.id,
            entityName: finalTask.title, navigateTo: `/projects/${finalTask.projectId}${finalTask.phaseId ? '/phases/' + finalTask.phaseId : ''}`,
          }).catch(console.error);
        }
        return finalTask;
    }
    throw new Error("Failed to confirm task creation in DB.");
  } catch (error: any) {
    throw error;
  }
};

export const updateTask = async (
  taskId: string, updates: Partial<Omit<Task, 'id' | 'createdAt' | 'projectId'>>
): Promise<Task | undefined> => {
  const taskRef = dbRefRt(db, `tasks/${taskId}`);
  try {
    const snapshot = await getRt(taskRef);
    if (!snapshot.exists()) throw new Error("Task not found.");
    const originalTaskData = {id: taskId, ...snapshot.val()} as Task;
    const finalUpdates = {...updates};
    if (updates.hasOwnProperty('assignedTo') && (updates.assignedTo === undefined || updates.assignedTo === 'unassigned')) finalUpdates.assignedTo = null;
    if (updates.hasOwnProperty('dueDate') && updates.dueDate === undefined) finalUpdates.dueDate = null;
    if (updates.hasOwnProperty('phaseId') && updates.phaseId === undefined) finalUpdates.phaseId = null;
    await updateRt(taskRef, finalUpdates);
    const updatedSnapshot = await getRt(taskRef);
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
        sendUserNotification(finalUpdates.assignedTo, { type: 'task_assignment', title: "Task Assigned To You",
          messageSnippet: `Task '${updatedTaskData.title}' has been assigned to you.`, entityId: updatedTaskData.id,
          entityName: updatedTaskData.title, navigateTo: `/projects/${updatedTaskData.projectId}${updatedTaskData.phaseId ? '/phases/' + updatedTaskData.phaseId : ''}`,
        }).catch(console.error);
      } else if (relevantFieldChangedForCurrentAssignee && updatedTaskData.assignedTo) {
        sendUserNotification(updatedTaskData.assignedTo, { type: 'task_update', title: "Task Updated",
          messageSnippet: `Task '${updatedTaskData.title}' has been updated.`, entityId: updatedTaskData.id,
          entityName: updatedTaskData.title, navigateTo: `/projects/${updatedTaskData.projectId}${updatedTaskData.phaseId ? '/phases/' + updatedTaskData.phaseId : ''}`,
        }).catch(console.error);
      }
      return updatedTaskData;
    }
  } catch (error:any) {
    throw error;
  }
  return undefined;
};

export const deleteTaskData = async (taskId: string): Promise<void> => {
  const updates: Record<string, any> = {};
  updates[`/tasks/${taskId}`] = null;
  updates[`/task_comments/${taskId}`] = null;
  try {
    await updateRt(dbRefRt(db), updates);
  } catch (error: any) {
    throw error;
  }
};

export const updateTaskColumnId = async (taskId: string, newColumnId: string): Promise<{id: string, columnId: string } | undefined> => {
  const taskRef = dbRefRt(db, `tasks/${taskId}`);
  try {
    const snapshot = await getRt(taskRef);
    if (!snapshot.exists()) throw new Error("Task not found for column update.");
    const originalTaskData = {id: taskId, ...snapshot.val()} as Task;
    await updateRt(taskRef, { columnId: newColumnId });
    if (originalTaskData.assignedTo && originalTaskData.columnId !== newColumnId) {
      sendUserNotification(originalTaskData.assignedTo, { type: 'task_update', title: "Task Status Changed",
        messageSnippet: `Task '${originalTaskData.title}' moved to a new column.`, entityId: taskId,
        entityName: originalTaskData.title, navigateTo: `/projects/${originalTaskData.projectId}${originalTaskData.phaseId ? '/phases/' + originalTaskData.phaseId : ''}`,
      }).catch(console.error);
    }
    return { id: taskId, columnId: newColumnId };
  } catch (error: any) {
    throw error;
  }
};

export const getTaskById = async (taskId: string): Promise<Task | undefined> => {
  const taskRef = dbRefRt(db, `tasks/${taskId}`);
  try {
    const snapshot = await getRt(taskRef);
    if (snapshot.exists()) {
      const data = snapshot.val();
      return { id: taskId, ...data, createdAt: data.createdAt || 0 } as Task;
    }
    return undefined;
  } catch (error: any) {
    if (error.code === 'PERMISSION_DENIED') throw error;
    return undefined;
  }
};

export const getTasksByProjectId = async (projectId: string): Promise<Task[]> => {
  const tasksQuery = queryRt(dbRefRt(db, 'tasks'), orderByChildRt('projectId'), equalToRt(projectId));
  try {
    const snapshot = await getRt(tasksQuery);
    if (snapshot.exists()) {
      const tasksData = snapshot.val();
      return Object.keys(tasksData)
        .map(key => ({ id: key, ...tasksData[key], createdAt: tasksData[key].createdAt || 0 } as Task))
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    }
    return [];
  } catch (error: any) {
    if (error.code === 'PERMISSION_DENIED') throw error;
    return [];
  }
};

export const getTasksByUserId = async (userId: string): Promise<Task[]> => {
  const tasksRef = queryRt(dbRefRt(db, 'tasks'), orderByChildRt('assignedTo'), equalToRt(userId));
  try {
    const snapshot = await getRt(tasksRef);
    if (snapshot.exists()) {
      const tasksData = snapshot.val();
      return Object.keys(tasksData)
        .map(key => ({ id: key, ...tasksData[key], createdAt: tasksData[key].createdAt || 0 } as Task))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    return [];
  } catch (error: any) {
    if (error.code === 'PERMISSION_DENIED') throw error;
    return [];
  }
};

export const ensureProjectHasColumns = async (projectData: Project): Promise<Project> => {
  if (!Array.isArray(projectData.columns) || projectData.columns.length === 0) {
    const projectWithDefaultColumns = { ...projectData, columns: DEFAULT_PROJECT_COLUMNS };
    try {
      if (projectData.id) await updateRt(dbRefRt(db, `projects/${projectData.id}`), { columns: DEFAULT_PROJECT_COLUMNS });
      return projectWithDefaultColumns;
    } catch (error: any) {
      return { ...projectData, columns: DEFAULT_PROJECT_COLUMNS };
    }
  }
  return projectData;
};

// --- Mention Parsing ---
async function parseMentionsAndNotify(
  text: string, allUsers: User[], commenter: User, entityType: 'task' | 'lead',
  entityId: string, entityName: string, navigateTo: string
): Promise<void> {
  const mentionRegex = /@([\w\s.-]+)/g;
  let match; const mentionedUserIds = new Set<string>();
  while ((match = mentionRegex.exec(text)) !== null) {
    const mentionedName = match[1].trim();
    const foundUser = allUsers.find(u => u.name && u.name.toLowerCase() === mentionedName.toLowerCase());
    if (foundUser && foundUser.id !== commenter.id) mentionedUserIds.add(foundUser.id);
  }
  if (mentionedUserIds.size > 0) {
    const notificationType: UserNotificationType = entityType === 'task' ? 'task_comment_mention' : 'lead_comment_mention';
    const title = entityType === 'task' ? "Mention in Task Comment" : "Mention in Lead Follow-up";
    const messageSnippet = `${commenter.name} mentioned you in a ${entityType === 'task' ? 'comment on' : 'follow-up for'} ${entityName}.`;
    for (const userId of mentionedUserIds) {
      sendUserNotification(userId, { type: notificationType, title: title, messageSnippet: messageSnippet,
        commentText: text, mentionedBy: commenter.name, entityId: entityId, entityName: entityName, navigateTo: navigateTo,
      }).catch(console.error);
    }
  }
}

// --- Task Comments ---
export const addTaskComment = async (taskId: string, commenter: User, text: string): Promise<TaskComment> => {
  const commentsRef = dbRefRt(db, `task_comments/${taskId}`);
  const newCommentRef = pushRt(commentsRef);
  const newCommentId = newCommentRef.key;
  if (!newCommentId) throw new Error("Failed to generate comment ID");
  const newComment: Omit<TaskComment, 'id'> = { taskId, userId: commenter.id, userName: commenter.name,
    userAvatarUrl: commenter.avatarUrl || null, text, timestamp: serverTimestampRt() as unknown as number,
  };
  try {
    await setRt(newCommentRef, newComment);
    const taskRef = dbRefRt(db, `tasks/${taskId}/commentCount`);
    await setRt(taskRef, increment(1));
    const taskData = await getTaskById(taskId); const allUsers = await getUsers();
    if (taskData && allUsers) {
      parseMentionsAndNotify(text, allUsers, commenter, 'task', taskId, taskData.title,
        `/projects/${taskData.projectId}${taskData.phaseId ? '/phases/'+taskData.phaseId : ''}?openCommentsForTask=${taskId}`
      ).catch(console.error);
    }
    const commentSnapshot = await getRt(newCommentRef);
    if (commentSnapshot.exists()) return { id: newCommentId, ...commentSnapshot.val() } as TaskComment;
    throw new Error("Failed to confirm comment creation in DB");
  } catch (error: any) {
    throw error;
  }
};

export const getTaskComments = async (taskId: string): Promise<TaskComment[]> => {
  const commentsRef = dbRefRt(db, `task_comments/${taskId}`); 
  try {
    const snapshot = await getRt(commentsRef); 
    if (snapshot.exists()) {
      const commentsData = snapshot.val();
      const fetchedComments: TaskComment[] = Object.keys(commentsData).map(key => ({ id: key, ...commentsData[key] } as TaskComment));
      return fetchedComments.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    }
    return [];
  } catch (error: any) {
    if (error.code === 'PERMISSION_DENIED') throw error;
    return [];
  }
};

// --- Announcement and Notification ---
export const addAnnouncement = async (
  ceoUser: User, message: string, targetType: 'all' | 'selected', selectedUserIds?: string[]
): Promise<void> => {
  if (ceoUser.email !== CEO_EMAIL ) throw new Error("Unauthorized: Only CEO can send announcements.");
  const announcementsRef = dbRefRt(db, 'announcements');
  const newAnnouncementRef = pushRt(announcementsRef);
  const newAnnouncementId = newAnnouncementRef.key;
  if (!newAnnouncementId) throw new Error("Failed to generate announcement ID");
  const announcementData: Omit<Announcement, 'id'> = { message, senderId: ceoUser.id,
    timestamp: serverTimestampRt() as unknown as number, targetType,
    ...(targetType === 'selected' && { targetUserIds: selectedUserIds || [] }),
  };
  await setRt(newAnnouncementRef, announcementData);
  let finalTargetUserIds: string[] = [];
  if (targetType === 'all') {
    const allUsers = await getUsers(); finalTargetUserIds = allUsers.map(u => u.id); 
  } else {
    finalTargetUserIds = selectedUserIds || [];
  }
  const notificationPayloadBase: Omit<UserNotification, 'id' | 'timestamp' | 'isRead'> = {
    type: 'announcement', title: "New Announcement",
    messageSnippet: message.substring(0, 100) + (message.length > 100 ? "..." : ""),
    fullMessage: message, announcementId: newAnnouncementId, navigateTo: '#',
  };
  const notificationPromises = finalTargetUserIds.map(userId => sendUserNotification(userId, notificationPayloadBase));
  await Promise.all(notificationPromises);
};

export const markUserNotificationAsRead = async (userId: string, notificationId: string): Promise<void> => {
  const notificationRef = dbRefRt(db, `user_notifications/${userId}/${notificationId}`);
  try { await updateRt(notificationRef, { isRead: true }); } 
  catch (error: any) { console.error(`Error marking notification ${notificationId} as read for user ${userId}:`, error); }
};

export const dismissUserNotification = async (userId: string, notificationId: string): Promise<void> => {
  const notificationRef = dbRefRt(db, `user_notifications/${userId}/${notificationId}`);
  try { await removeRt(notificationRef); } 
  catch (error: any) { console.error(`Error dismissing notification ${notificationId} for user ${userId}:`, error); }
};

export const dismissAllUserNotifications = async (userId: string): Promise<void> => {
  const userNotificationsPath = `user_notifications/${userId}`;
  try {
    const snapshot = await getRt(dbRefRt(db, userNotificationsPath));
    if (snapshot.exists()) {
        const updates: Record<string, null> = {};
        snapshot.forEach(childSnapshot => { if (childSnapshot.val().type !== 'new_user_registration') updates[childSnapshot.key!] = null; });
        if (Object.keys(updates).length > 0) await updateRt(dbRefRt(db, userNotificationsPath), updates);
    }
  } catch (error: any) { console.error(`Error dismissing all general notifications for user ${userId}:`, error); }
};

export const dismissCeoNewUserRegistrationNotification = async (newUserId: string): Promise<void> => {
    const notificationRef = dbRefRt(db, `notifications/ceo_new_users/${newUserId}`);
    try { await removeRt(notificationRef); } 
    catch (error: any) { console.error(`Error dismissing new user registration notification for ${newUserId}:`, error); }
};

export const dismissAllCeoNewUserRegistrationNotifications = async (): Promise<void> => {
    const notificationsPath = `notifications/ceo_new_users`;
    try { await removeRt(dbRefRt(db, notificationsPath)); } 
    catch (error: any) { console.error(`Error dismissing all new user registration notifications:`, error); }
};

// --- CRM Lead Management ---
export const addLead = async (leadData: Omit<Lead, 'id' | 'createdAt' | 'commentCount' | 'createdBy'>, creatorId: string): Promise<Lead> => {
  const leadsRef = dbRefRt(db, 'crm/leads');
  const newLeadRef = pushRt(leadsRef);
  const newLeadId = newLeadRef.key;
  if (!newLeadId) throw new Error("Failed to generate lead ID");
  const fullLeadData: Omit<Lead, 'id'> & { createdAt: object } = { ...leadData, createdBy: creatorId,
    projectIds: leadData.projectIds || [], createdAt: serverTimestampRt(), commentCount: 0,
    lastContactBy: leadData.lastContactDate ? creatorId : null,
  };
  try {
    await setRt(newLeadRef, fullLeadData);
    const leadSnapshot = await getRt(newLeadRef);
    if (leadSnapshot.exists()) {
      const data = leadSnapshot.val();
      return { id: newLeadId, ...data, projectIds: data.projectIds || [], createdAt: data.createdAt || 0, createdBy: data.createdBy } as Lead;
    }
    throw new Error("Failed to confirm lead creation in DB.");
  } catch (error: any) {
    throw error;
  }
};

export const getLeads = async (): Promise<Lead[]> => {
  try {
    const leadsSnapshot = await getRt(dbRefRt(db, 'crm/leads'));
    if (leadsSnapshot.exists()) {
      const leadsData = leadsSnapshot.val();
      return Object.keys(leadsData).map(key => ({ id: key, ...leadsData[key], projectIds: leadsData[key].projectIds || [],
          createdAt: leadsData[key].createdAt || 0, createdBy: leadsData[key].createdBy,
        } as Lead)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    return [];
  } catch (error: any) {
    if (error.code === 'PERMISSION_DENIED') throw error;
    return [];
  }
};

export const getLeadById = async (leadId: string): Promise<Lead | undefined> => {
  const leadRef = dbRefRt(db, `crm/leads/${leadId}`);
  try {
    const snapshot = await getRt(leadRef);
    if (snapshot.exists()) {
      const data = snapshot.val();
      return { id: leadId, ...data, projectIds: data.projectIds || [], createdAt: data.createdAt || 0, createdBy: data.createdBy } as Lead;
    }
    return undefined;
  } catch (error: any) {
    if (error.code === 'PERMISSION_DENIED') throw error;
    return undefined;
  }
};

export const updateLead = async (
  leadId: string, updates: Partial<Omit<Lead, 'id' | 'createdAt'>>, currentUserId: string
): Promise<Lead | undefined> => {
  const leadRef = dbRefRt(db, `crm/leads/${leadId}`);
  try {
    const leadSnapshot = await getRt(leadRef);
    if (!leadSnapshot.exists()) throw new Error("Lead not found.");
    const finalUpdates: Partial<Omit<Lead, 'id' | 'createdAt'>> = { ...updates };
    if (updates.hasOwnProperty('lastContactDate')) {
      if (updates.lastContactDate) finalUpdates.lastContactBy = currentUserId;
      else finalUpdates.lastContactBy = null;
    }
    if (updates.hasOwnProperty('projectIds')) finalUpdates.projectIds = Array.isArray(updates.projectIds) ? updates.projectIds : [];
    await updateRt(leadRef, finalUpdates);
    const updatedSnapshot = await getRt(leadRef);
    if (updatedSnapshot.exists()) {
      const data = updatedSnapshot.val();
      return { id: leadId, ...data, projectIds: data.projectIds || [], createdAt: data.createdAt || 0, createdBy: data.createdBy } as Lead;
    }
  } catch (error:any) {
    throw error;
  }
  return undefined;
};

export const deleteLead = async (leadId: string): Promise<void> => {
  const updates: Record<string, null> = {};
  updates[`/crm/leads/${leadId}`] = null;
  updates[`/crm_lead_comments/${leadId}`] = null;
  try { await updateRt(dbRefRt(db), updates); } 
  catch (error: any) { throw error; }
};

export const deleteMultipleLeadsFromDB = async (leadIds: string[]): Promise<void> => {
  const updates: Record<string, null> = {};
  leadIds.forEach(id => { updates[`/crm/leads/${id}`] = null; updates[`/crm_lead_comments/${id}`] = null; });
  try { await updateRt(dbRefRt(db), updates); } 
  catch (error: any) { throw error; }
};

export const updateMultipleLeadsStatus = async (leadIds: string[], newStatus: LeadStatus, currentUserId: string): Promise<void> => {
  const updates: Record<string, any> = {};
  leadIds.forEach(id => {
    updates[`/crm/leads/${id}/status`] = newStatus;
    updates[`/crm/leads/${id}/lastContactDate`] = serverTimestampRt(); 
    updates[`/crm/leads/${id}/lastContactBy`] = currentUserId;
  });
  try { await updateRt(dbRefRt(db), updates); } 
  catch (error: any) { throw error; }
};

// --- CRM Lead Comments ---
export const addLeadComment = async (leadId: string, commenter: User, text: string): Promise<LeadComment> => {
  const commentsRef = dbRefRt(db, `crm_lead_comments/${leadId}`);
  const newCommentRef = pushRt(commentsRef);
  const newCommentId = newCommentRef.key;
  if (!newCommentId) throw new Error("Failed to generate lead comment ID");
  const newComment: Omit<LeadComment, 'id'> = { leadId, userId: commenter.id, userName: commenter.name,
    userAvatarUrl: commenter.avatarUrl || null, text, timestamp: serverTimestampRt() as unknown as number,
  };
  try {
    await setRt(newCommentRef, newComment);
    const leadRef = dbRefRt(db, `crm/leads/${leadId}`);
    await updateRt(leadRef, { commentCount: increment(1), lastContactDate: serverTimestampRt(), lastContactBy: commenter.id });
    const leadData = await getLeadById(leadId); const allUsers = await getUsers();
    if (leadData && allUsers) {
      parseMentionsAndNotify(text, allUsers, commenter, 'lead', leadId, leadData.clientName,
        `/crm?openCommentsForLead=${leadId}`
      ).catch(console.error);
    }
    const commentSnapshot = await getRt(newCommentRef);
    if (commentSnapshot.exists()) return { id: newCommentId, ...commentSnapshot.val() } as LeadComment;
    throw new Error("Failed to confirm lead comment creation in DB");
  } catch (error: any) {
    throw error;
  }
};

export const getLeadComments = async (leadId: string): Promise<LeadComment[]> => {
  const commentsRef = dbRefRt(db, `crm_lead_comments/${leadId}`); 
  try {
    const snapshot = await getRt(commentsRef); 
    if (snapshot.exists()) {
      const commentsData = snapshot.val();
      const fetchedComments: LeadComment[] = Object.keys(commentsData).map(key => ({ id: key, ...commentsData[key] } as LeadComment));
      return fetchedComments.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    }
    return [];
  } catch (error: any) {
    if (error.code === 'PERMISSION_DENIED') throw error;
    return [];
  }
};

// --- Project Document Functions (Firestore & Storage) ---
export const uploadImageToFirebaseStorage = async (
    projectId: string, phaseId: string, categoryId: string, docId: string, imageFile: File
): Promise<{ downloadURL: string, storagePath: string, fileName: string, fileType: string, fileSize: number }> => {
    const fileExtension = imageFile.name.split('.').pop();
    const uniqueFileName = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${fileExtension}`;
    const imageStoragePath = `project_document_images/${projectId}/${phaseId}/${categoryId}/${docId}/${uniqueFileName}`;
    const imageStorageRefInstance = storageRef(storage, imageStoragePath);

    try {
        const snapshot = await uploadBytes(imageStorageRefInstance, imageFile);
        const downloadURL = await getDownloadURL(snapshot.ref);
        return { 
            downloadURL, 
            storagePath: imageStoragePath, 
            fileName: imageFile.name, 
            fileType: imageFile.type,
            fileSize: imageFile.size
        };
    } catch (error) {
        console.error("Error uploading image to Firebase Storage:", error);
        throw error;
    }
};

export const addProjectDocumentToFirestore = async (
  projectId: string,
  phaseId: string,
  categoryId: string,
  documentData: Pick<ProjectDocument, 'fileName' | 'description' | 'textContent' | 'uploadedBy' | 'uploadedByName'>,
  imageFile?: File | null
): Promise<ProjectDocument> => {
  const collectionPath = `projects/${projectId}/phases/${phaseId}/categories/${categoryId}/documents`;
  const newDocRef = doc(collection(firestoreDB, collectionPath));

  let imageDetails: Partial<Pick<ProjectDocument, 'imageFileName' | 'imageStoragePath' | 'imageDownloadURL' | 'fileType' | 'fileSize'>> = {};

  if (imageFile) {
    const uploadResult = await uploadImageToFirebaseStorage(projectId, phaseId, categoryId, newDocRef.id, imageFile);
    imageDetails = {
      imageFileName: uploadResult.fileName,
      imageStoragePath: uploadResult.storagePath,
      imageDownloadURL: uploadResult.downloadURL,
      fileType: uploadResult.fileType,
      fileSize: uploadResult.fileSize
    };
  }

  const docPayload: Omit<ProjectDocument, 'id'> = {
    projectId,
    phaseId,
    categoryId,
    fileName: documentData.fileName.trim(),
    description: documentData.description?.trim() || null,
    textContent: documentData.textContent?.trim() || null,
    ...imageDetails,
    uploadedBy: documentData.uploadedBy,
    uploadedByName: documentData.uploadedByName,
    uploadedAt: Timestamp.now().toMillis(), 
  };

  await setDoc(newDocRef, docPayload);
  return { id: newDocRef.id, ...docPayload };
};

export const getProjectDocumentsFromFirestore = async (
  projectId: string,
  phaseId: string,
  categoryId: string
): Promise<ProjectDocument[]> => {
  const collectionPath = `projects/${projectId}/phases/${phaseId}/categories/${categoryId}/documents`;
  const q = queryFs(collection(firestoreDB, collectionPath), orderByFs("uploadedAt", "desc"));
  try {
    const querySnapshot = await getDocs(q);
    const documents: ProjectDocument[] = [];
    querySnapshot.forEach((docSnap) => {
      documents.push({ id: docSnap.id, ...docSnap.data() } as ProjectDocument);
    });
    return documents;
  } catch (error: any) {
    console.error(`Error fetching documents for project ${projectId}, phase ${phaseId}, category ${categoryId} from Firestore:`, error);
    if (error.code === 'permission-denied') throw error;
    return [];
  }
};

export const deleteProjectDocumentFromFirestore = async (
  projectId: string,
  phaseId: string,
  categoryId: string,
  documentId: string
): Promise<void> => {
  const docPath = `projects/${projectId}/phases/${phaseId}/categories/${categoryId}/documents/${documentId}`;
  const docRef = doc(firestoreDB, docPath);
  try {
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const docData = docSnap.data() as ProjectDocument;
      if (docData.imageStoragePath) {
        const imageToDeleteRef = storageRef(storage, docData.imageStoragePath);
        await deleteObject(imageToDeleteRef).catch(err => {
          console.warn(`Failed to delete image from storage: ${docData.imageStoragePath}`, err);
        });
      }
    }
    await deleteDoc(docRef);
  } catch (error: any) {
    console.error(`Error deleting Firestore document ${documentId}:`, error);
    throw error;
  }
};

// --- Site Settings ---
export const getSiteSettings = async (): Promise<SiteSettings | null> => {
  try {
    const settingsSnapshot = await getRt(dbRefRt(db, 'site_settings'));
    if (settingsSnapshot.exists()) {
      const data = settingsSnapshot.val() as SiteSettings;
      const mergedNotificationSettings = DEFAULT_NOTIFICATION_SETTINGS.map(defaultSetting => {
        const savedSetting = data.notificationSettings?.find((s: NotificationSetting) => s.type === defaultSetting.type);
        return savedSetting ? { ...defaultSetting, ...savedSetting, allowedRoles: savedSetting.allowedRoles || defaultSetting.allowedRoles || [] }
                           : { ...defaultSetting, allowedRoles: defaultSetting.allowedRoles || [] };
      });
      return { logoUrl: data.logoUrl || null, notificationSettings: mergedNotificationSettings,
        globalNotificationToneDataUri: data.globalNotificationToneDataUri || null,
        globalNotificationToneFileName: data.globalNotificationToneFileName || null,
      } as SiteSettings;
    }
    return { logoUrl: null, notificationSettings: DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []})),
        globalNotificationToneDataUri: null, globalNotificationToneFileName: null,
    } as SiteSettings;
  } catch (error: any) {
    return { logoUrl: null, notificationSettings: DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []})),
        globalNotificationToneDataUri: null, globalNotificationToneFileName: null,
    } as SiteSettings;
  }
};

export const updateSiteSettings = async (adminUser: User, newSettings: Partial<SiteSettings>): Promise<void> => {
  if (adminUser.email !== CEO_EMAIL ) throw new Error("Unauthorized: Only designated administrators can update site settings.");
  try {
    const updates: Record<string, any> = {};
    if (newSettings.hasOwnProperty('logoUrl')) updates['logoUrl'] = newSettings.logoUrl || null;
    if (newSettings.hasOwnProperty('notificationSettings')) updates['notificationSettings'] = newSettings.notificationSettings?.map(s => ({...s, allowedRoles: s.allowedRoles || []})) || DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []}));
    if (newSettings.hasOwnProperty('globalNotificationToneDataUri')) updates['globalNotificationToneDataUri'] = newSettings.globalNotificationToneDataUri || null;
    if (newSettings.hasOwnProperty('globalNotificationToneFileName')) updates['globalNotificationToneFileName'] = newSettings.globalNotificationToneFileName || null;
    if (Object.keys(updates).length > 0) await updateRt(dbRefRt(db, 'site_settings'), updates);
  } catch (error: any) {
    throw error;
  }
};

// --- Attendance ---
export const recordLogin = async (userId: string): Promise<void> => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const logPath = `attendance/${userId}/${today}/logs`;
  const newLogRef = pushRt(dbRefRt(db, logPath));
  try { await setRt(newLogRef, { timestamp: serverTimestampRt(), type: 'login' }); } 
  catch (error) { console.error(`Error recording login for user ${userId}:`, error); }
};

export const recordLogout = async (userId: string): Promise<void> => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const logPath = `attendance/${userId}/${today}/logs`;
  const newLogRef = pushRt(dbRefRt(db, logPath));
  try { await setRt(newLogRef, { timestamp: serverTimestampRt(), type: 'logout' }); } 
  catch (error) { console.error(`Error recording logout for user ${userId}:`, error); }
};

export const getAttendanceLogsForUserAndDate = async (userId: string, date: string): Promise<AttendanceLog[]> => {
  const logPath = `attendance/${userId}/${date}/logs`;
  try {
    const snapshot = await getRt(queryRt(dbRefRt(db, logPath), orderByChildRt('timestamp')));
    if (snapshot.exists()) {
      const logsData = snapshot.val();
      return Object.keys(logsData).map(key => ({ id: key, ...logsData[key] } as AttendanceLog));
    }
    return [];
  } catch (error: any) {
    return [];
  }
};

// --- CGO Target and Progress ---
export const setCgoYearlyTarget = async (financialYearId: string, amount: number, ceoId: string): Promise<void> => {
  if (!ceoId) throw new Error("CEO ID is required to set target.");
  const targetRef = dbRefRt(db, `cgo_targets/${financialYearId}`);
  try { await setRt(targetRef, { amount, updatedBy: ceoId, updatedAt: serverTimestampRt() }); } 
  catch (error: any) { throw error; }
};

export const updateCgoYearlyProgress = async (financialYearId: string, cgoUserId: string, achievedAmount: number): Promise<void> => {
  const progressRef = dbRefRt(db, `cgo_progress/${financialYearId}/${cgoUserId}`);
  try { await updateRt(progressRef, { achievedAmount, updatedAt: serverTimestampRt() }); } 
  catch (error: any) { throw error; }
};

export const getCgoYearlyTarget = async (financialYearId: string): Promise<CgoYearlyTarget | null> => {
  const targetRef = dbRefRt(db, `cgo_targets/${financialYearId}`);
  try {
    const snapshot = await getRt(targetRef);
    if (snapshot.exists()) return { id: financialYearId, ...snapshot.val() } as CgoYearlyTarget;
    return null;
  } catch (error: any) {
    return null;
  }
};

export const getCgoYearlyProgress = async (financialYearId: string, cgoUserId: string): Promise<CgoYearlyProgress | null> => {
  const progressRef = dbRefRt(db, `cgo_progress/${financialYearId}/${cgoUserId}`);
  try {
    const snapshot = await getRt(progressRef);
    if (snapshot.exists()) return { financialYearId, cgoUserId, ...snapshot.val() } as CgoYearlyProgress;
    return null;
  } catch (error: any) {
    return null;
  }
};
