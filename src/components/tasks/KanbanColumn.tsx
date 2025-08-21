
"use client";

import type { Task, ProjectColumn, Project, EnrichedTask, User } from "@/types"; // Added User
import { TaskCard } from "./TaskCard";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CreateTaskDialog } from "./CreateTaskDialog";
import { Button } from "@/components/ui/button";
import { Edit3, Check, X, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import React, { useState, useEffect, useCallback } from "react"; // Added React and useCallback
import { useToast } from "@/hooks/use-toast";

interface KanbanColumnProps {
  column: ProjectColumn;
  tasks: EnrichedTask[];
  project: Project;
  currentUser: User | null; 
  onTaskColumnChange: (taskId: string, newColumnId: string) => void;
  onTaskCreated: (newTask: Task) => void;
  onEditTask: (task: EnrichedTask) => void;
  onDeleteTask: (task: EnrichedTask) => void;
  onViewComments: (task: EnrichedTask) => void; 
  onSaveColumnName: (columnId: string, newName: string) => void;
  onDeleteColumn: (columnId: string) => void;
  canManageColumn: boolean;
  phaseContextId?: string | null; // New prop for phase context
}

const KanbanColumnComponent: React.FC<KanbanColumnProps> = ({
  column,
  tasks,
  project,
  currentUser, 
  onTaskColumnChange,
  onTaskCreated,
  onEditTask,
  onDeleteTask,
  onViewComments, 
  onSaveColumnName,
  onDeleteColumn,
  canManageColumn,
  phaseContextId // Destructure new prop
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [editingName, setEditingName] = useState(column.name);
  const { toast } = useToast();

  useEffect(() => {
    setEditingName(column.name);
  }, [column.name]);

  const handleStartEdit = useCallback(() => {
    if (!canManageColumn) return;
    setEditingName(column.name);
    setIsEditingName(true);
  }, [canManageColumn, column.name]);

  const handleCancelEdit = useCallback(() => {
    setIsEditingName(false);
    setEditingName(column.name);
  }, [column.name]);

  const handleSaveEdit = useCallback(() => {
    if (!canManageColumn) return;
    if (!editingName.trim()) {
      toast({ title: "Invalid Name", description: "Column name cannot be empty.", variant: "destructive" });
      setEditingName(column.name);
      setIsEditingName(false);
      return;
    }
    if (editingName.trim() !== column.name) {
      onSaveColumnName(column.id, editingName.trim());
    }
    setIsEditingName(false);
  }, [canManageColumn, editingName, column.name, column.id, onSaveColumnName, toast]);

  const columnColor = () => {
    if (column.name.toLowerCase() === 'completed') {
      return "border-t-emerald-500"; 
    }
    const colors = ["border-t-sky-500", "border-t-amber-500", "border-t-rose-500", "border-t-indigo-500"];
    const orderIndex = column.order % colors.length;
    return colors[orderIndex] || "border-t-gray-500";
  };
  
  const canUserAddTask = canManageColumn || (project.members && currentUser && project.members.includes(currentUser.id));


  return (
    <Card className={`flex flex-col h-full border-t-4 ${columnColor()} shadow-md`}>
      <CardHeader className="p-4 border-b">
        <div className="flex justify-between items-center gap-2">
          {isEditingName && canManageColumn ? (
            <div className="flex items-center gap-1 flex-grow">
              <Input
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                onBlur={handleSaveEdit}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSaveEdit(); if (e.key === 'Escape') handleCancelEdit(); }}
                autoFocus
                className="h-8 text-lg font-semibold"
              />
              <Button variant="ghost" size="icon" onClick={handleSaveEdit} className="h-7 w-7 text-green-600 hover:text-green-700">
                <Check className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={handleCancelEdit} className="h-7 w-7 text-red-600 hover:text-red-700">
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-grow">
              <CardTitle className="text-lg font-semibold flex-grow cursor-default" onClick={canManageColumn ? handleStartEdit : undefined}>
                {column.name}
              </CardTitle>
              {canManageColumn && (
                <div className="flex items-center">
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-primary" onClick={(e) => {e.stopPropagation(); handleStartEdit();}}>
                    <Edit3 className="h-4 w-4"/>
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => onDeleteColumn(column.id)}>
                    <Trash2 className="h-4 w-4"/>
                  </Button>
                </div>
              )}
            </div>
          )}
          <span className="text-sm font-normal text-muted-foreground whitespace-nowrap">({tasks.length})</span>
        </div>
      </CardHeader>
      <ScrollArea className="flex-grow">
        <CardContent className="p-4 space-y-3 min-h-[200px]">
          {tasks.length === 0 && (
            <div className="text-center text-sm text-muted-foreground py-10">
              No tasks in this stage.
            </div>
          )}
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              projectColumns={project.columns || []}
              onColumnChange={onTaskColumnChange}
              onEditTask={onEditTask}
              onDeleteTask={onDeleteTask}
              onViewComments={onViewComments} 
              canManageTask={canManageColumn || (!!currentUser && task.assignedTo === currentUser.id) }
            />
          ))}
        </CardContent>
      </ScrollArea>
      <CardFooter className="p-2 border-t">
         { canUserAddTask &&
           <CreateTaskDialog
             project={project}
             onTaskCreated={onTaskCreated}
             initialColumnId={column.id}
             currentPhaseId={phaseContextId} 
           />
         }
      </CardFooter>
    </Card>
  );
}

export const KanbanColumn = React.memo(KanbanColumnComponent);
