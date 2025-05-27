
"use client";

import type { Task, User, TaskStatus } from "@/types"; // User is implicitly used via EnrichedTask
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, Edit2, User as UserIcon } from "lucide-react"; // Added UserIcon for fallback
// getUserById is no longer needed here as enriched task will be passed
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "../ui/button";

// Define EnrichedTask or import if globally defined
interface EnrichedTask extends Task {
  assignedUser?: User;
}

interface TaskCardProps {
  task: EnrichedTask; // Changed to EnrichedTask
  onStatusChange: (taskId: string, newStatus: TaskStatus) => void;
  onAssignUser?: (taskId: string, userId?: string) => void; 
  // onEdit?: (task: Task) => void; 
}

export function TaskCard({ task, onStatusChange, onAssignUser }: TaskCardProps) {
  const assignedUser = task.assignedUser; // Directly use from enriched task

  // Safe access to assignedUser properties
  const assignedUserName = assignedUser?.name || "N/A";
  const assignedUserAvatarUrl = assignedUser?.avatarUrl || undefined; // Keep undefined if null for AvatarImage
  const assignedUserDataAiHint = assignedUser?.dataAiHint || "person";
  const assignedUserFallbackChar = 
    assignedUser?.name && assignedUser.name.length > 0 
      ? assignedUser.name.charAt(0).toUpperCase() 
      : <UserIcon className="h-3 w-3 text-muted-foreground" />; // Use UserIcon if no name

  return (
    <Card className="mb-3 hover:shadow-lg transition-shadow duration-200 bg-card">
      <CardHeader className="p-4">
        <div className="flex justify-between items-start">
          <CardTitle className="text-base font-semibold">{task.title}</CardTitle>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                <Edit2 className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Change Status</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={task.status} onValueChange={(newStatus) => onStatusChange(task.id, newStatus as TaskStatus)}>
                <DropdownMenuRadioItem value="To Do">To Do</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="In Progress">In Progress</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="Completed">Completed</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
              {/* Future: Add Edit Task / Assign User options here */}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {task.description && (
          <CardDescription className="text-xs mt-1 line-clamp-2">{task.description}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          {task.dueDate && (
            <div className="flex items-center gap-1">
              <CalendarDays className="h-3 w-3" />
              <span>{new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
            </div>
          )}
          {assignedUser ? (
            <TooltipProvider delayDuration={100}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Avatar className="h-6 w-6 border-2 border-background">
                    <AvatarImage 
                      src={assignedUserAvatarUrl} 
                      alt={assignedUserName} // Use safe name
                      data-ai-hint={assignedUserDataAiHint} // Use safe hint
                    />
                    <AvatarFallback>{assignedUserFallbackChar}</AvatarFallback>
                  </Avatar>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p>{assignedUserName}</p> {/* Use safe name */}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ) : (
             <div className="w-6 h-6 rounded-full bg-muted border-2 border-background flex items-center justify-center text-muted-foreground text-xs" title="Unassigned">
               <UserIcon className="h-3 w-3" />
             </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Minimal TooltipProvider and Tooltip for TaskCard internal use
import * as React from "react"
import * as TooltipPrimitive from "@radix-ui/react-tooltip"
import { cn } from "@/lib/utils"

const TooltipProvider = TooltipPrimitive.Provider
const Tooltip = TooltipPrimitive.Root
const TooltipTrigger = TooltipPrimitive.Trigger
const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 4, ...props }, ref) => (
  <TooltipPrimitive.Content
    ref={ref}
    sideOffset={sideOffset}
    className={cn(
      "z-50 overflow-hidden rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95",
      className
    )}
    {...props}
  />
))
TooltipContent.displayName = TooltipPrimitive.Content.displayName

    