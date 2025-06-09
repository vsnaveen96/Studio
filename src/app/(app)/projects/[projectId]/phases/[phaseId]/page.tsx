
"use client";

import type { Project, User, EnrichedTask, Task, ProjectColumn, Group, ProjectDocument, ProjectPhase, ProjectPhaseStatus } from "@/types";
import { useEffect, useState, use, useCallback } from "react";
import { getProjectById, getUsers, editProject, ensureProjectHasColumns, updateTaskColumnId, updateTask, deleteTaskData, getGroupById, sendUserNotification } from "@/lib/mock-data";
import { KanbanColumn } from "@/components/tasks/KanbanColumn";
import { CreateTaskDialog } from "@/components/tasks/CreateTaskDialog";
import { EditTaskDialog } from "@/components/tasks/EditTaskDialog";
import { TaskCommentsDialog } from "@/components/tasks/TaskCommentsDialog";
import { ProjectDocumentsDialog } from "@/components/projects/ProjectDocumentsDialog";
import { docCategoriesConfig, type DocCategory } from "@/config/documentCategories";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, FolderKanban, Users as UsersIconHost, Loader2, PlusCircle, AlertTriangle, Trash2, FileText, Users, UsersRound, ClipboardCheck, FileCheck2, Receipt, BookMarked, Layers, ChevronDown } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PROJECT_PHASE_STATUSES } from "@/types";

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
  AlertDialogDescription as AlertDialogDescInternal, 
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter, useSearchParams } from "next/navigation";
import { format, parseISO } from "date-fns";
import { SARASWATE_PROJECTS_GROUP_NAME } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const CEO_EMAIL = "ceo@saraswate.com";

