
"use client";

import type { Project, Task, TaskStatus, User } from "@/types"; 
import { useEffect, useState, useCallback, use } from "react"; 
import { getProjectById, getTasksByProjectId, updateTaskStatus, getUsers, getUserById } from "@/lib/mock-data"; 
import { KanbanColumn } from "@/components/tasks/KanbanColumn";
import { CreateTaskDialog } from "@/components/tasks/CreateTaskDialog";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, FolderKanban, Users, Loader2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";

interface EnrichedTask extends Task {
  assignedUser?: User;
}

export default function ProjectPage({ params: paramsPromise }: { params: Promise<{ projectId: string }> }) {
  const params = use(paramsPromise); 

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
        const rawTasks = await getTasksByProjectId(params.projectId); // Fetches from RTDB
        
        const enrichedTasksPromises = rawTasks.map(async (task) => {
          const assignedUser = task.assignedTo ? await getUserById(task.assignedTo) : undefined;
          return { ...task, assignedUser };
        });
        const enrichedTasks = await Promise.all(enrichedTasksPromises);
        setTasks(enrichedTasks.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))); // Sort by creation date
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
    // Enrich the newly created task before adding to local state
    const assignedUser = newTask.assignedTo ? await getUserById(newTask.assignedTo) : undefined;
    const enrichedNewTask: EnrichedTask = { ...newTask, assignedUser };
    setTasks((prevTasks) => [...prevTasks, enrichedNewTask].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
    // Optionally, could call fetchProjectAndTasks() again to ensure perfect sync,
    // but adding locally is faster for UI.
  };

  const handleTaskStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    const updatedBasicTask = await updateTaskStatus(taskId, newStatus); // Updates RTDB

    if (updatedBasicTask) {
      // Refetch all tasks for this project to ensure UI consistency
      // This is simpler than trying to manually update the enrichment of a single task.
      const rawTasks = await getTasksByProjectId(params.projectId);
      const enrichedTasksPromises = rawTasks.map(async (task) => {
        const assignedUser = task.assignedTo ? await getUserById(task.assignedTo) : undefined;
        return { ...task, assignedUser };
      });
      const enrichedTasks = await Promise.all(enrichedTasksPromises);
      setTasks(enrichedTasks.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
    } else {
      console.error(`Failed to update status for task ${taskId} in RTDB.`);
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
                    <Users className="h-5 w-5 text-muted-foreground" />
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

