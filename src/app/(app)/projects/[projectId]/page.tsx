
"use client";

import type { Project, User, EnrichedTask, Task, ProjectColumn } from "@/types"; 
import { useEffect, useState, use } from "react"; 
import { getProjectById, updateTaskColumnId, getUsers, editProject, ensureProjectHasColumns, updateTask, deleteTask as deleteTaskData } from "@/lib/mock-data"; 
import { KanbanColumn } from "@/components/tasks/KanbanColumn";
import { CreateTaskDialog } from "@/components/tasks/CreateTaskDialog";
import { EditTaskDialog } from "@/components/tasks/EditTaskDialog"; 
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, FolderKanban, Users as UsersIconHost, Loader2, PlusCircle, AlertTriangle, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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

const CEO_EMAIL = "ceo@saraswate.com";

export default function ProjectPage({ params: paramsPromise }: { params: Promise<{ projectId: string }> }) {
  const params = use(paramsPromise); 
  const { toast } = useToast(); 
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<EnrichedTask[]>([]); 
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]); 
  const [isLoading, setIsLoading] = useState(true);
  const [isCEO, setIsCEO] = useState(false);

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


  useEffect(() => {
    setIsCEO(currentUser?.email === CEO_EMAIL);
  }, [currentUser]);

  useEffect(() => {
    let isMounted = true;
    let tasksListenerUnsubscribe: Unsubscribe | undefined;
    let projectListenerUnsubscribe: Unsubscribe | undefined;
    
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
        if(isMounted) setIsLoading(false);
        console.log("ProjectPage: currentUser is null. Listeners should be cleaned up or not initiated.");
        return;
      }
      
      if(isMounted) setIsLoading(true);

      try {
        // Fetch users if not already fetched or if allSystemUsers is empty
        // This check might be redundant if allSystemUsers in dependency array handles it,
        // but it's safer for the initial load.
        if (allSystemUsers.length === 0) {
            const usersData = await getUsers();
            if (!isMounted) return;
            console.log("[ProjectPage] Fetched allSystemUsers in initializeProjectData:", JSON.parse(JSON.stringify(usersData)));
            setAllSystemUsers(usersData);
            // If usersData is empty, enrichment will fail, but we proceed.
        }
        
        const projectRef = dbRef(db, `projects/${params.projectId}`);
        projectListenerUnsubscribe = onValue(projectRef, async (snapshot) => {
          if (!isMounted || !currentUser) { 
            if (isMounted) setIsLoading(false);
            return;
          }
          if (snapshot.exists()) {
            let projectData = { id: snapshot.key!, ...snapshot.val() } as Project;
            try {
              // Ensure project has columns, this might update RTDB and trigger this listener again if columns were added
              // So, it's important that ensureProjectHasColumns is idempotent or the logic handles re-entry.
              const ensuredProjectData = await ensureProjectHasColumns(projectData); 
              // Use the data returned by ensureProjectHasColumns as it might have been updated
              setProject(ensuredProjectData); 
              projectData = ensuredProjectData; // Use this for task enrichment

            } catch (ensureError: any) {
                console.error("Error ensuring project columns:", ensureError);
                toast({ title: "Column Setup Error", description: ensureError.message || "Could not ensure project columns.", variant: "destructive"});
                setProject(projectData); // Set with potentially missing columns if ensure failed
            }
            

            if (!tasksListenerUnsubscribe) {
              const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(params.projectId));
              tasksListenerUnsubscribe = onValue(tasksQuery, (tasksSnapshot) => {
                if (!isMounted || !currentUser) { 
                    if(isMounted) setIsLoading(false);
                    return;
                }
                const tasksFromDb: Task[] = [];
                tasksSnapshot.forEach(childSnapshot => {
                  tasksFromDb.push({ id: childSnapshot.key!, ...childSnapshot.val() });
                });

                console.log("[ProjectPage] Task listener: allSystemUsers for enrichment:", JSON.parse(JSON.stringify(allSystemUsers)));
                const currentProjectName = projectData.name; // Use name from current projectData scope

                const enriched = tasksFromDb.map(task => {
                  const assignedUser = task.assignedTo ? allSystemUsers.find(u => u.id === task.assignedTo) : undefined;
                  // console.log(`[ProjectPage] Enriching task "${task.title}", assignedTo: ${task.assignedTo}, found user:`, JSON.parse(JSON.stringify(assignedUser || {})));
                  return {
                    ...task,
                    assignedUser: assignedUser,
                    projectName: currentProjectName, 
                  };
                }).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); 
                
                setTasks(enriched);
                if (isLoading && isMounted) setIsLoading(false); 
              }, (error) => {
                if (!isMounted) return; 
                if (!currentUser) { 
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
               // If project data changes (e.g., name), update projectName for existing tasks
               // This part might be tricky if allSystemUsers also changes. The listener re-attachment due to allSystemUsers in deps should handle it.
               setTasks(prevTasks => prevTasks.map(task => {
                    const assignedUser = task.assignedTo ? allSystemUsers.find(u => u.id === task.assignedTo) : undefined;
                    return {
                        ...task,
                        projectName: projectData.name, 
                        assignedUser: assignedUser, 
                    };
                }).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)));
               if (isLoading && isMounted) setIsLoading(false);
            }

          } else {
            setProject(null);
            setTasks([]);
            if (isMounted && isLoading) setIsLoading(false);
            toast({ title: "Project Not Found", description: "The requested project does not exist.", variant: "destructive"});
          }
        }, (error: any) => {
          if (!isMounted) return;
          if (!currentUser) { 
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

      } catch (error: any) {
        if (!isMounted) return;
        console.error("Failed to initialize project page (initial data fetch):", error);
        toast({ title: "Error Loading Project Page", description: error.message || "Failed to load project details.", variant: "destructive" });
        if (isLoading && isMounted) setIsLoading(false);
      }
    };
    
    // Initial fetch of all users if not already populated
    if (currentUser && allSystemUsers.length === 0 && !authLoading) {
        setIsLoading(true); // Show loading while users are fetched initially
        getUsers()
            .then(usersData => {
                if (isMounted) {
                    console.log("[ProjectPage] Fetched allSystemUsers in main useEffect:", JSON.parse(JSON.stringify(usersData)));
                    setAllSystemUsers(usersData);
                    // Now that users are fetched, proceed to initialize project and tasks
                    // but initializeProjectData will run due to allSystemUsers changing state and being a dependency
                }
            })
            .catch(err => {
                if(isMounted) {
                    console.error("Failed to fetch all system users in main effect:", err);
                    toast({ title: "Error", description: "Could not load system users for enrichment.", variant: "destructive" });
                    setIsLoading(false); // Stop loading if user fetch fails
                }
            });
    } else if (currentUser && !authLoading) {
      // If users are already available (or attempt was made), proceed
      initializeProjectData();
    }


    return () => {
      isMounted = false;
      if (tasksListenerUnsubscribe) {
        const tasksQueryPath = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(params.projectId));
        off(tasksQueryPath, 'value', tasksListenerUnsubscribe);
        tasksListenerUnsubscribe = undefined;
      }
      if (projectListenerUnsubscribe) {
        const projectPath = dbRef(db, `projects/${params.projectId}`);
        off(projectPath, 'value', projectListenerUnsubscribe);
        projectListenerUnsubscribe = undefined;
      }
    };
  // CRITICAL: Added allSystemUsers to the dependency array.
  }, [params.projectId, currentUser, authLoading, toast, router, allSystemUsers]); 


  const handleTaskCreated = (newTask: Task) => {
    // RTDB listener handles updates, no manual state update needed here for creation
  };

  const handleTaskColumnChange = async (taskId: string, newColumnId: string) => {
    const originalTasks = [...tasks];
    const taskIndex = originalTasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return;

    const updatedTaskLocal = { ...originalTasks[taskIndex], columnId: newColumnId };
    const newTasksLocal = [...originalTasks];
    newTasksLocal[taskIndex] = updatedTaskLocal;
    setTasks(newTasksLocal.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)));


    try {
      await updateTaskColumnId(taskId, newColumnId);
      // RTDB listener will eventually confirm this.
    } catch (error: any) {
      setTasks(originalTasks); 
      toast({
        title: "Update Failed",
        description: `Could not update column for "${updatedTaskLocal.title}". ${error.message || ""}`,
        variant: "destructive",
      });
    }
  };

  const handleSaveColumnName = async (columnId: string, newName: string) => {
    if (!project || !currentUser || !isCEO) return;
    if (!newName.trim()) {
      toast({ title: "Invalid Name", description: "Column name cannot be empty.", variant: "destructive" });
      return;
    }

    const updatedColumns = project.columns?.map(col => 
      col.id === columnId ? { ...col, name: newName.trim() } : col
    ) || [];

    try {
      // The project listener will pick up this change from RTDB
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns);
      toast({ title: "Column Renamed", description: `Column name updated to "${newName.trim()}".` });
    } catch (error: any) {
      toast({ title: "Rename Failed", description: error.message || "Could not rename column.", variant: "destructive" });
      // If editProject fails, RTDB listener won't update, UI will still show old name from RTDB eventually or state might be inconsistent
    }
  };

  const handleAddNewColumn = async () => {
    if (!project || !currentUser || !isCEO || !newColumnName.trim()) {
      toast({ title: "Invalid Input", description: "New column name cannot be empty.", variant: "destructive" });
      if (!newColumnName.trim()) setNewColumnName(""); 
      return;
    }
    setIsSavingColumn(true);
    const currentColumns = project.columns || [];
    const newOrder = currentColumns.length > 0 ? Math.max(...currentColumns.map(c => c.order)) + 1 : 0;
    const newColumn: ProjectColumn = {
      id: `col_${Date.now()}`, 
      name: newColumnName.trim(),
      order: newOrder,
    };

    const updatedColumns = [...currentColumns, newColumn];

    try {
      // The project listener will pick up this change from RTDB
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns);
      toast({ title: "Column Added", description: `Column "${newColumn.name}" has been added.` });
      setIsAddColumnDialogOpen(false);
      setNewColumnName("");
    } catch (error: any) {
      toast({ title: "Add Column Failed", description: error.message || "Could not add new column.", variant: "destructive" });
    } finally {
      setIsSavingColumn(false);
    }
  };

  const handleOpenEditTaskDialog = (task: EnrichedTask) => {
    setTaskToEdit(task);
    setIsEditTaskDialogOpen(true);
  };

  const handleTaskUpdated = (updatedTaskData: Task) => {
    // RTDB listener will handle updating the main tasks list.
    toast({ title: "Task Updated", description: `Task "${updatedTaskData.title}" has been updated.`});
  };
  
  const handleOpenDeleteColumnDialog = (columnId: string) => {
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
    if (!project || !currentUser || !isCEO || !columnToDeleteId) return;
    
    setIsDeletingColumn(true);
    const updatedColumns = project.columns?.filter(col => col.id !== columnToDeleteId) || [];

    try {
      // The project listener will pick up this change from RTDB
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns);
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
    setTaskToDelete(task);
    setIsDeleteTaskConfirmOpen(true);
  };

  const handleConfirmDeleteTask = async () => {
    if (!taskToDelete) return;
    setIsDeletingTask(true);
    try {
      await deleteTaskData(taskToDelete.id);
      toast({ title: "Task Deleted", description: `Task "${taskToDelete.title}" has been deleted.` });
      // RTDB listener should handle the UI update
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete task.", variant: "destructive" });
    } finally {
      setIsDeletingTask(false);
      setIsDeleteTaskConfirmOpen(false);
      setTaskToDelete(null);
    }
  };


  if (isLoading || authLoading && !project) { 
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
                                    <AvatarFallback>{member.name ? member.name.charAt(0).toUpperCase() : 'U'}</AvatarFallback>
                                </Avatar>
                            </TooltipTrigger>
                            <TooltipContent><p>{member.name || "Unknown User"}</p></TooltipContent>
                        </Tooltip>
                    ))}
                    {projectMembers.length === 0 && <span className="text-sm text-muted-foreground">No members assigned</span>}
                </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 items-start md:items-center">
              {isCEO && (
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
                      <AlertDialogAction onClick={handleAddNewColumn} disabled={isSavingColumn}>
                        {isSavingColumn && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Add Column
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
              <CreateTaskDialog project={project} onTaskCreated={handleTaskCreated} />
            </div>
        </div>
      </div>

      {isLoading && projectColumns.length === 0 ? ( 
         <div className="flex flex-row overflow-x-auto gap-6 pb-4">
            {[1,2,3].map(i => ( <Skeleton key={i} className="h-[400px] w-80 flex-shrink-0" /> ))}
        </div>
      ) : projectColumns.length === 0 ? ( 
        <div className="text-center py-10 text-muted-foreground">
          <p>No columns defined for this project yet.</p>
          {isCEO && <p>Click "Add Column" to get started.</p>}
        </div>
      ) : (
        <div className="flex flex-row overflow-x-auto gap-6 pb-4 items-start">
          {projectColumns.map(column => (
            <div key={column.id} className="w-80 flex-shrink-0">
              <KanbanColumn 
                column={column} 
                tasks={tasks.filter(task => task.columnId === column.id)} 
                project={project} 
                onTaskColumnChange={handleTaskColumnChange} 
                onTaskCreated={handleTaskCreated}
                onEditTask={handleOpenEditTaskDialog}
                onDeleteTask={handleOpenDeleteTaskDialog}
                onSaveColumnName={handleSaveColumnName}
                onDeleteColumn={handleOpenDeleteColumnDialog}
                isCEO={isCEO}
              />
            </div>
          ))}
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


    