
"use client";

import type { Project, User, EnrichedTask, Task, ProjectColumn, Group, ProjectDocument, ProjectPhase } from "@/types";
import { useEffect, useState, use, useCallback } from "react";
import { getProjectById, getUsers, editProject, ensureProjectHasColumns, updateTaskColumnId, updateTask, deleteTaskData, getGroupById, sendUserNotification } from "@/lib/mock-data";
import { KanbanColumn } from "@/components/tasks/KanbanColumn";
import { CreateTaskDialog } from "@/components/tasks/CreateTaskDialog";
import { EditTaskDialog } from "@/components/tasks/EditTaskDialog";
import { TaskCommentsDialog } from "@/components/tasks/TaskCommentsDialog";
// ProjectDocumentsDialog is now used on the phase-specific page
import { ManagePhasesDialog } from "@/components/projects/ManagePhasesDialog";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, FolderKanban, Users as UsersIconHost, Loader2, PlusCircle, AlertTriangle, Trash2, FileText, Users, UsersRound, ClipboardCheck, FileCheck2, Receipt, BookMarked, Layers, ChevronDown, Eye } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, query, orderByChild, equalTo, type Unsubscribe, off } from "firebase/database";
import { useAuth } from "@/hooks/useAuth";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter, useSearchParams } from "next/navigation";
import { isPast, isSameDay, addDays, startOfDay, parseISO, format } from 'date-fns';
import { SARASWATE_PROJECTS_GROUP_NAME } from "@/lib/mock-data";
import { cn } from "@/lib/utils";


const CEO_EMAIL = "ceo@saraswate.com";

const getCompletedColumnId = (columns?: ProjectColumn[]): string | null => {
  if (!columns || columns.length === 0) {
    return null;
  }
  const completedColumn = columns.find(col => col.name.toLowerCase() === 'completed');
  return completedColumn ? completedColumn.id : null;
};


