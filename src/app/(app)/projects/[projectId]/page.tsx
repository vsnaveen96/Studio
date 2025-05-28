
"use client";

import type { Project, User, EnrichedTask, Task, ProjectColumn, Group } from "@/types";
import { useEffect, useState, use, useCallback } from "react";
import { getProjectById, getUsers, editProject, ensureProjectHasColumns, updateTaskColumnId, updateTask, deleteTaskData, getGroupById, sendUserNotification } from "@/lib/mock-data";
import { KanbanColumn } from "@/components/tasks/KanbanColumn";
import { CreateTaskDialog } from "@/components/tasks/CreateTaskDialog";
import { EditTaskDialog } from "@/components/tasks/EditTaskDialog";
import { TaskCommentsDialog } from "@/components/tasks/TaskCommentsDialog";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, FolderKanban, Users as UsersIconHost, Loader2, PlusCircle, AlertTriangle, Trash2, FileText, Users, UsersRound, ClipboardCheck, FileCheck2, Receipt, BookMarked } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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
import { useRouter } from "next/navigation";
import { isPast, isSameDay, addDays, startOfDay, parseISO } from 'date-fns';


const CEO_EMAIL = "ceo@saraswate.com";
const SARASWATE_PROJECTS_GROUP_NAME = "Saraswate Projects";

const getCompletedColumnId = (columns: ProjectColumn[] | undefined): string | undefined => {
  if (!columns) return undefined;
  const completedColById = columns.find(col => col.id === 'col_completed');
  if (completedColById) return completedColById.id;
  return columns.find(col => col.name.toLowerCase() === 'completed')?.id;
};

interface DocCategory {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
}

// Export this so EditProjectDialog can use it
export const docCategoriesForProjectPage: DocCategory[] = [
  { id: 'proposal', title: 'Proposal/Quotation', description: 'Documents related to project proposals and quotations.', icon: FileText },
  { id: 'client_meetings', title: 'Meetings with Clients', description: 'Minutes and notes from client meetings.', icon: Users },
  { id: 'dev_meetings', title: 'Meeting for Development', description: 'Internal development team meeting notes.', icon: UsersRound },
  { id: 'testing', title: 'Testing', description: 'Test plans, cases, and reports.', icon: ClipboardCheck },
  { id: 'closure', title: 'Closure', description: 'Project closure documents and sign-offs.', icon: FileCheck2 },
  { id: 'invoices', title: 'Invoices', description: 'Billing and invoice documents.', icon: Receipt }, // Still kept here, CEO-only logic applied in render
];