export default function ProjectPhasePage({ params: paramsPromise }: { params: Promise<{ projectId: string, phaseId: string }> }) {
  const params = use(paramsPromise);
  const { toast } = useToast();
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [project, setProject] = useState<Project | null>(null);
  const [currentPhase, setCurrentPhase] = useState<ProjectPhase | null>(null);
  const [tasks, setTasks] = useState<EnrichedTask[]>([]);
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [canManageCurrentPhase, setCanManageCurrentPhase] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [taskToEdit, setTaskToEdit] = useState<EnrichedTask | null>(null);
  const [isEditTaskDialogOpen, setIsEditTaskDialogOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<EnrichedTask | null>(null);
  const [isDeleteTaskConfirmOpen, setIsDeleteTaskConfirmOpen] = useState(false);
  const [isDeletingTask, setIsDeletingTask] = useState(false);
  const [taskForComments, setTaskForComments] = useState<EnrichedTask | null>(null);
  const [isCommentsDialogOpen, setIsCommentsDialogOpen] = useState(false);

  const [isProjectDocsDialogOpen, setIsProjectDocsDialogOpen] = useState(false);
  const [selectedDocCategory, setSelectedDocCategory] = useState<DocCategory | null>(null);

  const [isAddColumnDialogOpen, setIsAddColumnDialogOpen] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");
  const [isSavingColumn, setIsSavingColumn] = useState(false);
  const [columnToDeleteId, setColumnToDeleteId] = useState<string | null>(null);
  const [isDeleteColumnConfirmOpen, setIsDeleteColumnConfirmOpen] = useState(false);
  const [isDeletingColumn, setIsDeletingColumn] = useState(false);

  let projectQueryRef: any = null;
  let tasksQueryRef: any = null;

  useEffect(() => {
    let isMounted = true;
    let tasksListenerUnsubscribe: Unsubscribe | undefined;
    let projectListenerUnsubscribe: Unsubscribe | undefined;

    projectQueryRef = null;
    tasksQueryRef = null;

    const initializePhaseData = async () => {
      if (!isMounted || !params.projectId || !params.phaseId) {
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
          setCurrentPhase(null);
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
        projectListenerUnsubscribe = onValue(projectQueryRef, async (projectSnapshot) => {
          if (!isMounted || !currentUser) return;
          if (projectSnapshot.exists()) {
            const projectDataFromDB = { id: projectSnapshot.key!, ...projectSnapshot.val() } as Project;
            const ensuredProjectData = await ensureProjectHasColumns(projectDataFromDB);
            if (!isMounted) return;
            setProject(ensuredProjectData);

            const targetPhaseIdFromParams = params.phaseId;
            const phaseData = ensuredProjectData.phases?.find(p => p.id === targetPhaseIdFromParams);
            console.log(`[PhasePage LISTENER] Project data loaded. Target Phase ID from params: "${targetPhaseIdFromParams}". Found phaseData:`, phaseData ? {id: phaseData.id, name: phaseData.name} : "Not Found");


            if (phaseData) {
              if(isMounted) setCurrentPhase(phaseData);

              const projectGroup = ensuredProjectData.groupId ? await getGroupById(ensuredProjectData.groupId) : null;
              const isUserCEO = currentUser.email === CEO_EMAIL;
              const isUserCTO = currentUser.roles?.includes('CTO') || false;
              const isSaraswateProject = projectGroup?.name === SARASWATE_PROJECTS_GROUP_NAME;
              if(isMounted) setCanManageCurrentPhase(isUserCEO || (isUserCTO && isSaraswateProject));


              if (tasksListenerUnsubscribe) tasksListenerUnsubscribe();
              tasksQueryRef = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(params.projectId));
              tasksListenerUnsubscribe = onValue(tasksQueryRef, (tasksSnapshot) => {
                 setAllSystemUsers(currentAllSystemUsersState => {
                    const currentProjectDataForEnrichment = ensuredProjectData; 
                    const currentPhaseDataForEnrichment = phaseData; 

                    const targetPhaseIdForFiltering = params.phaseId;
                    // console.log(`[PhasePage LISTENER Task Processing] Target phase for filtering: "${targetPhaseIdForFiltering}"`);


                    if (!isMounted || !currentUser || !currentProjectDataForEnrichment || !currentPhaseDataForEnrichment) {
                        if(isMounted && !currentUser && !authLoading) {
                            setTasks([]);
                        }
                        if (isMounted && isLoading) setIsLoading(false);
                        return currentAllSystemUsersState;
                    }

                    const tasksFromDb: Task[] = [];
                    tasksSnapshot.forEach(childSnapshot => {
                        tasksFromDb.push({ id: childSnapshot.key!, ...childSnapshot.val() });
                    });
                    // console.log(`[PhasePage LISTENER Task Processing] Raw tasksFromDb (before filter):`, tasksFromDb.map(t => ({ id: t.id, title: t.title, phaseId: t.phaseId})));
                    
                    const phaseSpecificTasks = tasksFromDb.filter(task => {
                        // console.log(`[PhasePage LISTENER Task Processing] Filtering task: ${task.title} (ID: ${task.id}), task.phaseId: "${task.phaseId}", targetPhaseId: "${targetPhaseIdForFiltering}", Match: ${task.phaseId === targetPhaseIdForFiltering}`);
                        return task.phaseId === targetPhaseIdForFiltering;
                    });
                    // console.log(`[PhasePage LISTENER Task Processing] Filtered phaseSpecificTasks:`, phaseSpecificTasks.map(t => ({ id: t.id, title: t.title, phaseId: t.phaseId })));
                    
                    const currentProjectName = currentProjectDataForEnrichment.name;
                    const currentProjectColumns = currentProjectDataForEnrichment.columns;
                    const currentPhaseName = currentPhaseDataForEnrichment.name;

                    const enriched = phaseSpecificTasks.map(task => {
                        const assignedUser = task.assignedTo ? currentAllSystemUsersState.find(u => u.id === task.assignedTo) : undefined;
                        return {
                            ...task,
                            assignedUser: assignedUser,
                            projectName: currentProjectName,
                            projectColumns: currentProjectColumns,
                            phaseName: currentPhaseName,
                        };
                    }).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
                    
                    console.log(`[PhasePage] Setting tasks for phase ${params.phaseId}:`, enriched.map(t => ({id: t.id, title: t.title, phaseId: t.phaseId})));


                    if (isMounted) {
                      setTasks(enriched);
                    }
                    if (isMounted && isLoading) setIsLoading(false); 
                    return currentAllSystemUsersState;
                 });
              }, (error: any) => {
                if (!isMounted) return;
                if (!currentUser && !authLoading) return;
                console.error("Firebase tasks listener error on Phase Page:", error);
                toast({ title: "Error Listening to Tasks", description: error.message || "Could not sync tasks.", variant: "destructive" });
                if (isMounted && isLoading) setIsLoading(false);
              });
            } else {
              if (isMounted) {
                setCurrentPhase(null);
                setTasks([]);
                if (isLoading) setIsLoading(false);
                toast({ title: "Phase Not Found", description: "The requested phase does not exist in this project.", variant: "destructive"});
              }
            }
          } else {
            if (isMounted) {
              setProject(null);
              setCurrentPhase(null);
              setTasks([]);
              if (isLoading) setIsLoading(false);
              toast({ title: "Project Not Found", description: "The parent project for this phase does not exist or you may not have access.", variant: "destructive"});
            }
          }
        }, (error: any) => {
          if (!isMounted) return;
          if (!currentUser && !authLoading) return;
          console.error("Firebase project listener error on Phase Page:", error);
          toast({ title: "Error Loading Project Data", description: error.message || "Could not sync project details.", variant: "destructive" });
          if (isMounted && isLoading) setIsLoading(false);
        });
      } catch (error: any) {
        if (!isMounted) return;
        console.error("Failed to initialize phase page:", error);
        toast({ title: "Error Loading Phase Page", description: error.message || "Failed to load phase details.", variant: "destructive" });
        if (isMounted && isLoading) setIsLoading(false);
      }
    };

    if (allSystemUsers.length > 0 || !authLoading) {
        initializePhaseData();
    } else if (currentUser && !authLoading && allSystemUsers.length === 0) {
        setIsLoading(true);
        getUsers()
            .then(usersData => {
                if (isMounted) {
                    setAllSystemUsers(usersData);
                    initializePhaseData();
                }
            })
            .catch(err => {
                if(isMounted) {
                    console.error("Failed to fetch all system users in main effect (PhasePage):", err);
                    toast({ title: "Error", description: "Could not load system users for data enrichment.", variant: "destructive" });
                    setIsLoading(false);
                }
            });
    }


    return () => {
      isMounted = false;
      if (tasksListenerUnsubscribe) tasksListenerUnsubscribe();
      if (projectListenerUnsubscribe) projectListenerUnsubscribe();
    };
  }, [params.projectId, params.phaseId, currentUser, authLoading, toast]);


  useEffect(() => {
    const taskIdToOpenComments = searchParams.get('openCommentsForTask');
    if (taskIdToOpenComments && tasks.length > 0) {
      const taskToView = tasks.find(t => t.id === taskIdToOpenComments);
      if (taskToView) {
        setTaskForComments(taskToView);
        setIsCommentsDialogOpen(true);
        const currentPath = `/projects/${params.projectId}/phases/${params.phaseId}`;
        router.replace(currentPath, { scroll: false });
      }
    }
  }, [searchParams, tasks, params.projectId, params.phaseId, router]);


  const handleTaskColumnChange = async (taskId: string, newColumnId: string) => {
    const originalTasks = [...tasks];
    const taskIndex = originalTasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return;

    const optimisticallyUpdatedTask = { ...originalTasks[taskIndex], columnId: newColumnId };
    const newOptimisticTasks = [...originalTasks];
    newOptimisticTasks[taskIndex] = optimisticallyUpdatedTask;
    setTasks(newOptimisticTasks.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)));

    try {
      await updateTaskColumnId(taskId, newColumnId);
    } catch (error: any) {
      setTasks(originalTasks.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)));
      toast({
        title: "Update Failed",
        description: `Could not update column for "${optimisticallyUpdatedTask.title}". ${error.message || ""}`,
        variant: "destructive",
      });
    }
  };

  const handleSaveColumnName = async (columnId: string, newName: string) => {
    if (!project || !currentUser || !canManageCurrentPhase) return;
    if (!newName.trim()) {
      toast({ title: "Invalid Name", description: "Column name cannot be empty.", variant: "destructive" });
      return;
    }
    const updatedColumns = project.columns?.map(col =>
      col.id === columnId ? { ...col, name: newName.trim() } : col
    ) || [];
    try {
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns, project.docCategoryAccess, project.dueDate, project.phases);
      toast({ title: "Column Renamed", description: `Column name updated to "${newName.trim()}".` });
    } catch (error: any) {
      toast({ title: "Rename Failed", description: error.message || "Could not rename column.", variant: "destructive" });
    }
  };

  const handleAddNewColumn = async () => {
    if (!project || !currentUser || !canManageCurrentPhase || !newColumnName.trim()) {
      toast({ title: "Invalid Input", description: "New column name cannot be empty or action unauthorized.", variant: "destructive" });
      if (!newColumnName.trim()) setNewColumnName("");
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
    } catch (error: any) {
      toast({ title: "Add Column Failed", description: error.message || "Could not add new column.", variant: "destructive" });
    } finally {
      setIsSavingColumn(false);
    }
  };

  const handleOpenEditTaskDialog = (task: EnrichedTask) => {
    if (!canManageCurrentPhase && task.assignedTo !== currentUser?.id) {
        toast({title: "Access Denied", description: "You cannot edit tasks not assigned to you unless you manage the project.", variant: "destructive"});
        return;
    }
    setTaskToEdit(task);
    setIsEditTaskDialogOpen(true);
  };

  const handleTaskUpdated = (updatedTaskData: Task) => {
    toast({ title: "Task Updated", description: `Task "${updatedTaskData.title}" has been updated.`});
  };

  const handleOpenDeleteColumnDialog = (columnId: string) => {
    if (!canManageCurrentPhase) {
      toast({title: "Access Denied", description: "You cannot delete columns.", variant: "destructive"});
      return;
    }
    if (tasks.some(task => task.columnId === columnId)) {
      toast({
        title: "Cannot Delete Column",
        description: "This column contains tasks for the current phase. Please move or delete them before deleting the column.",
        variant: "destructive",
        duration: 7000,
      });
      return;
    }
    setColumnToDeleteId(columnId);
    setIsDeleteColumnConfirmOpen(true);
  };

  const handleConfirmDeleteColumn = async () => {
    if (!project || !currentUser || !canManageCurrentPhase || !columnToDeleteId) return;
    setIsDeletingColumn(true);
    const updatedColumns = project.columns?.filter(col => col.id !== columnToDeleteId) || [];
    try {
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns, project.docCategoryAccess, project.dueDate, project.phases);
      toast({ title: "Column Deleted", description: "The column has been deleted." });
      setColumnToDeleteId(null);
      setIsDeleteColumnConfirmOpen(false);
    } catch (error: any) {
      toast({ title: "Delete Column Failed", description: error.message || "Could not delete column.", variant: "destructive" });
    } finally {
      setIsDeletingColumn(false);
    }
  };

  const handleOpenDeleteTaskDialog = (task: EnrichedTask) => {
     if (!canManageCurrentPhase && task.assignedTo !== currentUser?.id) {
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

  const handleOpenDocsDialog = (category: DocCategory) => {
    setSelectedDocCategory(category);
    setIsProjectDocsDialogOpen(true);
  };

  const handlePhaseStatusChange = async (newStatus: ProjectPhaseStatus) => {
    if (!project || !currentPhase || !currentUser || !canManageCurrentPhase) return;
    setIsUpdatingStatus(true);
    const updatedPhases = project.phases?.map(p =>
      p.id === currentPhase.id ? { ...p, status: newStatus } : p
    ) || [];

    try {
      await editProject(
        currentUser,
        project.id,
        project.name,
        project.description,
        project.members,
        project.columns,
        project.docCategoryAccess,
        project.dueDate,
        updatedPhases
      );
      toast({ title: "Phase Status Updated", description: `${currentPhase.name} status changed to ${newStatus}.` });
      // The onValue listener for project should update the currentPhase state automatically
    } catch (error: any) {
      toast({ title: "Update Failed", description: error.message || "Could not update phase status.", variant: "destructive" });
    } finally {
      setIsUpdatingStatus(false);
    }
  };


  if (isLoading || (authLoading && (!project || !currentPhase))) {
    return (
      <div className="container mx-auto py-4">
        <Skeleton className="h-8 w-32 mb-2" />
        <Skeleton className="h-10 w-48 mb-2" />
        <Skeleton className="h-8 w-3/4 mb-4" />
        <div className="flex items-center space-x-2 mb-6">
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
         <Button variant="outline" size="sm" asChild className="mb-4 mr-auto float-left">
            <Link href="/groups"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Groups</Link>
        </Button>
        <div className="clear-both pt-10">
            <h1 className="text-2xl font-bold">Project Not Found</h1>
            <p className="text-muted-foreground">The parent project for this phase seems to be missing or inaccessible.</p>
        </div>
      </div>
    );
  }

  if (!currentPhase) {
    return (
      <div className="container mx-auto py-4 text-center">
         <Button variant="outline" size="sm" asChild className="mb-4 mr-auto float-left">
            <Link href={`/projects/${params.projectId}`}><ArrowLeft className="mr-2 h-4 w-4" /> Back to Project</Link>
        </Button>
        <div className="clear-both pt-10">
            <h1 className="text-2xl font-bold">Phase Not Found</h1>
            <p className="text-muted-foreground">The requested phase does not exist in this project or could not be loaded.</p>
        </div>
      </div>
    );
  }

  const projectColumns = project.columns ? [...project.columns].sort((a, b) => a.order - b.order) : [];
  const projectMembers: User[] = project.members && allSystemUsers.length > 0
    ? allSystemUsers.filter(user => project.members.includes(user.id))
    : [];
  
  console.log("[PhasePage] Rendering CreateTaskDialog with currentPhase.id:", currentPhase?.id);

  return (
    <TooltipProvider>
    <div className="container mx-auto flex flex-col h-full py-1">
      <div className="mb-6">
        <Button variant="outline" size="sm" asChild className="mb-4">
            <Link href={`/projects/${project.id}`}><ArrowLeft className="mr-2 h-4 w-4" /> Back to Project: {project.name}</Link>
        </Button>
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="flex-grow">
                <div className="flex items-center gap-3 mb-1">
                    <Layers className="h-7 w-7 sm:h-8 sm:w-8 text-primary" />
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{currentPhase.name}</h1>
                    {canManageCurrentPhase ? (
                       <div className="w-40">
                        <Select
                            value={currentPhase.status}
                            onValueChange={(newStatus: ProjectPhaseStatus) => handlePhaseStatusChange(newStatus)}
                            disabled={isUpdatingStatus}
                        >
                            <SelectTrigger className="h-9 text-xs" aria-label="Phase status">
                                {isUpdatingStatus && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
                                <SelectValue placeholder="Set status" />
                            </SelectTrigger>
                            <SelectContent>
                            {PROJECT_PHASE_STATUSES.map(status => (
                                <SelectItem key={status} value={status} className="text-xs">
                                {status}
                                </SelectItem>
                            ))}
                            </SelectContent>
                        </Select>
                       </div>
                    ) : (
                        <Badge variant={currentPhase.status === 'Completed' ? 'default' : currentPhase.status === 'In Progress' ? 'secondary' : 'outline'}
                            className={cn(
                            currentPhase.status === 'Completed' && "bg-green-500 hover:bg-green-600 text-white",
                            currentPhase.status === 'In Progress' && "bg-blue-500 hover:bg-blue-600 text-white",
                            currentPhase.status === 'Delayed' && "bg-red-500 hover:bg-red-600 text-white",
                            currentPhase.status === 'On Hold' && "bg-yellow-500 hover:bg-yellow-600 text-black"
                            )}
                        >
                            {currentPhase.status}
                        </Badge>
                    )}
                </div>
                {currentPhase.description && <p className="text-muted-foreground mt-1 text-sm sm:text-base">{currentPhase.description}</p>}
                <div className="text-xs text-muted-foreground mt-2 space-x-4">
                    {currentPhase.startDate && <span><strong>Start:</strong> {format(parseISO(currentPhase.startDate), "PP")}</span>}
                    {currentPhase.endDate && <span><strong>End:</strong> {format(parseISO(currentPhase.endDate), "PP")}</span>}
                </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center w-full sm:w-auto">
              {canManageCurrentPhase && (
                <AlertDialog open={isAddColumnDialogOpen} onOpenChange={setIsAddColumnDialogOpen}>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="w-full sm:w-auto">
                      <PlusCircle className="mr-2 h-4 w-4" /> Add Column
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Add New Column</AlertDialogTitle>
                      <AlertDialogDescInternal>
                        Enter a name for the new Kanban column for this phase.
                      </AlertDialogDescInternal>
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
              {canManageCurrentPhase && project && currentPhase && currentPhase.id && (
                <CreateTaskDialog
                    project={project}
                    onTaskCreated={() => {}} 
                    currentPhaseId={currentPhase.id} 
                />
              )}
            </div>
        </div>
      </div>

      
      <h2 className="text-xl font-semibold mb-3 flex items-center"><FolderKanban className="mr-2 h-5 w-5 text-primary" />Tasks for {currentPhase.name}</h2>
      {isLoading && projectColumns.length === 0 ? (
         <div className="flex flex-row overflow-x-auto gap-6 pb-4 items-start">
            {[1,2,3].map(i => ( <Skeleton key={i} className="h-[400px] w-80 flex-shrink-0" /> ))}
        </div>
      ) : projectColumns.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground">
          <p>No columns defined for this project (and thus this phase). Please add columns at the project level.</p>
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
                onTaskCreated={() => {}} 
                onEditTask={handleOpenEditTaskDialog}
                onDeleteTask={handleOpenDeleteTaskDialog}
                onViewComments={handleViewComments}
                onSaveColumnName={handleSaveColumnName}
                onDeleteColumn={handleOpenDeleteColumnDialog}
                canManageColumn={canManageCurrentPhase}
                phaseContextId={currentPhase.id} 
              />
            </div>
          ))}
        </div>
      )}

      
      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-3 flex items-center"><FileText className="mr-2 h-5 w-5 text-primary" />Phase Documents</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {docCategoriesConfig.map((category) => (
                <Card key={category.id} className="hover:shadow-md transition-shadow">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center"><category.icon className="mr-2 h-5 w-5 text-muted-foreground" />{category.title}</CardTitle>
                        <CardDescription className="text-xs pt-1">{category.description}</CardDescription>
                    </CardHeader>
                    <CardFooter>
                        <Button variant="outline" size="sm" className="w-full" onClick={() => handleOpenDocsDialog(category)}>
                            Manage Documents
                        </Button>
                    </CardFooter>
                </Card>
            ))}
        </div>
      </div>

    </div>

    {isProjectDocsDialogOpen && selectedDocCategory && currentUser && currentPhase && project && (
      <ProjectDocumentsDialog
        isOpen={isProjectDocsDialogOpen}
        onClose={() => { setIsProjectDocsDialogOpen(false); setSelectedDocCategory(null); }}
        project={project}
        phaseId={currentPhase.id}
        category={selectedDocCategory}
        currentUser={currentUser}
      />
    )}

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
                    <AlertDialogDescInternal>
                        This action cannot be undone. Deleting a column is only allowed if it contains no tasks for this phase.
                    </AlertDialogDescInternal>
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
                    <AlertDialogDescInternal>
                        This action will permanently delete the task: <span className="font-semibold">{taskToDelete.title}</span>.
                    </AlertDialogDescInternal>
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