export default function ProjectPage({ params: paramsPromise }: { params: Promise<{ projectId: string }> }) {
  const params = use(paramsPromise);
  const { toast } = useToast();
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [project, setProject] = useState<Project | null>(null);
  const [projectGroup, setProjectGroup] = useState<Group | null>(null);
  const [tasks, setTasks] = useState<EnrichedTask[]>([]); // Will hold only tasks without phaseId
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [canManageCurrentProjectFeatures, setCanManageCurrentProjectFeatures] = useState(false);

  const [isAddColumnDialogOpen, setIsAddColumnDialogOpen] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");
  const [isSavingColumn, setIsSavingColumn] = useState(false);

  const [taskToEdit, setTaskToEdit] = useState<EnrichedTask | null>(null);
  const [isEditTaskDialogOpen, setIsEditTaskDialogOpen] = useState(false);

  const [columnToDeleteId, setColumnToDeleteId] = useState<string | null>(null);
  const [isDeleteColumnConfirmOpen, setIsDeleteColumnConfirmOpen] = useState(false);
  const [isDeletingColumn, setIsDeletingColumn] = useState(false);

  const [taskToDelete, setTaskToDelete] = useState<EnrichedTask | null>(null);
  const [isDeleteTaskConfirmOpen, setIsDeleteTaskConfirmOpen] = useState(false);
  const [isDeletingTask, setIsDeletingTask] = useState(false);

  const [taskForComments, setTaskForComments] = useState<EnrichedTask | null>(null);
  const [isCommentsDialogOpen, setIsCommentsDialogOpen] = useState(false);

  const [isManagePhasesDialogOpen, setIsManagePhasesDialogOpen] = useState(false);

  let projectQueryRef: any = null;
  let tasksQueryRef: any = null;


  const fetchProjectData = useCallback(async () => {
    if (!params.projectId || !currentUser) return;
    setIsLoading(true);
    try {
      const projectDataFromDB = await getProjectById(params.projectId);
      if (projectDataFromDB) {
        setProject(projectDataFromDB);
        if (projectDataFromDB.groupId) {
          const group = await getGroupById(projectDataFromDB.groupId);
          setProjectGroup(group || null);
        }
      } else {
        setProject(null);
        setProjectGroup(null);
        toast({ title: "Project Not Found", description: "The requested project does not exist or you may not have access.", variant: "destructive"});
      }
    } catch (error: any) {
      console.error("Error fetching project details for phase update:", error);
      toast({ title: "Error", description: "Could not refresh project details.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [params.projectId, currentUser, toast]);


  useEffect(() => {
    if (currentUser && project) {
      if (currentUser.email === CEO_EMAIL) {
        setCanManageCurrentProjectFeatures(true);
      } else if (currentUser.roles?.includes('CTO') && projectGroup && projectGroup.name === SARASWATE_PROJECTS_GROUP_NAME) {
        setCanManageCurrentProjectFeatures(true);
      } else {
        setCanManageCurrentProjectFeatures(false);
      }
    } else {
      setCanManageCurrentProjectFeatures(false);
    }
  }, [currentUser, project, projectGroup]);

  useEffect(() => {
    let isMounted = true;
    let tasksListenerUnsubscribe: Unsubscribe | undefined;
    let projectListenerUnsubscribe: Unsubscribe | undefined;

    projectQueryRef = null;
    tasksQueryRef = null;

    const initializeProjectData = async () => {
      if (!isMounted || !params.projectId) {
        if(isMounted) setIsLoading(false);
        return;
      }

      if (authLoading) {
        if(isMounted) setIsLoading(true);
        return;
      }

      if (!currentUser) {
        if(isMounted) {
          setIsLoading(false);
          setProject(null);
          setProjectGroup(null);
          setTasks([]);
        }
        return;
      }

      if(isMounted) setIsLoading(true);

      try {
        if (allSystemUsers.length === 0) {
          const usersData = await getUsers();
          if (!isMounted) return;
          setAllSystemUsers(usersData);
        }

        projectQueryRef = dbRef(db, `projects/${params.projectId}`);
        projectListenerUnsubscribe = onValue(projectQueryRef, async (snapshot) => {
          if (!isMounted || !currentUser) {
            if (isMounted && !currentUser && !authLoading && !router.pathname?.startsWith('/login')) {
               setProject(null);
               setProjectGroup(null);
               setTasks([]);
               setIsLoading(false);
            } else if (isMounted) {
               setIsLoading(false);
            }
            return;
          }
          if (snapshot.exists()) {
            let projectDataFromDB = { id: snapshot.key!, ...snapshot.val() } as Project;
            projectDataFromDB.phases = projectDataFromDB.phases || [];

            try {
              const ensuredProjectData = await ensureProjectHasColumns(projectDataFromDB);
              if(isMounted) setProject(ensuredProjectData);
              projectDataFromDB = ensuredProjectData;

              if (projectDataFromDB.groupId) {
                const group = await getGroupById(projectDataFromDB.groupId);
                if(isMounted) setProjectGroup(group || null);
              } else {
                if(isMounted) setProjectGroup(null);
              }

            } catch (ensureError: any) {
                console.error("Error ensuring project columns or fetching group:", ensureError);
                toast({ title: "Project Setup Error", description: ensureError.message || "Could not fully load project details.", variant: "destructive"});
                if(isMounted) setProject(projectDataFromDB);
                if(isMounted && projectDataFromDB.groupId) {
                    try {
                        const group = await getGroupById(projectDataFromDB.groupId);
                        if(isMounted) setProjectGroup(group || null);
                    } catch (groupError) {
                         if(isMounted) setProjectGroup(null);
                    }
                } else if (isMounted) {
                    setProjectGroup(null);
                }
            }

            if (tasksListenerUnsubscribe) {
              tasksListenerUnsubscribe();
            }

            tasksQueryRef = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(params.projectId));
            tasksListenerUnsubscribe = onValue(tasksQueryRef, (tasksSnapshot) => {
              setAllSystemUsers(currentAllSystemUsersState => { // Use functional update for allSystemUsers
                const currentProjectDataForEnrichment = projectDataFromDB;

                if (!isMounted || !currentUser || !currentProjectDataForEnrichment) {
                    if(isMounted && !currentUser && !authLoading) {
                        setTasks([]); // Clear tasks if user logs out
                    }
                    if (isMounted && isLoading) setIsLoading(false);
                    return currentAllSystemUsersState; // Return previous state if conditions not met
                }
                const tasksFromDb: Task[] = [];
                tasksSnapshot.forEach(childSnapshot => {
                  tasksFromDb.push({ id: childSnapshot.key!, ...childSnapshot.val() });
                });

                console.log("[MainProjectPage] Raw tasks fetched for project:", params.projectId, tasksFromDb.map(t => ({id: t.id, title: t.title, phaseId: t.phaseId})));

                const generalProjectTasks = tasksFromDb.filter(task => !task.phaseId || task.phaseId === null || task.phaseId === '');
                console.log("[MainProjectPage] Filtered GENERAL tasks (no phaseId):", generalProjectTasks.map(t => ({id: t.id, title: t.title, phaseId: t.phaseId})));


                const currentProjectName = currentProjectDataForEnrichment.name;
                const currentProjectColumns = currentProjectDataForEnrichment.columns;
                const currentProjectPhases = currentProjectDataForEnrichment.phases || [];

                // Enrich ONLY the general project tasks
                const enriched = generalProjectTasks.map(task => {
                  const assignedUser = task.assignedTo ? currentAllSystemUsersState.find(u => u.id === task.assignedTo) : undefined;
                  // Phase name should not be relevant here as these are general tasks
                  return {
                    ...task,
                    assignedUser: assignedUser,
                    projectName: currentProjectName,
                    projectColumns: currentProjectColumns,
                    phaseName: undefined, // Explicitly undefined for general tasks
                  };
                }).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

                if (isMounted) {
                  setTasks(enriched);
                  console.log("[MainProjectPage] Setting GENERAL tasks to state for project:", params.projectId, "Tasks:", enriched.map(t => ({id: t.id, title: t.title, phaseId: t.phaseId})));


                  const today = startOfDay(new Date());
                  const twoDaysFromNow = startOfDay(addDays(today, 2));
                  const completedColumnId = getCompletedColumnId(currentProjectColumns);

                  enriched.forEach(task => { // Only iterate over enriched general tasks
                    if (task.dueDate && task.columnId !== completedColumnId) {
                      try {
                        const taskDueDate = startOfDay(parseISO(task.dueDate));

                        if (isPast(taskDueDate) && !isSameDay(taskDueDate, today)) {
                          if (currentUser.email === CEO_EMAIL || currentUser.roles?.includes('CTO')) {
                            sendUserNotification(currentUser.id, {
                              type: 'task_overdue',
                              title: "Task Overdue",
                              messageSnippet: `Task '${task.title}' in project '${currentProjectName || 'Unknown Project'}' was due on ${new Date(task.dueDate!).toLocaleDateString()}.`,
                              entityId: task.id,
                              entityName: task.title,
                              navigateTo: `/projects/${params.projectId}`,
                            }).catch(console.error);
                          }
                        }
                        if (isSameDay(taskDueDate, twoDaysFromNow)) {
                          if (currentUser.roles?.includes('CTO')) {
                             sendUserNotification(currentUser.id, {
                              type: 'task_due_soon',
                              title: "Task Due Soon",
                              messageSnippet: `Task '${task.title}' in project '${currentProjectName || 'Unknown Project'}' is due in 2 days (${new Date(task.dueDate!).toLocaleDateString()}).`,
                              entityId: task.id,
                              entityName: task.title,
                              navigateTo: `/projects/${params.projectId}`,
                            }).catch(console.error);
                          }
                        }
                      } catch(dateError) {
                        console.warn(`Could not parse due date for task ${task.id}: ${task.dueDate}`, dateError);
                      }
                    }
                  });
                }
                if (isMounted && isLoading) setIsLoading(false);
                return currentAllSystemUsersState; // Return previous state from functional update
              });
            }, (error: any) => { // Error callback for tasks listener
              if (!isMounted) return;
              if (!currentUser && !authLoading) { // User logged out, not an actual error
                console.log("Task listener permission error after logout (expected), ignoring toast.", error.message);
                 if (isLoading && isMounted) setIsLoading(false);
                return;
              }
              console.error("Firebase tasks listener error on Project Page:", error);
              if (error.code === 'PERMISSION_DENIED') {
                  toast({ title: "Access Denied", description: "You don't have permission to view tasks for this project.", variant: "destructive" });
              } else {
                  toast({ title: "Error Listening to Tasks", description: error.message || "Could not sync tasks.", variant: "destructive" });
              }
              if (isLoading && isMounted) setIsLoading(false);
            });

          } else { // Project snapshot does not exist
            if (isMounted) {
              setProject(null);
              setProjectGroup(null);
              setTasks([]);
              if (isLoading) setIsLoading(false);
              toast({ title: "Project Not Found", description: "The requested project does not exist or you may not have access.", variant: "destructive"});
            }
          }
        }, (error: any) => { // Error callback for project listener
          if (!isMounted) return;
          if (!currentUser && !authLoading && !router.pathname?.startsWith('/login')) { // User logged out
            console.log("Project listener permission error after logout (expected), ignoring toast.", error.message);
            if (isLoading && isMounted) setIsLoading(false);
            return;
          }
          console.error("Firebase project listener error on Project Page:", error);
          if (error.code === 'PERMISSION_DENIED') {
             toast({ title: "Access Denied", description: "You don't have permission to view this project.", variant: "destructive" });
          } else {
             toast({ title: "Error Loading Project", description: error.message || "Could not sync project details.", variant: "destructive" });
          }
          if (isMounted && isLoading) setIsLoading(false);
        });

      } catch (error: any) { // Catch errors from initial data fetching (getUsers)
        if (!isMounted) return;
        console.error("Failed to initialize project page (initial data fetch):", error);
        if (error.code === 'PERMISSION_DENIED') { // This might be for getUsers if rules are very strict
            toast({ title: "Access Denied", description: "You may not have permission to fetch initial project data.", variant: "destructive"});
        } else {
            toast({ title: "Error Loading Project Page", description: error.message || "Failed to load project details.", variant: "destructive" });
        }
        if (isLoading && isMounted) setIsLoading(false);
      }
    };

    // Initial fetch logic based on auth state and allSystemUsers
    if (allSystemUsers.length > 0 || !authLoading) { // If users are already fetched or auth is done
        initializeProjectData();
    } else if (currentUser && !authLoading && allSystemUsers.length === 0) { // If user is loaded, auth done, but users not yet fetched
        setIsLoading(true); // Keep loading true
        getUsers()
            .then(usersData => {
                if (isMounted) {
                    setAllSystemUsers(usersData);
                    initializeProjectData(); // Now initialize with users
                }
            })
            .catch(err => {
                if(isMounted) {
                    console.error("Failed to fetch all system users in main effect (ProjectPage):", err);
                     if (err.code === 'PERMISSION_DENIED') {
                        toast({ title: "Access Denied", description: "Could not load system users for data enrichment.", variant: "destructive" });
                    } else {
                        toast({ title: "Error", description: "Could not load system users for data enrichment.", variant: "destructive" });
                    }
                    setIsLoading(false); // Stop loading on error
                }
            });
    }

    // Cleanup function
    return () => {
      isMounted = false;
      if (tasksListenerUnsubscribe) {
         tasksListenerUnsubscribe();
         // console.log("[MainProjectPage] Tasks listener unsubscribed for project:", params.projectId);
      }
      if (projectListenerUnsubscribe) {
         projectListenerUnsubscribe();
         // console.log("[MainProjectPage] Project listener unsubscribed for project:", params.projectId);
      }
    };
  }, [params.projectId, currentUser, authLoading, toast, router]); // Dependencies for the main effect


  useEffect(() => {
    const taskIdToOpenComments = searchParams.get('openCommentsForTask');
    if (taskIdToOpenComments && tasks.length > 0) {
      const taskToView = tasks.find(t => t.id === taskIdToOpenComments);
      if (taskToView) {
        setTaskForComments(taskToView);
        setIsCommentsDialogOpen(true);
        // Clear the query param from URL without full page reload
        const currentPath = `/projects/${params.projectId}`;
        router.replace(currentPath, { scroll: false });
      }
    }
  }, [searchParams, tasks, params.projectId, router]);


  const handleTaskCreated = (newTask: Task) => {
    // RTDB listener should pick this up. We might add optimistic update here later if needed.
    console.log("Task created (handled by RTDB listener):", newTask.title);
  };

  const handleTaskColumnChange = async (taskId: string, newColumnId: string) => {
    const originalTasks = [...tasks];
    // Optimistic update
    const taskIndex = originalTasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return;

    const optimisticallyUpdatedTask = { ...originalTasks[taskIndex], columnId: newColumnId };
    const newOptimisticTasks = [...originalTasks];
    newOptimisticTasks[taskIndex] = optimisticallyUpdatedTask;
    setTasks(newOptimisticTasks.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))); // Keep sorting consistent

    try {
      await updateTaskColumnId(taskId, newColumnId);
      // RTDB listener should confirm this change.
    } catch (error: any) {
      // Revert optimistic update on error
      setTasks(originalTasks.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)));
      toast({
        title: "Update Failed",
        description: `Could not update column for "${optimisticallyUpdatedTask.title}". ${error.message || ""}`,
        variant: "destructive",
      });
    }
  };

  const handleSaveColumnName = async (columnId: string, newName: string) => {
    if (!project || !currentUser || !canManageCurrentProjectFeatures) return;
    if (!newName.trim()) {
      toast({ title: "Invalid Name", description: "Column name cannot be empty.", variant: "destructive" });
      return;
    }
    // Optimistic update for UI (will be confirmed by RTDB listener for project updates)
    const updatedColumns = project.columns?.map(col =>
      col.id === columnId ? { ...col, name: newName.trim() } : col
    ) || [];

    try {
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns, project.docCategoryAccess, project.dueDate, project.phases);
      toast({ title: "Column Renamed", description: `Column name updated to "${newName.trim()}".` });
      // Project state update will be handled by the project listener
    } catch (error: any) {
      toast({ title: "Rename Failed", description: error.message || "Could not rename column.", variant: "destructive" });
      // Revert might be complex here if project listener hasn't updated with old columns.
      // For simplicity, we rely on the listener to eventually show the correct state or user re-edits.
    }
  };

  const handleAddNewColumn = async () => {
    if (!project || !currentUser || !canManageCurrentProjectFeatures || !newColumnName.trim()) {
      toast({ title: "Invalid Input", description: "New column name cannot be empty or action unauthorized.", variant: "destructive" });
      if (!newColumnName.trim()) setNewColumnName(""); // Clear input if only whitespace
      return;
    }
    setIsSavingColumn(true);
    const currentColumns = project.columns || [];
    const newOrder = currentColumns.length > 0 ? Math.max(...currentColumns.map(c => c.order)) + 1 : 0;
    const newColumnToAdd: ProjectColumn = {
      id: `col_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: newColumnName.trim(),
      order: newOrder,
    };

    const updatedColumns = [...currentColumns, newColumnToAdd];

    try {
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns, project.docCategoryAccess, project.dueDate, project.phases);
      toast({ title: "Column Added", description: `Column "${newColumnToAdd.name}" has been added.` });
      setIsAddColumnDialogOpen(false);
      setNewColumnName("");
      // Project state update will be handled by the project listener
    } catch (error: any) {
      toast({ title: "Add Column Failed", description: error.message || "Could not add new column.", variant: "destructive" });
    } finally {
      setIsSavingColumn(false);
    }
  };

  const handleOpenEditTaskDialog = (task: EnrichedTask) => {
    if (!canManageCurrentProjectFeatures && task.assignedTo !== currentUser?.id) { // Check if current user is the assignee
        toast({title: "Access Denied", description: "You cannot edit tasks not assigned to you unless you manage the project.", variant: "destructive"});
        return;
    }
    setTaskToEdit(task);
    setIsEditTaskDialogOpen(true);
  };

  const handleTaskUpdated = (updatedTaskData: Task) => {
    // RTDB listener will update the tasks state.
    toast({ title: "Task Updated", description: `Task "${updatedTaskData.title}" has been updated.`});
  };

  const handleOpenDeleteColumnDialog = (columnId: string) => {
    if (!canManageCurrentProjectFeatures) {
      toast({title: "Access Denied", description: "You cannot delete columns.", variant: "destructive"});
      return;
    }
    // Check only general tasks for this project page
    if (tasks.some(task => task.columnId === columnId && !task.phaseId)) {
      toast({
        title: "Cannot Delete Column",
        description: "This column contains tasks for the general project. Please move or delete them before deleting the column.",
        variant: "destructive",
        duration: 7000,
      });
      return;
    }
    setColumnToDeleteId(columnId);
    setIsDeleteColumnConfirmOpen(true);
  };

  const handleConfirmDeleteColumn = async () => {
    if (!project || !currentUser || !canManageCurrentProjectFeatures || !columnToDeleteId) return;

    setIsDeletingColumn(true);
    const updatedColumns = project.columns?.filter(col => col.id !== columnToDeleteId) || [];

    try {
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns, project.docCategoryAccess, project.dueDate, project.phases);
      toast({ title: "Column Deleted", description: "The column has been deleted." });
      setColumnToDeleteId(null);
      setIsDeleteColumnConfirmOpen(false);
      // Project state update will be handled by the project listener
    } catch (error: any) {
      toast({ title: "Delete Column Failed", description: error.message || "Could not delete column.", variant: "destructive" });
    } finally {
      setIsDeletingColumn(false);
    }
  };

  const handleOpenDeleteTaskDialog = (task: EnrichedTask) => {
     if (!canManageCurrentProjectFeatures && task.assignedTo !== currentUser?.id) { // Check if current user is the assignee
        toast({title: "Access Denied", description: "You cannot delete tasks not assigned to you unless you manage the project.", variant: "destructive"});
        return;
    }
    setTaskToDelete(task);
    setIsDeleteTaskConfirmOpen(true);
  };

  const handleConfirmDeleteTask = async () => {
    if (!taskToDelete) return;
    setIsDeletingTask(true);
    try {
      await deleteTaskData(taskToDelete.id);
      toast({ title: "Task Deleted", description: `Task "${taskToDelete.title}" has been deleted.` });
      // RTDB listener will remove the task from the state.
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete task.", variant: "destructive" });
    } finally {
      setIsDeletingTask(false);
      setIsDeleteTaskConfirmOpen(false);
      setTaskToDelete(null);
    }
  };

  const handleViewComments = (task: EnrichedTask) => {
    setTaskForComments(task);
    setIsCommentsDialogOpen(true);
  };

  // Handler for when phases are updated in ManagePhasesDialog
  const handlePhasesUpdated = () => {
    fetchProjectData(); // Re-fetch project data to get updated phases
  };


  // Initial loading state check
  if (isLoading || (authLoading && !project)) { // Show skeleton if auth is loading AND project is not yet set
    return (
      <div className="container mx-auto py-4">
        {/* Skeletons for header */}
        <Skeleton className="h-10 w-48 mb-2" />
        <Skeleton className="h-8 w-3/4 mb-4" />
        <div className="flex items-center space-x-2 mb-6">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-8 rounded-full" />
        </div>
        {/* Skeletons for Kanban columns */}
        <div className="flex flex-row overflow-x-auto gap-6 pb-4">
            {[1,2,3].map(i => (
                 <Skeleton key={i} className="h-[400px] w-80 flex-shrink-0" />
            ))}
        </div>
      </div>
    );
  }

  // Project not found state
  if (!project) {
    return (
      <div className="container mx-auto py-4 text-center">
        <h1 className="text-2xl font-bold">Project Not Found</h1>
        <p className="text-muted-foreground">It might have been deleted or you may not have access.</p>
        <Button asChild variant="link" className="mt-4">
          <Link href="/groups">Go back to Groups & Projects</Link>
        </Button>
      </div>
    );
  }

  // Ensure project.columns is an array before sorting/using
  const projectColumns = project.columns ? [...project.columns].sort((a, b) => a.order - b.order) : [];
  const projectPhases = project.phases ? [...project.phases].sort((a, b) => a.order - b.order) : [];


  // Ensure allSystemUsers is available for Avatar mapping
  const projectMembers: User[] = project.members && allSystemUsers.length > 0
    ? allSystemUsers.filter(user => project.members.includes(user.id))
    : [];


  return (
    <TooltipProvider>
    <div className="container mx-auto flex flex-col h-full py-1">
      {/* Header Section */}
      <div className="mb-6">
        <Button variant="outline" size="sm" asChild className="mb-4">
          <Link href="/groups"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Groups</Link>
        </Button>
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            {/* Project Title and Description */}
            <div className="flex-grow">
                <div className="flex items-center gap-3 mb-1">
                    <FolderKanban className="h-7 w-7 sm:h-8 sm:w-8 text-primary" />
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{project.name}</h1>
                </div>
                {project.description && <p className="text-muted-foreground mt-1 text-sm sm:text-base">{project.description}</p>}
                {/* Project Members Avatars */}
                <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mt-3">
                    <UsersIconHost className="h-5 w-5 text-muted-foreground" />
                    {projectMembers.map(member => (
                        <Tooltip key={member.id}>
                            <TooltipTrigger>
                                <Avatar className="h-8 w-8 border-2 border-background shadow-sm">
                                    <AvatarImage
                                      src={member.avatarUrl || undefined}
                                      alt={member.name || "User"}
                                      data-ai-hint={member.dataAiHint || "person"}
                                    />
                                    <AvatarFallback>{member.name ? member.name.charAt(0).toUpperCase() : <UsersIconHost className="h-4 w-4" />}</AvatarFallback>
                                </Avatar>
                            </TooltipTrigger>
                            <TooltipContent><p>{member.name || "Unknown User"}</p></TooltipContent>
                        </Tooltip>
                    ))}
                    {projectMembers.length === 0 && <span className="text-sm text-muted-foreground">No members assigned</span>}
                </div>
            </div>
            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center w-full sm:w-auto">
              {canManageCurrentProjectFeatures && (
                 <Button variant="outline" size="sm" className="w-full sm:w-auto" onClick={() => setIsManagePhasesDialogOpen(true)}>
                    <Layers className="mr-2 h-4 w-4" /> Manage Phases
                 </Button>
              )}
              {canManageCurrentProjectFeatures && (
                <AlertDialog open={isAddColumnDialogOpen} onOpenChange={setIsAddColumnDialogOpen}>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="w-full sm:w-auto">
                      <PlusCircle className="mr-2 h-4 w-4" /> Add Column
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Add New Column</AlertDialogTitle>
                      <AlertDialogDescription>
                        Enter a name for the new Kanban column for general project tasks.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="py-2">
                      <Label htmlFor="new-column-name" className="sr-only">New Column Name</Label>
                      <Input
                        id="new-column-name"
                        value={newColumnName}
                        onChange={(e) => setNewColumnName(e.target.value)}
                        placeholder="e.g., Review"
                        disabled={isSavingColumn}
                      />
                    </div>
                    <AlertDialogFooter>
                      <AlertDialogCancel onClick={() => setNewColumnName("")} disabled={isSavingColumn}>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleAddNewColumn} disabled={isSavingColumn || !newColumnName.trim()}>
                        {isSavingColumn && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Add Column
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
              {/* Create Task Dialog - passing null for currentPhaseId for general tasks */}
              {canManageCurrentProjectFeatures && project && <CreateTaskDialog project={project} onTaskCreated={handleTaskCreated} currentPhaseId={null} />}
            </div>
        </div>
      </div>

      {/* Project Phases Section */}
      {projectPhases.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-3 flex items-center"><Layers className="mr-2 h-5 w-5 text-primary" />Project Phases</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projectPhases.map((phase) => (
              <Card key={phase.id} className="hover:shadow-md transition-shadow flex flex-col">
                <CardHeader>
                  <CardTitle className="text-lg">{phase.name}</CardTitle>
                  <Badge variant={phase.status === 'Completed' ? 'default' : phase.status === 'In Progress' ? 'secondary' : 'outline'}
                         className={cn(
                          phase.status === 'Completed' && "bg-green-500 hover:bg-green-600 text-white",
                          phase.status === 'In Progress' && "bg-blue-500 hover:bg-blue-600 text-white",
                          phase.status === 'Delayed' && "bg-red-500 hover:bg-red-600 text-white",
                          phase.status === 'On Hold' && "bg-yellow-500 hover:bg-yellow-600 text-black"
                         )}
                  >
                    {phase.status}
                  </Badge>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground space-y-1 flex-grow">
                  {phase.description && <p className="line-clamp-2">{phase.description}</p>}
                  {phase.startDate && <div><strong>Start:</strong> {format(parseISO(phase.startDate), "PP")}</div>}
                  {phase.endDate && <div><strong>End:</strong> {format(parseISO(phase.endDate), "PP")}</div>}
                </CardContent>
                <CardFooter>
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link href={`/projects/${project.id}/phases/${phase.id}`}>
                      <Eye className="mr-2 h-4 w-4" /> Open Phase
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* General Project Tasks Kanban Board Section */}
      {isLoading && projectColumns.length === 0 ? ( // Show skeleton if still loading AND columns aren't ready
         <div className="flex flex-row overflow-x-auto gap-6 pb-4 items-start">
            {[1,2,3].map(i => ( <Skeleton key={i} className="h-[400px] w-80 flex-shrink-0" /> ))}
        </div>
      ) : projectColumns.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground">
          <p>No columns defined for this project yet.</p>
          {canManageCurrentProjectFeatures && <p>Click "Add Column" to get started.</p>}
        </div>
      ) : (
        <>
        <h2 className="text-xl font-semibold mb-3 flex items-center"><FolderKanban className="mr-2 h-5 w-5 text-primary" />General Project Tasks</h2>
        <p className="text-sm text-muted-foreground mb-4">Tasks not assigned to a specific phase are shown here.</p>
        <div className="flex flex-row overflow-x-auto gap-6 pb-4 items-start">
          {projectColumns.map(column => (
            <div key={column.id} className="w-80 flex-shrink-0">
              <KanbanColumn
                column={column}
                // Pass only general tasks (tasks without phaseId) to this board
                tasks={tasks.filter(task => task.columnId === column.id && !task.phaseId)}
                project={project}
                currentUser={currentUser}
                onTaskColumnChange={handleTaskColumnChange}
                onTaskCreated={handleTaskCreated}
                onEditTask={handleOpenEditTaskDialog}
                onDeleteTask={handleOpenDeleteTaskDialog}
                onViewComments={handleViewComments}
                onSaveColumnName={handleSaveColumnName}
                onDeleteColumn={handleOpenDeleteColumnDialog}
                canManageColumn={canManageCurrentProjectFeatures}
              />
            </div>
          ))}
        </div>
        </>
      )}
    </div>

    {/* Dialogs */}
    {isManagePhasesDialogOpen && project && currentUser && (
        <ManagePhasesDialog
            isOpen={isManagePhasesDialogOpen}
            onClose={() => setIsManagePhasesDialogOpen(false)}
            project={project}
            currentUser={currentUser}
            onPhasesUpdated={handlePhasesUpdated}
        />
    )}

    {taskToEdit && project && (
        <EditTaskDialog
            isOpen={isEditTaskDialogOpen}
            onClose={() => { setIsEditTaskDialogOpen(false); setTaskToEdit(null); }}
            task={taskToEdit}
            project={project}
            allSystemUsers={allSystemUsers} // Pass all users
            onTaskUpdated={handleTaskUpdated}
        />
    )}

    {taskForComments && currentUser && (
      <TaskCommentsDialog
        isOpen={isCommentsDialogOpen}
        onClose={() => {
          setIsCommentsDialogOpen(false);
          setTaskForComments(null);
        }}
        task={taskForComments}
        currentUser={currentUser} // Pass current user
      />
    )}

    {columnToDeleteId && (
        <AlertDialog open={isDeleteColumnConfirmOpen} onOpenChange={setIsDeleteColumnConfirmOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure you want to delete this column?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This action cannot be undone. Deleting a column is only allowed if it contains no general project tasks.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => setColumnToDeleteId(null)} disabled={isDeletingColumn}>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleConfirmDeleteColumn} disabled={isDeletingColumn} className="bg-destructive hover:bg-destructive/90">
                        {isDeletingColumn && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Delete Column
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )}

    {taskToDelete && (
        <AlertDialog open={isDeleteTaskConfirmOpen} onOpenChange={setIsDeleteTaskConfirmOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure you want to delete this task?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This action will permanently delete the task: <span className="font-semibold">{taskToDelete.title}</span>.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => setTaskToDelete(null)} disabled={isDeletingTask}>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleConfirmDeleteTask} disabled={isDeletingTask} className="bg-destructive hover:bg-destructive/90">
                        {isDeletingTask && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Delete Task
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )}
    </TooltipProvider>
  );
}
    