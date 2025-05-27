
"use client";

import type { Project, User, EnrichedTask, Task } from "@/types"; 
import { useEffect, useState, useCallback, use } from "react"; 
import { getProjectById, updateTaskColumnId, getUsers, getUserById } from "@/lib/mock-data"; 
import { KanbanColumn } from "@/components/tasks/KanbanColumn";
import { CreateTaskDialog } from "@/components/tasks/CreateTaskDialog";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, FolderKanban, Users as UsersIconHost, Loader2 } from "lucide-react";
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
import { ref as dbRef, onValue, query, orderByChild, equalTo, type Unsubscribe } from "firebase/database";

export default function ProjectPage({ params: paramsPromise }: { params: Promise<{ projectId: string }> }) {
  const params = use(paramsPromise); 
  const { toast } = useToast(); 

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<EnrichedTask[]>([]); 
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]); 
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let tasksListenerUnsubscribe: Unsubscribe | undefined;

    const initializePage = async () => {
      if (!isMounted || !params.projectId) return;
      setIsLoading(true);

      try {
        // Fetch project details and all users once
        const projectData = await getProjectById(params.projectId);
        if (!isMounted) return; 
        setProject(projectData);

        const usersData = await getUsers();
        if (!isMounted) return;
        setAllSystemUsers(usersData);
        
        if (projectData) {
          // Set up real-time listener for tasks
          const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('projectId'), equalTo(params.projectId));
          
          tasksListenerUnsubscribe = onValue(tasksQuery, (snapshot) => {
            if (!isMounted) return;
            const tasksFromDb: Task[] = [];
            snapshot.forEach(childSnapshot => {
              tasksFromDb.push({ id: childSnapshot.key!, ...childSnapshot.val() });
            });

            const enriched = tasksFromDb.map(task => ({
              ...task,
              assignedUser: task.assignedTo ? usersData.find(u => u.id === task.assignedTo) : undefined,
              projectName: projectData.name, // Use projectData from the outer scope
            })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            
            setTasks(enriched);
            if (isLoading) setIsLoading(false); 
          }, (error) => {
            console.error("Firebase tasks listener error:", error);
            toast({ title: "Error Listening to Tasks", description: error.message || "Could not sync tasks in real-time.", variant: "destructive" });
            if (isMounted && isLoading) setIsLoading(false);
          });
        } else {
          // Project not found
          setTasks([]);
          if (isMounted && isLoading) setIsLoading(false);
        }
      } catch (error: any) {
        console.error("Failed to initialize project page:", error);
        toast({ title: "Error Loading Project", description: error.message || "Failed to load project details.", variant: "destructive" });
        if (isMounted && isLoading) setIsLoading(false);
      }
    };

    initializePage();

    return () => {
      isMounted = false;
      if (tasksListenerUnsubscribe) {
        tasksListenerUnsubscribe();
      }
    };
  }, [params.projectId, toast]); 

  const handleTaskCreated = (newTask: Task) => {
    // The onValue listener will pick up new tasks from DB.
    // Toast is shown in CreateTaskDialog.
  };

  const handleTaskColumnChange = async (taskId: string, newColumnId: string) => {
    const originalTasks = [...tasks];
    const taskToUpdate = originalTasks.find(t => t.id === taskId);

    if (!taskToUpdate) return;

    // Optimistic UI update
    setTasks(prevTasks => 
      prevTasks.map(task => 
        task.id === taskId ? { ...task, columnId: newColumnId } : task
      ).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    );

    try {
      const updateResult = await updateTaskColumnId(taskId, newColumnId);
      if (!updateResult) { 
        throw new Error("Failed to update columnId in database.");
      }
      // If successful, the onValue listener will eventually update the state
      // from the database, confirming the change.
    } catch (error: any) {
      // Revert optimistic update on failure
      setTasks(originalTasks);
      toast({
        title: "Update Failed",
        description: `Could not update column for "${taskToUpdate.title}". ${error.message || ""}`,
        variant: "destructive",
      });
    }
  };


  if (isLoading && !project) { 
    return (
      <div className="container mx-auto py-4">
        <Skeleton className="h-10 w-48 mb-2" />
        <Skeleton className="h-8 w-3/4 mb-4" />
        <div className="flex items-center space-x-2 mb-6">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-8 rounded-full" />
        </div>
        <div className="grid md:grid-cols-3 gap-6">
            {[1,2,3].map(i => (
                 <Skeleton key={i} className="h-[400px] w-full" />
            ))}
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="container mx-auto py-4 text-center">
        <h1 className="text-2xl font-bold">Project Not Found</h1>
        <Button asChild variant="link" className="mt-4">
          <Link href="/groups">Go back to Groups & Projects</Link>
        </Button>
      </div>
    );
  }
  
  // Ensure project.columns exists and has default values if not present
  const projectColumns = project.columns && project.columns.length > 0 
    ? project.columns.sort((a, b) => a.order - b.order) 
    : [
        { id: 'col_todo', name: 'To Do', order: 0 },
        { id: 'col_inprogress', name: 'In Progress', order: 1 },
        { id: 'col_completed', name: 'Completed', order: 2 }
      ];


  // Derive projectMembers from allSystemUsers and project.members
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
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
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
            <CreateTaskDialog project={project} onTaskCreated={handleTaskCreated} />
        </div>
      </div>

      <div className="grid flex-grow grid-cols-1 md:grid-cols-3 gap-6 items-start">
        {projectColumns.map(column => (
          <KanbanColumn 
            key={column.id}
            column={column} 
            tasks={tasks.filter(task => task.columnId === column.id)} 
            project={project} 
            onTaskColumnChange={handleTaskColumnChange} 
            onTaskCreated={handleTaskCreated} />
        ))}
      </div>
    </div>
    </TooltipProvider>
  );
}
