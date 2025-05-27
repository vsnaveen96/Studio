
"use client";

import type { Project, TaskStatus, User, EnrichedTask } from "@/types"; 
import { useEffect, useState, useCallback, use } from "react"; 
import { getProjectById, getTasksByProjectId, updateTaskStatus, getUsers, getUserById } from "@/lib/mock-data"; 
import { KanbanColumn } from "@/components/tasks/KanbanColumn";
import { CreateTaskDialog } from "@/components/tasks/CreateTaskDialog";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, FolderKanban, Users as UsersIconHost, Loader2 } from "lucide-react"; // Renamed Users to UsersIconHost
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast"; // Import useToast

export default function ProjectPage({ params: paramsPromise }: { params: Promise<{ projectId: string }> }) {
  const params = use(paramsPromise); 
  const { toast } = useToast(); // Initialize toast

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<EnrichedTask[]>([]); 
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]); 
  const [isLoading, setIsLoading] = useState(true);

  const fetchProjectAndTasks = useCallback(async () => {
    setIsLoading(true);
    try {
      const fetchedProject = await getProjectById(params.projectId);
      const fetchedSystemUsers = await getUsers(); 
      setAllSystemUsers(fetchedSystemUsers);

      if (fetchedProject) {
        setProject(fetchedProject);
        const rawTasks = await getTasksByProjectId(params.projectId); 
        
        const enrichedTasksPromises = rawTasks.map(async (task) => {
          const assignedUser = task.assignedTo ? await getUserById(task.assignedTo) : undefined;
          return { ...task, assignedUser, projectName: fetchedProject.name }; // Add projectName here
        });
        const enrichedTasks = await Promise.all(enrichedTasksPromises);
        setTasks(enrichedTasks.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
      } else {
        console.error("Project not found");
        setProject(null);
        setTasks([]);
      }
    } catch (error) {
        console.error("Failed to fetch project data:", error);
        setProject(null);
        setTasks([]);
    } finally {
        setIsLoading(false);
    }
  }, [params.projectId]); 

  useEffect(() => {
    fetchProjectAndTasks();
  }, [fetchProjectAndTasks]);

  const handleTaskCreated = async (newTask: Task) => { 
    const assignedUser = newTask.assignedTo ? await getUserById(newTask.assignedTo) : undefined;
    const enrichedNewTask: EnrichedTask = { ...newTask, assignedUser, projectName: project?.name };
    setTasks((prevTasks) => [...prevTasks, enrichedNewTask].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
  };

  const handleTaskStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    const originalTasks = [...tasks]; // Keep a copy for potential revert

    // Optimistically update the UI
    setTasks(prevTasks => {
      const newTasksArray = prevTasks.map(task => {
        if (task.id === taskId) {
          return {
            ...task, // Keep all enriched properties
            status: newStatus,
          };
        }
        return task;
      });
      return newTasksArray.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    });

    // Attempt to update the database
    try {
      const updateResult = await updateTaskStatus(taskId, newStatus);

      if (!updateResult) { // Check if updateResult is undefined or indicates failure
        console.error(`Failed to update status for task ${taskId} in RTDB.`);
        setTasks(originalTasks); // Revert to the original tasks
        const failedTaskTitle = originalTasks.find(t => t.id === taskId)?.title || "this task";
        toast({
          title: "Update Failed",
          description: `Could not update status for "${failedTaskTitle}". Please try again.`,
          variant: "destructive",
        });
      }
      // If updateResult is truthy, DB update was successful, UI is already updated.
    } catch (error) {
      console.error(`Error during task status update for ${taskId}:`, error);
      setTasks(originalTasks); // Revert to the original tasks
      toast({
        title: "Update Error",
        description: "An unexpected error occurred while updating task status.",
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

  const tasksToDo = tasks.filter((task) => task.status === "To Do");
  const tasksInProgress = tasks.filter((task) => task.status === "In Progress");
  const tasksCompleted = tasks.filter((task) => task.status === "Completed");

  const projectMembers: User[] = project.members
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
        <KanbanColumn title="To Do" tasks={tasksToDo} project={project} onTaskStatusChange={handleTaskStatusChange} onTaskCreated={handleTaskCreated} />
        <KanbanColumn title="In Progress" tasks={tasksInProgress} project={project} onTaskStatusChange={handleTaskStatusChange} onTaskCreated={handleTaskCreated} />
        <KanbanColumn title="Completed" tasks={tasksCompleted} project={project} onTaskStatusChange={handleTaskStatusChange} onTaskCreated={handleTaskCreated} />
      </div>
    </div>
    </TooltipProvider>
  );
}
