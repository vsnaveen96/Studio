
"use client";

import type { Task, User } from "@/types";
import { useEffect, useState, useCallback } from "react"; // Added useCallback
import { useAuth } from "@/hooks/useAuth";
import { getTasksByUserId, getUserById, getProjectById } from "@/lib/mock-data"; // These are now RTDB backed
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ListChecks, CalendarDays, FolderKanban, User as UserIcon } from "lucide-react"; // Added UserIcon
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";

interface EnrichedTask extends Task {
  projectName?: string;
  assignedUser?: User;
}

function TaskItem({ task }: { task: EnrichedTask }) {
  const getStatusColor = (status: Task["status"]) => {
    switch (status) {
      case "To Do": return "bg-gray-500";
      case "In Progress": return "bg-blue-500";
      case "Completed": return "bg-green-500";
      default: return "bg-gray-300";
    }
  };
  
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start">
          <CardTitle className="text-lg">{task.title}</CardTitle>
          <Badge variant={task.status === 'Completed' ? 'default' : 'secondary'} className={`${getStatusColor(task.status)} text-white`}>{task.status}</Badge>
        </div>
        {task.description && <CardDescription className="pt-1">{task.description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <FolderKanban className="h-4 w-4" />
          Project: <Link href={`/projects/${task.projectId}`} className="text-primary hover:underline">{task.projectName || "Unknown Project"}</Link>
        </div>
        {task.dueDate && (
          <div className="flex items-center gap-2">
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
        const userTasks = await getTasksByUserId(currentUser.id); // Fetches from RTDB
        const enrichedTasks = await Promise.all(
          userTasks.map(async (task) => {
            const project = await getProjectById(task.projectId); // Fetches from RTDB
            // assignedUser is already part of the task if fetched by getTasksByUserId correctly,
            // but we still need to enrich with details if only ID is present.
            // However, getTasksByUserId returns tasks assigned to currentUser, so task.assignedUser is currentUser.
            // We'll fetch assignee details for completeness, though it might be the current user.
            const assignedUser = await getUserById(task.assignedTo || undefined); // Fetches from RTDB
            return { ...task, projectName: project?.name, assignedUser };
          })
        );
        setTasks(enrichedTasks.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))); // Sort by creation date, newest first
      } catch (error) {
        console.error("Failed to fetch tasks:", error);
        setTasks([]); // Clear tasks on error
      } finally {
        setIsLoading(false);
      }
    } else {
      setTasks([]); // Clear tasks if no current user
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
