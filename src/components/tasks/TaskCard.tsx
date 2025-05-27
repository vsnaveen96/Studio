
"use client";

import type { ProjectColumn, EnrichedTask } from "@/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CalendarDays, MoreVertical, User as UserIcon, Edit2, Trash2 } from "lucide-react";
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
import { Button, buttonVariants } from "../ui/button"; 
import { cn } from "@/lib/utils";
import { isPast, parseISO } from 'date-fns';
import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";

interface TaskCardProps {
  task: EnrichedTask;
  projectColumns: ProjectColumn[];
  onColumnChange: (taskId: string, newColumnId: string) => void;
  onEditTask: (task: EnrichedTask) => void;
  onDeleteTask: (task: EnrichedTask) => void; 
}

export function TaskCard({ task, projectColumns, onColumnChange, onEditTask, onDeleteTask }: TaskCardProps) {
  const assignedUser = task.assignedUser;
  const isOverdue = task.dueDate && task.columnId !== projectColumns.find(col => col.name === 'Completed')?.id ? isPast(parseISO(task.dueDate)) : false;

  const [menuOpen, setMenuOpen] = React.useState(false);
  const isDraggingRef = React.useRef(false);
  const pointerDownPosRef = React.useRef<{ x: number; y: number } | null>(null);

  const handleTriggerPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return; // Only handle primary button interactions
    
    // Prevent Radix's default open-on-pointerdown behavior
    // and also prevent any default action like text selection if dragging starts.
    event.preventDefault(); 
    
    // Capture the pointer to ensure subsequent pointermove and pointerup events
    // are dispatched to this element, even if the pointer moves outside its bounds.
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
    
    pointerDownPosRef.current = { x: event.clientX, y: event.clientY };
    isDraggingRef.current = false; // Reset drag state
  };

  const handleTriggerPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!pointerDownPosRef.current || !(event.target as HTMLElement).hasPointerCapture(event.pointerId)) {
      // Not in a pointer down state that we're tracking for this element or pointer not captured
      return;
    }

    const deltaX = Math.abs(event.clientX - pointerDownPosRef.current.x);
    const deltaY = Math.abs(event.clientY - pointerDownPosRef.current.y);

    // If moved beyond a small threshold, consider it dragging
    if (deltaX > 5 || deltaY > 5) {
      isDraggingRef.current = true;
    }
  };

  const handleTriggerPointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!(event.target as HTMLElement).hasPointerCapture(event.pointerId)) {
      return; // Event not relevant if pointer wasn't captured by this element
    }
    (event.target as HTMLElement).releasePointerCapture(event.pointerId);

    if (!isDraggingRef.current) {
      // If it wasn't a drag, toggle the menu state
      setMenuOpen((prevOpen) => !prevOpen);
    }
    
    // Reset states for the next interaction
    pointerDownPosRef.current = null;
    isDraggingRef.current = false;
  };
  
  // console.log(`[TaskCard] Task: "${task.title}", Assigned User:`, JSON.parse(JSON.stringify(assignedUser)));

  return (
    <Card className={cn(
        "mb-3 hover:shadow-lg transition-shadow duration-200 bg-card",
        isOverdue && "border-destructive border-2"
      )}>
      <CardHeader className="p-4 pb-2">
        <div className="flex justify-between items-start">
          <CardTitle className={cn(
              "text-base font-semibold",
              isOverdue && "text-destructive"
            )}>{task.title}</CardTitle>
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "h-7 w-7 p-0" // Apply base ghost button styles, then override size and padding
              )}
              onPointerDown={handleTriggerPointerDown}
              onPointerMove={handleTriggerPointerMove}
              onPointerUp={handleTriggerPointerUp}
              // Keyboard accessibility (Enter, Space) is handled by Radix's DropdownMenu component
              // when 'open' and 'onOpenChange' props are correctly wired up.
            >
              <MoreVertical className="h-4 w-4 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEditTask(task)}>
                <Edit2 className="mr-2 h-4 w-4" />
                Edit Task
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onDeleteTask(task)} className="text-destructive focus:text-destructive focus:bg-destructive/10">
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Task
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Move to Column</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={task.columnId}
                onValueChange={(newColumnId) => onColumnChange(task.id, newColumnId)}
              >
                {projectColumns.sort((a,b) => a.order - b.order).map(col => (
                   <DropdownMenuRadioItem key={col.id} value={col.id}>{col.name}</DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {task.description && (
          <CardDescription className="text-xs mt-1 line-clamp-2">{task.description}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="p-4 pt-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          {task.dueDate && (
            <div className={cn("flex items-center gap-1", isOverdue && "text-destructive font-semibold")}>
              <CalendarDays className="h-3 w-3" />
              <span>{new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
            </div>
          )}
          <div className="flex-grow"></div> {/* Pushes assignee to the right */}
          {assignedUser ? (
            <TooltipProvider delayDuration={100}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Avatar className="h-6 w-6 border-2 border-background shadow-sm">
                    <AvatarImage
                      src={assignedUser.avatarUrl || undefined}
                      alt={assignedUser.name || "User"} 
                      data-ai-hint={assignedUser.dataAiHint || "person"}
                    />
                    <AvatarFallback>
                      {assignedUser.name && assignedUser.name.length > 0
                        ? assignedUser.name.charAt(0).toUpperCase()
                        : <UserIcon className="h-3 w-3" />}
                    </AvatarFallback>
                  </Avatar>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p>{assignedUser.name || "Unknown User"}</p>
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
      "z-50 overflow-hidden rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
      className
    )}
    {...props}
  />
))
TooltipContent.displayName = TooltipPrimitive.Content.displayName;
