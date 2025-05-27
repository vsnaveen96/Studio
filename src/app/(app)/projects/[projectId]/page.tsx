
"use client";

import type { Project, Task, TaskStatus } from "@/types";
import { useEffect, useState, useCallback, use } from "react"; // Added 'use'
import { getProjectById, getTasksByProjectId, updateTaskStatus } from "@/lib/mock-data";
import { KanbanColumn } from "@/components/tasks/KanbanColumn";
import { CreateTaskDialog } from "@/components/tasks/CreateTaskDialog";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, FolderKanban, Users, Loader2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { mockUsers, getUserById } from "@/lib/mock-data"; // For member avatars
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";

// Updated params prop type to be a Promise
export default function ProjectPage({ params: paramsPromise }: { params: Promise<{ projectId: string }> }) {
  const params = use(paramsPromise); // Unwrap the params promise

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProjectData = useCallback(async () => {
    setIsLoading(true);
    // Use unwrapped params.projectId
    const fetchedProject = await getProjectById(params.projectId);
    if (fetchedProject) {
      setProject(fetchedProject);
      // Use unwrapped params.projectId
      const fetchedTasks = await getTasksByProjectId(params.projectId);
      setTasks(fetchedTasks);
    } else {
      // Handle project not found, e.g., redirect or show error
      console.error("Project not found");
    }
    setIsLoading(false);
  }, [params.projectId]); // Dependency uses unwrapped params.projectId

  useEffect(() => {
    fetchProjectData();
  }, [fetchProjectData]);

  const handleTaskCreated = (newTask: Task) => {
    setTasks((prevTasks) => [...prevTasks, newTask]);
  };

  const handleTaskStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    const updatedTask = await updateTaskStatus(taskId, newStatus);
    if (updatedTask) {
      setTasks(prevTasks => 
        prevTasks.map(task => task.id === taskId ? { ...task, status: newStatus } : task)
      );
    }
  };

  if (isLoading && !project) { // Ensure isLoading is true AND project isn't loaded yet for skeleton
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

  const projectMembers = project.members?.map(memberId => getUserById(memberId)).filter(Boolean) as Project["members"] || [];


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
                    {projectMembers.map(memberId => {
                        const member = getUserById(memberId as string);
                        return member ? (
                        <Tooltip key={member.id}>
                            <TooltipTrigger>
                                <Avatar className="h-8 w-8 border-2 border-background shadow-sm">
                                    <AvatarImage src={member.avatarUrl} alt={member.name} data-ai-hint={member.dataAiHint as string}/>
                                    <AvatarFallback>{member.name.charAt(0).toUpperCase()}</AvatarFallback>
                                </Avatar>
                            </TooltipTrigger>
                            <TooltipContent><p>{member.name}</p></TooltipContent>
                        </Tooltip>
                        ) : null;
                    })}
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
