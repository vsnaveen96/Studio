
"use client";

import type { Task, ProjectColumn, Project, EnrichedTask } from "@/types";
import { TaskCard } from "./TaskCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CreateTaskDialog } from "./CreateTaskDialog";
import { Button } from "@/components/ui/button";
import { Edit3, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";

interface KanbanColumnProps {
  column: ProjectColumn;
  tasks: EnrichedTask[]; // Changed from Task[] to EnrichedTask[]
  project: Project;
  onTaskColumnChange: (taskId: string, newColumnId: string) => void;
  onTaskCreated: (newTask: Task) => void;
  onSaveColumnName: (columnId: string, newName: string) => void;
  isCEO: boolean;
}

export function KanbanColumn({ column, tasks, project, onTaskColumnChange, onTaskCreated, onSaveColumnName, isCEO }: KanbanColumnProps) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [editingName, setEditingName] = useState(column.name);
  const { toast } = useToast();

  useEffect(() => {
    setEditingName(column.name); // Reset editingName if column.name changes externally
  }, [column.name]);

  const handleStartEdit = () => {
    if (!isCEO) return;
    setEditingName(column.name);
    setIsEditingName(true);
  };

  const handleCancelEdit = () => {
    setIsEditingName(false);
    setEditingName(column.name); // Reset to original name
  };

  const handleSaveEdit = () => {
    if (!isCEO) return;
    if (!editingName.trim()) {
      toast({ title: "Invalid Name", description: "Column name cannot be empty.", variant: "destructive" });
      setEditingName(column.name); // Reset to original if invalid
      setIsEditingName(false);
      return;
    }
    if (editingName.trim() !== column.name) {
      onSaveColumnName(column.id, editingName.trim());
    }
    setIsEditingName(false);
  };
  
  const columnColor = () => {
    // Basic color rotation for columns for visual distinction
    const colors = ["border-t-sky-500", "border-t-amber-500", "border-t-emerald-500", "border-t-rose-500", "border-t-indigo-500"];
    return colors[column.order % colors.length] || "border-t-gray-500";
  };

  return (
    <Card className={`flex flex-col h-full border-t-4 ${columnColor()} shadow-md`}>
      <CardHeader className="p-4 border-b">
        <div className="flex justify-between items-center gap-2">
          {isEditingName && isCEO ? (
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
            <CardTitle className="text-lg font-semibold flex items-center gap-2 cursor-default" onClick={isCEO ? handleStartEdit : undefined}>
              {column.name}
              {isCEO && <Edit3 className="h-4 w-4 text-muted-foreground hover:text-primary cursor-pointer transition-colors" onClick={(e) => {e.stopPropagation(); handleStartEdit();}}/>}
            </CardTitle>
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
            />
          ))}
        </CardContent>
      </ScrollArea>
      <CardFooter className="p-2 border-t">
         <CreateTaskDialog project={project} onTaskCreated={onTaskCreated} initialColumnId={column.id} />
      </CardFooter>
    </Card>
  );
}


    