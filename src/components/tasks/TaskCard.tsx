
"use client";

import type { User, ProjectColumn, EnrichedTask } from "@/types"; 
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
// import { Badge } from "@/components/ui/badge"; // No longer using status badge
import { CalendarDays, MoreVertical, User as UserIcon } from "lucide-react";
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

interface TaskCardProps {
  task: EnrichedTask; 
  projectColumns: ProjectColumn[];
  onColumnChange: (taskId: string, newColumnId: string) => void;
  // onAssignUser?: (taskId: string, userId?: string) => void; // Future use
  // onEdit?: (task: Task) => void; // Future use
}

export function TaskCard({ task, projectColumns, onColumnChange }: TaskCardProps) {
  const assignedUser = task.assignedUser; 

  const assignedUserName = assignedUser?.name || "N/A";
  const assignedUserAvatarUrl = assignedUser?.avatarUrl || undefined; 
  const assignedUserDataAiHint = assignedUser?.dataAiHint || "person";
  const assignedUserFallbackChar = 
    assignedUser?.name && assignedUser.name.length > 0 
      ? assignedUser.name.charAt(0).toUpperCase() 
      : <UserIcon className="h-3 w-3 text-muted-foreground" />; 

  return (
    <Card className="mb-3 hover:shadow-lg transition-shadow duration-200 bg-card">
      <CardHeader className="p-4 pb-2"> {/* Reduced bottom padding */}
        <div className="flex justify-between items-start">
          <CardTitle className="text-base font-semibold">{task.title}</CardTitle>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                <MoreVertical className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Move to Column</DropdownMenuLabel>
              <DropdownMenuRadioGroup 
                value={task.columnId} 
                onValueChange={(newColumnId) => onColumnChange(task.id, newColumnId)}
              >
                {projectColumns.sort((a,b) => a.order - b.order).map(col => (
                   <DropdownMenuRadioItem key={col.id} value={col.id}>{col.name}</DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              {/* Future: Add Edit Task / Assign User options here */}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {task.description && (
          <CardDescription className="text-xs mt-1 line-clamp-2">{task.description}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="p-4 pt-2"> {/* Reduced top padding */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          {task.dueDate && (
            <div className="flex items-center gap-1">
              <CalendarDays className="h-3 w-3" />
              <span>{new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
            </div>
          )}
          <div className="flex-grow"></div> {/* Spacer to push assignee to the right if no due date */}
          {assignedUser ? (
            <TooltipProvider delayDuration={100}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Avatar className="h-6 w-6 border-2 border-background">
                    <AvatarImage 
                      src={assignedUserAvatarUrl} 
                      alt={assignedUserName} 
                      data-ai-hint={assignedUserDataAiHint} 
                    />
                    <AvatarFallback>{assignedUserFallbackChar}</AvatarFallback>
                  </Avatar>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p>{assignedUserName}</p> 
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

    