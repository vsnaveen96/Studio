
"use client";

import type { Task, TaskStatus, Project } from "@/types";
import { TaskCard } from "./TaskCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CreateTaskDialog } from "./CreateTaskDialog"; // Assuming you have this

interface KanbanColumnProps {
  title: TaskStatus;
  tasks: Task[];
  project: Project;
  onTaskStatusChange: (taskId: string, newStatus: TaskStatus) => void;
  onTaskCreated: (newTask: Task) => void;
}

export function KanbanColumn({ title, tasks, project, onTaskStatusChange, onTaskCreated }: KanbanColumnProps) {
  const columnColor = () => {
    if (title === "To Do") return "border-t-yellow-500";
    if (title === "In Progress") return "border-t-blue-500";
    if (title === "Completed") return "border-t-green-500";
    return "border-t-gray-500";
  };

  return (
    <Card className={`flex flex-col h-full border-t-4 ${columnColor()} shadow-md`}>
      <CardHeader className="p-4 border-b">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg font-semibold">
            {title} <span className="text-sm font-normal text-muted-foreground">({tasks.length})</span>
          </CardTitle>
          {/* Optional: Add task button directly in column header */}
          {/* <CreateTaskDialog project={project} onTaskCreated={onTaskCreated} columnStatus={title} /> */}
        </div>
      </CardHeader>
      <ScrollArea className="flex-grow">
        <CardContent className="p-4 space-y-3 min-h-[200px]"> {/* min-h for better drop zone appearance */}
          {tasks.length === 0 && (
            <div className="text-center text-sm text-muted-foreground py-10">
              No tasks in this stage.
            </div>
          )}
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} onStatusChange={onTaskStatusChange} />
          ))}
        </CardContent>
      </ScrollArea>
    </Card>
  );
}
