
"use client";

import type { Task, User, Project, EnrichedTask } from "@/types";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getAllProjects } from "@/lib/mock-data"; 
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ListChecks, CalendarDays, FolderKanban, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { isPast, parseISO } from 'date-fns';
import { cn } from "@/lib/utils";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, off, query, orderByChild, equalTo, type Unsubscribe } from "firebase/database";
import { useToast } from "@/hooks/use-toast"; // Added toast import

interface TaskItemProps {
  task: EnrichedTask;
}

function TaskItem({ task }: TaskItemProps) {
  const getStatusName = (columnId: string, projectColumns?: Project['columns']) => {
    const column = projectColumns?.find(col => col.id === columnId);
    if (column) return column.name;
    if (columnId?.toLowerCase().includes('completed')) return "Completed";
    if (columnId?.toLowerCase().includes('progress')) return "In Progress";
    if (columnId?.toLowerCase().includes('todo')) return "To Do";
    return "To Do";
  };

  const getStatusColorClass = (columnId: string, projectColumns?: Project['columns']) => {
    const columnName = getStatusName(columnId, projectColumns)?.toLowerCase();
    if (columnName?.includes('completed')) return "bg-green-500 hover:bg-green-500/80";
    if (columnName?.includes('progress')) return "bg-blue-500 hover:bg-blue-500/80";
    return "bg-gray-500 hover:bg-gray-500/80";
  };

  const isTaskActuallyCompleted = () => {
    if (!task.columnId || !task.projectColumns) return false;
    const currentColumn = task.projectColumns.find(col => col.id === task.columnId);
    return currentColumn?.name.toLowerCase() === 'completed';
  };

  const isCompleted = isTaskActuallyCompleted();
  const isOverdue = task.dueDate && !isCompleted ? isPast(parseISO(task.dueDate)) : false;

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
          <Badge className={cn(getStatusColorClass(task.columnId, task.projectColumns), "text-white")}>
            {getStatusName(task.columnId, task.projectColumns)}
          </Badge>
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
        {task.assignedUser ? (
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
                  : <UserIcon className="h-3 w-3" />}
              </AvatarFallback>
            </Avatar>
            Assigned to: {task.assignedUser.name || "N/A"}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Avatar className="h-6 w-6 bg-muted border">
              <AvatarFallback>
                <UserIcon className="h-3 w-3 text-muted-foreground" />
              </AvatarFallback>
            </Avatar>
            Unassigned
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function MyTasksPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const [tasks, setTasks] = useState<EnrichedTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [allProjectsData, setAllProjectsData] = useState<Project[]>([]);
  const { toast } = useToast(); // Added toast hook

  useEffect(() => {
    if (currentUser && !authLoading) {
      setIsLoading(true); 
      getAllProjects()
        .then(projects => {
          setAllProjectsData(projects);
        })
        .catch(error => {
          console.error("Failed to fetch all projects for My Tasks page:", error);
          setAllProjectsData([]); 
          toast({ title: "Error", description: "Could not load project data for task enrichment.", variant: "destructive" });
        })
        .finally(() => {
           // Don't set isLoading to false here yet, wait for tasks listener or if no projects.
           // If allProjectsData becomes empty due to an error, the task listener effect might not run optimally.
           // If allProjectsData is empty, and user is loaded, task listener below will set loading.
        });
    } else if (!currentUser && !authLoading) {
        setTasks([]);
        setAllProjectsData([]);
        setIsLoading(false);
    }
  }, [currentUser, authLoading, toast]);


  useEffect(() => {
    let unsubscribe: Unsubscribe | undefined;

    if (!currentUser || authLoading ) {
      if (!currentUser && !authLoading) { // Explicitly handle user not logged in & auth not loading
        setTasks([]);
        setIsLoading(false);
      }
      return;
    }
    
    // Only proceed if we have project data or if it's not needed (though it is for filtering completed)
    if (allProjectsData.length === 0 && isLoading) { // Still waiting for projects from the other effect
        // Do nothing here, let the other effect finish or error out.
        // If allProjectsData is empty and not loading, it means projects failed to load or there are none.
        // The tasks listener will still try, and might show tasks without full project context (e.g. cannot filter 'Completed')
    }


    setIsLoading(true); 
    const tasksQuery = query(dbRef(db, 'tasks'), orderByChild('assignedTo'), equalTo(currentUser.id));
    
    unsubscribe = onValue(tasksQuery, (snapshot) => {
      const fetchedTasks: Task[] = [];
      if (snapshot.exists()) {
        snapshot.forEach(childSnapshot => {
          fetchedTasks.push({ id: childSnapshot.key!, ...childSnapshot.val() });
        });
      }

      const enrichedTasksPromises = fetchedTasks.map(async (task) => {
        const projectDetails = allProjectsData.find(p => p.id === task.projectId);
        const assignedUser = currentUser; 
        return {
          ...task,
          projectName: projectDetails?.name,
          projectColumns: projectDetails?.columns,
          assignedUser,
        };
      });

      Promise.all(enrichedTasksPromises)
        .then(enriched => {
          const activeTasks = enriched.filter(task => {
            if (!task.columnId || !task.projectColumns) return true; 
            const currentColumn = task.projectColumns.find(col => col.id === task.columnId);
            return currentColumn?.name.toLowerCase() !== 'completed';
          });
          setTasks(activeTasks.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
        })
        .catch(error => {
          console.error("Error enriching tasks on My Tasks page:", error);
          toast({ title: "Error", description: "Could not fully process task details.", variant: "destructive" });
          setTasks([]);
        })
        .finally(() => {
          setIsLoading(false);
        });

    }, (error: any) => { // Error callback for the tasks listener
      console.error("Firebase tasks listener error on My Tasks page:", error);
      if (error.code === 'PERMISSION_DENIED') {
        toast({
          title: "Access Denied",
          description: "You do not have permission to view your assigned tasks.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error Fetching Tasks",
          description: "Could not load your tasks. Please try again later.",
          variant: "destructive",
        });
      }
      setTasks([]);
      setIsLoading(false);
    });

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [currentUser, authLoading, allProjectsData, toast]); // Ensure toast is a dependency

  if (isLoading || authLoading) {
    return (
      <div className="container mx-auto py-4">
        <div className="flex items-center space-x-3 mb-6">
          <ListChecks className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">My Tasks</h1>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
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
          <CardTitle>No active tasks assigned to you!</CardTitle>
          <CardDescription className="mt-2">Enjoy your free time or check back later. Completed tasks are hidden.</CardDescription>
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