export default function ProjectPage({ params: paramsPromise }: { params: Promise<{ projectId: string }> }) {
  const params = use(paramsPromise);
  const { toast } = useToast();
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [projectGroup, setProjectGroup] = useState<Group | null>(null);
  const [tasks, setTasks] = useState<EnrichedTask[]>([]);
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
    let projectQueryRef: any = null; // Use `any` or more specific Query type if available
    let tasksQueryRef: any = null;   // Use `any` or more specific Query type if available


    const initializeProjectData = async () => {
      if (!isMounted || !params.projectId) {
        if(isMounted) setIsLoading(false);
        return;
      }

      if (authLoading) { // Wait for auth to finish loading
        if(isMounted) setIsLoading(true);
        return;
      }

      if (!currentUser) { // If no user after auth loading, redirect
        if(isMounted) {
          setIsLoading(false);
          setProject(null);
          setProjectGroup(null);
          setTasks([]);
          if(!authLoading && router.pathname?.startsWith('/login')) { /* no-op, already navigating */ } else if (!authLoading) {router.replace('/login');}
        }
        return;
      }
      
      if(isMounted) setIsLoading(true);

      try {
        // Fetch all system users once if not already fetched
        if (allSystemUsers.length === 0) {
            const usersData = await getUsers();
            if (!isMounted) return; // Check mounted status after async operation
            setAllSystemUsers(usersData);
        }
        
        // Listener for Project Details
        projectQueryRef = dbRef(db, `projects/${params.projectId}`);
        projectListenerUnsubscribe = onValue(projectQueryRef, async (snapshot) => {
          if (!isMounted || !currentUser) { // Re-check currentUser inside listener callbacks
            if (isMounted && !currentUser) { // Specifically handle if user logs out while listener is active
               setProject(null); 
               setProjectGroup(null);
               setTasks([]);
               setIsLoading(false);
            } else if (isMounted) { // Generic cleanup if component unmounted
               setIsLoading(false);
            }
            return;
          }
          if (snapshot.exists()) {
            let projectDataFromDB = { id: snapshot.key!, ...snapshot.val() } as Project;
            
            // Ensure project has columns, save to DB if not
            try {
              const ensuredProjectData = await ensureProjectHasColumns(projectDataFromDB);
              if(isMounted) setProject(ensuredProjectData);
              projectDataFromDB = ensuredProjectData; // Use the potentially updated data

              // Fetch associated group
              if (projectDataFromDB.groupId) {
                const group = await getGroupById(projectDataFromDB.groupId);
                if(isMounted) setProjectGroup(group || null);
              } else {
                if(isMounted) setProjectGroup(null);
              }

            } catch (ensureError: any) {
                console.error("Error ensuring project columns or fetching group:", ensureError);
                toast({ title: "Project Setup Error", description: ensureError.message || "Could not fully load project details.", variant: "destructive"});
                if(isMounted) setProject(projectDataFromDB); // Set project even if ensure/group fetch fails
                // Attempt to fetch group even if ensureProjectHasColumns failed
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
            

            // Setup/Reset listener for Tasks for this project (if project data changed)
            if (tasksListenerUnsubscribe) {
              off(tasksQueryRef, 'value', tasksListenerUnsubscribe); // Detach previous task listener
            }
            
            tasksQueryRef = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(params.projectId));
            tasksListenerUnsubscribe = onValue(tasksQueryRef, (tasksSnapshot) => {
              if (!isMounted || !currentUser || !projectDataFromDB) { // Also check projectDataFromDB
                  if(isMounted && !currentUser) { // Specifically handle if user logs out
                      setTasks([]); // Clear tasks if user logged out
                      if (isLoading) setIsLoading(false); // Ensure loading is stopped
                  } else if (isMounted) { // Generic cleanup if component unmounted
                      if (isLoading) setIsLoading(false);
                  }
                  return;
              }
              const tasksFromDb: Task[] = [];
              tasksSnapshot.forEach(childSnapshot => {
                tasksFromDb.push({ id: childSnapshot.key!, ...childSnapshot.val() });
              });

              // Use the 'allSystemUsers' state which is now populated once
              const currentProjectName = projectDataFromDB.name; // Use name from current projectData snapshot
              const currentProjectColumns = projectDataFromDB.columns; // Use columns from current projectData
              // Ensure allSystemUsers is available from the outer scope's state
              const currentAllSystemUsersForEnrichment = allSystemUsers;


              const enriched = tasksFromDb.map(task => {
                const assignedUser = task.assignedTo ? currentAllSystemUsersForEnrichment.find(u => u.id === task.assignedTo) : undefined;
                return {
                  ...task,
                  assignedUser: assignedUser,
                  projectName: currentProjectName,
                  projectColumns: currentProjectColumns,
                };
              }).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); // Sort by oldest first for Kanban display

              if (isMounted) setTasks(enriched);

              // Due date notifications
              if (projectDataFromDB && currentUser && (currentUser.email === CEO_EMAIL || currentUser.roles?.includes('CTO'))) {
                const today = startOfDay(new Date());
                const twoDaysFromNow = startOfDay(addDays(today, 2));
                const completedColumnId = getCompletedColumnId(currentProjectColumns);

                enriched.forEach(task => {
                  if (task.dueDate && task.columnId !== completedColumnId) {
                    try {
                      const taskDueDate = startOfDay(parseISO(task.dueDate));

                      // Overdue check for CEO & CTO
                      if (isPast(taskDueDate) && !isSameDay(taskDueDate, today)) {
                        sendUserNotification(currentUser.id, {
                          type: 'task_overdue',
                          title: "Task Overdue",
                          messageSnippet: `Task '${task.title}' in project '${projectDataFromDB.name}' was due on ${new Date(task.dueDate!).toLocaleDateString()}.`,
                          entityId: task.id,
                          entityName: task.title,
                          navigateTo: `/projects/${projectDataFromDB.id}`,
                        }).catch(console.error); // Catch potential errors from sendUserNotification
                      }

                      // Due soon check for CTO
                      if (currentUser.roles?.includes('CTO') && isSameDay(taskDueDate, twoDaysFromNow)) {
                        sendUserNotification(currentUser.id, {
                          type: 'task_due_soon',
                          title: "Task Due Soon",
                          messageSnippet: `Task '${task.title}' in project '${projectDataFromDB.name}' is due in 2 days.`,
                          entityId: task.id,
                          entityName: task.title,
                          navigateTo: `/projects/${projectDataFromDB.id}`,
                        }).catch(console.error); // Catch potential errors from sendUserNotification
                      }
                    } catch (dateError) {
                      console.warn(`Could not parse due date for task ${task.id}: ${task.dueDate}`, dateError);
                    }
                  }
                });
              }


              if (isLoading && isMounted) setIsLoading(false); // Set loading to false after tasks are processed
            }, (error) => {
              if (!isMounted) return;
              if (!currentUser) { // User logged out, suppress toast
                console.log("Task listener permission error after logout, ignoring toast.", error.message);
                if (isLoading && isMounted) setIsLoading(false);
                return;
              }
              console.error("Firebase tasks listener error:", error);
              if (error.code === 'PERMISSION_DENIED') {
                  toast({ title: "Access Denied", description: "You don't have permission to view tasks for this project.", variant: "destructive" });
              } else {
                  toast({ title: "Error Listening to Tasks", description: error.message || "Could not sync tasks.", variant: "destructive" });
              }
              if (isLoading && isMounted) setIsLoading(false);
            });


          } else {
            // Project not found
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
          if (!currentUser) { // User logged out, suppress toast
            console.log("Project listener permission error after logout, ignoring toast.", error.message);
            if (isLoading && isMounted) setIsLoading(false);
            return;
          }
          console.error("Firebase project listener error:", error);
          if (error.code === 'PERMISSION_DENIED') {
             toast({ title: "Access Denied", description: "You don't have permission to view this project.", variant: "destructive" });
          } else {
             toast({ title: "Error Loading Project", description: error.message || "Could not sync project details.", variant: "destructive" });
          }
          if (isMounted && isLoading) setIsLoading(false);
        });

      } catch (error: any) { // Catch errors from initial getUsers() or other setup
        if (!isMounted) return;
        console.error("Failed to initialize project page (initial data fetch):", error);
        toast({ title: "Error Loading Project Page", description: error.message || "Failed to load project details.", variant: "destructive" });
        if (isLoading && isMounted) setIsLoading(false);
      }
    };
    
    // Initial call logic
    if (currentUser && !authLoading && allSystemUsers.length === 0) { // If users aren't loaded yet but auth is done
        setIsLoading(true); // Keep loading true
        getUsers()
            .then(usersData => {
                if (isMounted) {
                    setAllSystemUsers(usersData);
                    initializeProjectData(); // Now call initializeProjectData after users are set
                }
            })
            .catch(err => {
                if(isMounted) {
                    console.error("Failed to fetch all system users in main effect:", err);
                    toast({ title: "Error", description: "Could not load system users for enrichment.", variant: "destructive" });
                    setIsLoading(false); // Stop loading on critical error
                }
            });
    } else if (currentUser && !authLoading && allSystemUsers.length > 0) { // Users already loaded
        initializeProjectData();
    } else if (!currentUser && !authLoading) { // No user, not loading auth -> redirect
        setIsLoading(false);
        if(!router.pathname?.startsWith('/login')) router.replace('/login');
    }
    // If authLoading is true, the effect will re-run when authLoading becomes false.

    return () => {
      isMounted = false;
      if (tasksListenerUnsubscribe && tasksQueryRef) {
         off(tasksQueryRef, 'value', tasksListenerUnsubscribe);
      }
      if (projectListenerUnsubscribe && projectQueryRef) {
         off(projectQueryRef, 'value', projectListenerUnsubscribe);
      }
    };
  }, [params.projectId, currentUser, authLoading, toast, router, allSystemUsers]); // Added allSystemUsers to dependencies


  const handleTaskCreated = (newTask: Task) => {
    // RTDB listener will handle adding the task to the UI
    // No explicit setTasks update needed here anymore if listener is working correctly.
    // toast({ title: "Task Created", description: `Task "${newTask.title}" has been added.`});
  };

  const handleTaskColumnChange = async (taskId: string, newColumnId: string) => {
    const originalTasks = [...tasks]; // For potential rollback on error
    const taskIndex = originalTasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return;

    // Optimistic UI update
    const optimisticallyUpdatedTask = { ...originalTasks[taskIndex], columnId: newColumnId };
    const newOptimisticTasks = [...originalTasks];
    newOptimisticTasks[taskIndex] = optimisticallyUpdatedTask;
    setTasks(newOptimisticTasks.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)));

    try {
      await updateTaskColumnId(taskId, newColumnId);
      // Success: RTDB listener should eventually confirm and update state,
      // but optimistic update already handled the visual change.
    } catch (error: any) {
      // Rollback optimistic update on error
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

    const updatedColumns = project.columns?.map(col =>
      col.id === columnId ? { ...col, name: newName.trim() } : col
    ) || [];

    try {
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns, project.docCategoryAccess);
      toast({ title: "Column Renamed", description: `Column name updated to "${newName.trim()}".` });
      // RTDB listener for project should update the UI
    } catch (error: any) {
      toast({ title: "Rename Failed", description: error.message || "Could not rename column.", variant: "destructive" });
      // Listener should revert if DB update failed, or refetch could be triggered.
    }
  };

  const handleAddNewColumn = async () => {
    if (!project || !currentUser || !canManageCurrentProjectFeatures || !newColumnName.trim()) {
      toast({ title: "Invalid Input", description: "New column name cannot be empty or action unauthorized.", variant: "destructive" });
      if (!newColumnName.trim()) setNewColumnName("");
      return;
    }
    setIsSavingColumn(true);
    const currentColumns = project.columns || [];
    const newOrder = currentColumns.length > 0 ? Math.max(...currentColumns.map(c => c.order)) + 1 : 0;
    const newColumnToAdd: ProjectColumn = {
      id: `col_${Date.now()}`,
      name: newColumnName.trim(),
      order: newOrder,
    };

    const updatedColumns = [...currentColumns, newColumnToAdd];

    try {
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns, project.docCategoryAccess);
      toast({ title: "Column Added", description: `Column "${newColumnToAdd.name}" has been added.` });
      setIsAddColumnDialogOpen(false);
      setNewColumnName("");
      // RTDB listener for project should update the UI
    } catch (error: any) {
      toast({ title: "Add Column Failed", description: error.message || "Could not add new column.", variant: "destructive" });
    } finally {
      setIsSavingColumn(false);
    }
  };

  const handleOpenEditTaskDialog = (task: EnrichedTask) => {
    if (!canManageCurrentProjectFeatures && task.assignedTo !== currentUser?.id) {
        toast({title: "Access Denied", description: "You cannot edit tasks not assigned to you unless you manage the project.", variant: "destructive"});
        return;
    }
    setTaskToEdit(task);
    setIsEditTaskDialogOpen(true);
  };

  const handleTaskUpdated = (updatedTaskData: Task) => {
    // Listener should handle UI update, but we can show a toast here
    toast({ title: "Task Updated", description: `Task "${updatedTaskData.title}" has been updated.`});
  };

  const handleOpenDeleteColumnDialog = (columnId: string) => {
    if (!canManageCurrentProjectFeatures) {
      toast({title: "Access Denied", description: "You cannot delete columns.", variant: "destructive"});
      return;
    }
    if (tasks.some(task => task.columnId === columnId)) {
      toast({
        title: "Cannot Delete Column",
        description: "This column contains tasks. Please move or delete the tasks before deleting the column.",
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
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns, project.docCategoryAccess);
      toast({ title: "Column Deleted", description: "The column has been deleted." });
      setColumnToDeleteId(null);
      setIsDeleteColumnConfirmOpen(false);
      // RTDB listener for project should update the UI
    } catch (error: any) {
      toast({ title: "Delete Column Failed", description: error.message || "Could not delete column.", variant: "destructive" });
    } finally {
      setIsDeletingColumn(false);
    }
  };

  const handleOpenDeleteTaskDialog = (task: EnrichedTask) => {
     if (!canManageCurrentProjectFeatures && task.assignedTo !== currentUser?.id) {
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
      // RTDB listener for tasks should update the UI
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


  if (isLoading || (authLoading && !project)) { // Still show loading if auth is happening and project isn't set
    return (
      <div className="container mx-auto py-4">
        <Skeleton className="h-10 w-48 mb-2" />
        <Skeleton className="h-8 w-3/4 mb-4" />
        <div className="flex items-center space-x-2 mb-6">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-8 rounded-full" />
        </div>
        <div className="flex flex-row overflow-x-auto gap-6 pb-4">
            {[1,2,3].map(i => (
                 <Skeleton key={i} className="h-[400px] w-80 flex-shrink-0" />
            ))}
        </div>
      </div>
    );
  }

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

  const projectColumns = project.columns ? [...project.columns].sort((a, b) => a.order - b.order) : [];

  const projectMembers: User[] = project.members && allSystemUsers.length > 0
    ? allSystemUsers.filter(user => project.members.includes(user.id))
    : [];

  const canViewDocsSection = currentUser && (currentUser.email === CEO_EMAIL || currentUser.roles?.includes('CGO') || currentUser.roles?.includes('CTO'));


  return (
    <TooltipProvider>
    <div className="container mx-auto flex flex-col h-full py-1">
      <div className="mb-6">
        <Button variant="outline" size="sm" asChild className="mb-4">
          <Link href="/groups"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Groups</Link>
        </Button>
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="flex-grow">
                <div className="flex items-center gap-3">
                    <FolderKanban className="h-8 w-8 text-primary" />
                    <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
                </div>
                {project.description && <p className="text-muted-foreground mt-1">{project.description}</p>}
                <div className="flex items-center space-x-2 mt-2">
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
            <div className="flex flex-col sm:flex-row gap-2 items-start md:items-center">
              {canManageCurrentProjectFeatures && (
                <AlertDialog open={isAddColumnDialogOpen} onOpenChange={setIsAddColumnDialogOpen}>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm">
                      <PlusCircle className="mr-2 h-4 w-4" /> Add Column
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Add New Column</AlertDialogTitle>
                      <AlertDialogDescription>
                        Enter a name for the new Kanban column.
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
              {canManageCurrentProjectFeatures && project && <CreateTaskDialog project={project} onTaskCreated={handleTaskCreated} />}
            </div>
        </div>
      </div>

      {isLoading && projectColumns.length === 0 ? (
         <div className="flex flex-row overflow-x-auto gap-6 pb-4 items-start">
            {[1,2,3].map(i => ( <Skeleton key={i} className="h-[400px] w-80 flex-shrink-0" /> ))}
        </div>
      ) : projectColumns.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground">
          <p>No columns defined for this project yet.</p>
          {canManageCurrentProjectFeatures && <p>Click "Add Column" to get started.</p>}
        </div>
      ) : (
        <div className="flex flex-row overflow-x-auto gap-6 pb-4 items-start">
          {projectColumns.map(column => (
            <div key={column.id} className="w-80 flex-shrink-0">
              <KanbanColumn
                column={column}
                tasks={tasks.filter(task => task.columnId === column.id)}
                project={project}
                currentUser={currentUser}
                onTaskColumnChange={handleTaskColumnChange}
                onTaskCreated={handleTaskCreated} // This prop is now less critical with RTDB listeners for tasks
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
      )}

      {/* Docs Section */}
      {canViewDocsSection && (
        <div className="mt-12 mb-8">
          <div className="flex items-center mb-6 space-x-3">
            <BookMarked className="h-7 w-7 text-primary" />
            <h2 className="text-2xl font-semibold tracking-tight">Project Documents</h2>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {docCategoriesForProjectPage.map(category => {
              // CEO always sees everything
              if (currentUser?.email === CEO_EMAIL && category.id === 'invoices') {
                 // CEO always sees invoices
              } else if (currentUser?.email === CEO_EMAIL) {
                // CEO sees other categories
              }
              // For non-CEO users, check docCategoryAccess
              else if (project.docCategoryAccess && project.docCategoryAccess[category.id]) {
                const userRoles = currentUser?.roles || [];
                const allowedRolesForCategory = project.docCategoryAccess[category.id];
                const hasAccess = userRoles.some(role => allowedRolesForCategory.includes(role as any)); // Cast needed if roles in type are stricter
                if (!hasAccess) return null; // Skip rendering this category if user doesn't have access
              } else if (category.id !== 'invoices') { // If no specific access defined, and not CEO, and not invoices, hide
                return null;
              }
              // Special handling for invoices if not CEO
              else if (category.id === 'invoices' && currentUser?.email !== CEO_EMAIL) {
                return null;
              }


              const IconComponent = category.icon;
              return (
                <Card key={category.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center text-lg">
                      <IconComponent className="mr-3 h-6 w-6 text-muted-foreground" />
                      {category.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">{category.description}</p>
                    <Button variant="outline" size="sm" disabled>
                      View/Add Docs
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}


    </div>

    {taskToEdit && project && (
        <EditTaskDialog
            isOpen={isEditTaskDialogOpen}
            onClose={() => { setIsEditTaskDialogOpen(false); setTaskToEdit(null); }}
            task={taskToEdit}
            project={project}
            allSystemUsers={allSystemUsers}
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
        currentUser={currentUser}
      />
    )}

    {columnToDeleteId && (
        <AlertDialog open={isDeleteColumnConfirmOpen} onOpenChange={setIsDeleteColumnConfirmOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure you want to delete this column?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This action cannot be undone. Deleting a column is only allowed if it contains no tasks.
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
