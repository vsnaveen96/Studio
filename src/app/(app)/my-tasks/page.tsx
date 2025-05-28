
"use client";

import type { Task, User } from "@/types";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getTasksByUserId, getUserById, getProjectById } from "@/lib/mock-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ListChecks, CalendarDays, FolderKanban, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { isPast, parseISO } from 'date-fns';
import { cn } from "@/lib/utils";

interface EnrichedTask extends Task {
  projectName?: string;
  assignedUser?: User;
}

function TaskItem({ task }: { task: EnrichedTask }) {
  const getStatusColorClass = (columnId: string) => {
    if (columnId?.toLowerCase().includes('completed')) return "bg-green-500 hover:bg-green-500/80";
    if (columnId?.toLowerCase().includes('progress')) return "bg-blue-500 hover:bg-blue-500/80";
    return "bg-gray-500 hover:bg-gray-500/80";
  };

  const getStatusName = (columnId: string) => {
    if (columnId?.toLowerCase().includes('completed')) return "Completed";
    if (columnId?.toLowerCase().includes('progress')) return "In Progress";
    if (columnId?.toLowerCase().includes('todo')) return "To Do";
    return "To Do"; // Default
  }

  const isCompletedColumn = task.columnId?.toLowerCase().includes('completed');
  const isOverdue = task.dueDate && !isCompletedColumn ? isPast(parseISO(task.dueDate)) : false;
  
  return (
    <Card className={cn(
        "hover:shadow-md transition-shadow",
        isOverdue && "border-destructive border-2"
      )}>
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start">
          <CardTitle className={cn(
            "text-lg",
            isOverdue && "text-destructive"
            )}>{task.title}</CardTitle>
          <Badge className={cn(getStatusColorClass(task.columnId), "text-white")}>{getStatusName(task.columnId)}</Badge>
        </div>
        {task.description && <CardDescription className="pt-1 line-clamp-2">{task.description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <FolderKanban className="h-4 w-4" />
          Project: <Link href={`/projects/${task.projectId}`} className="text-primary hover:underline">{task.projectName || "Unknown Project"}</Link>
        </div>
        {task.dueDate && (
          <div className={cn("flex items-center gap-2", isOverdue && "text-destructive font-semibold")}>
            <CalendarDays className="h-4 w-4" />
            Due: {new Date(task.dueDate).toLocaleDateString()}
          </div>
        )}
         {task.assignedUser && (
          <div className="flex items-center gap-2">
            <Avatar className="h-6 w-6">
              <AvatarImage 
                src={task.assignedUser.avatarUrl || undefined} 
                alt={task.assignedUser.name || "User"} 
                data-ai-hint={task.assignedUser.dataAiHint || "person"}
              />
              <AvatarFallback>
                {task.assignedUser.name && task.assignedUser.name.length > 0
                  ? task.assignedUser.name.charAt(0).toUpperCase()
                  : <UserIcon className="h-3 w-3" /> }
              </AvatarFallback>
            </Avatar>
            Assigned to: {task.assignedUser.name || "N/A"}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function MyTasksPage() {
  const { currentUser } = useAuth();
  const [tasks, setTasks] = useState<EnrichedTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchTasks = useCallback(async () => {
    if (currentUser) {
      setIsLoading(true);
      try {
        const userTasks = await getTasksByUserId(currentUser.id); 
        const enrichedTasksPromises = userTasks.map(async (task) => {
            let project;
            try {
                project = await getProjectById(task.projectId); 
            } catch (projectError) {
                console.warn(`Could not fetch project details for task ${task.id}:`, projectError);
                project = null; // or some default project object
            }
            
            let assignedUser;
            try {
                assignedUser = task.assignedTo ? await getUserById(task.assignedTo) : undefined;
            } catch (userError) {
                console.warn(`Could not fetch assigned user for task ${task.id}:`, userError);
                assignedUser = undefined;
            }
            return { ...task, projectName: project?.name, assignedUser };
        });
        const enrichedTasks = await Promise.all(enrichedTasksPromises);
        setTasks(enrichedTasks.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))); 
      } catch (error) {
        console.error("Failed to fetch tasks:", error);
        setTasks([]); 
      } finally {
        setIsLoading(false);
      }
    } else {
      setTasks([]); 
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center space-x-3">
          <ListChecks className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">My Tasks</h1>
        </div>
        {[1, 2, 3].map(i => (
          <Card key={i}>
            <CardHeader><Skeleton className="h-6 w-3/4" /></CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-1/2" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }
  
  return (
    <div className="container mx-auto py-4">
      <div className="flex items-center mb-6 space-x-3">
        <ListChecks className="h-8 w-8 text-primary" />
        <h1 className="text-3xl font-bold tracking-tight">My Tasks</h1>
      </div>
      {tasks.length === 0 ? (
        <Card className="text-center p-10">
          <CardTitle>No tasks assigned to you yet!</CardTitle>
          <CardDescription className="mt-2">Enjoy your free time or check back later.</CardDescription>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tasks.map((task) => (
            <TaskItem key={task.id} task={task} />
          ))}
        </div>
      )}
    </div>
  );
}
