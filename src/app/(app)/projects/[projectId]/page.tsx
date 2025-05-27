
"use client";

import type { Project, User, EnrichedTask, Task, ProjectColumn } from "@/types"; 
import { useEffect, useState, use } from "react"; 
import { getProjectById, updateTaskColumnId, getUsers, editProject, ensureProjectHasColumns } from "@/lib/mock-data"; 
import { KanbanColumn } from "@/components/tasks/KanbanColumn";
import { CreateTaskDialog } from "@/components/tasks/CreateTaskDialog";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, FolderKanban, Users as UsersIconHost, Loader2, PlusCircle } from "lucide-react";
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


  useEffect(() => {
    setIsCEO(currentUser?.email === CEO_EMAIL);
  }, [currentUser]);

  useEffect(() => {
    let isMounted = true;
    let tasksListenerUnsubscribe: Unsubscribe | undefined;
    let projectListenerUnsubscribe: Unsubscribe | undefined;
    let usersFetchedSuccessfully = false; 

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
        // If redirecting, ensure listeners are off. The cleanup function of this effect handles this.
        // router.push('/login'); // This might be too aggressive, withAuth HOC handles redirection
        return;
      }
      
      if(isMounted) setIsLoading(true);

      try {
        if (!usersFetchedSuccessfully) {
          const usersData = await getUsers(); // Fetches from RTDB
          if (!isMounted) return;
          setAllSystemUsers(usersData);
          usersFetchedSuccessfully = true;
        }
        
        const projectRef = dbRef(db, `projects/${params.projectId}`);
        projectListenerUnsubscribe = onValue(projectRef, async (snapshot) => {
          if (!isMounted || !currentUser) { // Check currentUser again in case of quick logout
            if (isMounted) setIsLoading(false);
            return;
          }
          if (snapshot.exists()) {
            let projectData = { id: snapshot.key!, ...snapshot.val() } as Project;
            try {
              projectData = await ensureProjectHasColumns(projectData); 
            } catch (ensureError: any) {
                console.error("Error ensuring project columns:", ensureError);
                toast({ title: "Column Setup Error", description: ensureError.message || "Could not ensure project columns.", variant: "destructive"});
            }
            setProject(projectData);

            // Setup tasks listener only after project data (especially columns) is confirmed
            if (!tasksListenerUnsubscribe) {
              const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(params.projectId));
              tasksListenerUnsubscribe = onValue(tasksQuery, (tasksSnapshot) => {
                if (!isMounted || !currentUser) { // Check currentUser again
                    if(isMounted) setIsLoading(false);
                    return;
                }
                const tasksFromDb: Task[] = [];
                tasksSnapshot.forEach(childSnapshot => {
                  tasksFromDb.push({ id: childSnapshot.key!, ...childSnapshot.val() });
                });

                const enriched = tasksFromDb.map(task => ({
                  ...task,
                  assignedUser: task.assignedTo ? allSystemUsers.find(u => u.id === task.assignedTo) : undefined,
                  projectName: projectData.name, 
                })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); 
                
                setTasks(enriched);
                if (isLoading && isMounted) setIsLoading(false); 
              }, (error) => {
                if (!isMounted) return; // Listener is being torn down
                if (!currentUser) { // If user logged out, this error is expected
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
                // If tasks listener already exists, re-enrich tasks if project name or users changed (unlikely here, but good for robustness)
               setTasks(prevTasks => prevTasks.map(task => ({
                  ...task,
                  projectName: projectData.name, // Project name might have changed if project listener updated it
                  assignedUser: task.assignedTo ? allSystemUsers.find(u => u.id === task.assignedTo) : undefined,
               })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)));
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
          if (!currentUser) { // If user logged out, this error is expected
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
        if (isLoading) setIsLoading(false);
      }
    };

    initializeProjectData();

    return () => {
      isMounted = false;
      if (tasksListenerUnsubscribe) {
        const tasksQueryPath = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(params.projectId));
        console.log(`[ProjectPage Cleanup] Detaching tasks listener for project ${params.projectId}`);
        off(tasksQueryPath, 'value', tasksListenerUnsubscribe);
        tasksListenerUnsubscribe = undefined;
      }
      if (projectListenerUnsubscribe) {
        const projectPath = dbRef(db, `projects/${params.projectId}`);
        console.log(`[ProjectPage Cleanup] Detaching project listener for project ${params.projectId}`);
        off(projectPath, 'value', projectListenerUnsubscribe);
        projectListenerUnsubscribe = undefined;
      }
    };
  }, [params.projectId, currentUser, authLoading, toast, router]); // allSystemUsers removed from deps, it's fetched inside


  const handleTaskCreated = (newTask: Task) => {
    // The onValue listener for tasks will automatically pick up new tasks.
    // No need to manually add to local state if listeners are robust.
  };

  const handleTaskColumnChange = async (taskId: string, newColumnId: string) => {
    const originalTasks = [...tasks];
    const taskToUpdate = originalTasks.find(t => t.id === taskId);

    if (!taskToUpdate) {
        console.error("Task not found for optimistic update:", taskId);
        return;
    }
    
    const originalColumnId = taskToUpdate.columnId;

    // Optimistic UI update
    setTasks(prevTasks =>
      prevTasks.map(task =>
        task.id === taskId ? { ...task, columnId: newColumnId } : task
      ).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)) // Keep consistent sort order
    );

    try {
      await updateTaskColumnId(taskId, newColumnId);
      // RTDB listener will eventually confirm this change.
      // For perceived speed, optimistic update is usually enough.
    } catch (error: any) {
      // Revert UI on error
      setTasks(originalTasks); // Revert to the original full list
      toast({
        title: "Update Failed",
        description: `Could not update column for "${taskToUpdate.title}". ${error.message || ""}`,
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
      // editProject updates the entire project, including its columns array
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns);
      // RTDB listener for the project will update the UI.
      toast({ title: "Column Renamed", description: `Column name updated to "${newName.trim()}".` });
    } catch (error: any) {
      toast({ title: "Rename Failed", description: error.message || "Could not rename column.", variant: "destructive" });
      // If RTDB listener doesn't revert, might need manual state revert here based on getProjectById if error is critical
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
    // Ensure new order is greater than existing max order
    const newOrder = currentColumns.length > 0 ? Math.max(...currentColumns.map(c => c.order)) + 1 : 0;
    const newColumn: ProjectColumn = {
      id: `col_${Date.now()}`, // Simple unique ID generation
      name: newColumnName.trim(),
      order: newOrder,
    };

    const updatedColumns = [...currentColumns, newColumn];

    try {
      await editProject(currentUser, project.id, project.name, project.description, project.members, updatedColumns);
      // RTDB listener for project will update UI.
      toast({ title: "Column Added", description: `Column "${newColumn.name}" has been added.` });
      setIsAddColumnDialogOpen(false);
      setNewColumnName("");
    } catch (error: any) {
      toast({ title: "Add Column Failed", description: error.message || "Could not add new column.", variant: "destructive" });
    } finally {
      setIsSavingColumn(false);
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
                                    <AvatarImage src={member.avatarUrl} alt={member.name} data-ai-hint={member.dataAiHint as string}/>
                                    <AvatarFallback>{member.name?.charAt(0).toUpperCase()}</AvatarFallback>
                                </Avatar>
                            </TooltipTrigger>
                            <TooltipContent><p>{member.name}</p></TooltipContent>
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

      {isLoading && projectColumns.length === 0 ? ( // Show skeleton if loading and no columns yet (initial load)
         <div className="flex flex-row overflow-x-auto gap-6 pb-4">
            {[1,2,3].map(i => ( <Skeleton key={i} className="h-[400px] w-80 flex-shrink-0" /> ))}
        </div>
      ) : projectColumns.length === 0 ? ( // Show message if not loading but no columns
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
                onTaskCreated={handleTaskCreated} // This can be simplified if RTDB handles all task additions
                onSaveColumnName={handleSaveColumnName}
                isCEO={isCEO}
              />
            </div>
          ))}
        </div>
      )}
    </div>
    </TooltipProvider>
  );
}


    

    