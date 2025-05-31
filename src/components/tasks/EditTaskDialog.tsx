
"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { updateTask } from "@/lib/mock-data"; 
import type { Task, Project, User, ProjectColumn, EnrichedTask } from "@/types";
import { CalendarIcon, Loader2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

interface EditTaskDialogProps {
  isOpen: boolean;
  onClose: () => void;
  task: EnrichedTask | null;
  project: Project;
  allSystemUsers: User[]; 
  onTaskUpdated: (updatedTask: Task) => void;
}

export function EditTaskDialog({ 
  isOpen, 
  onClose, 
  task: initialTask, 
  project, 
  allSystemUsers,
  onTaskUpdated 
}: EditTaskDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState<string | undefined>(undefined);
  const [selectedColumnId, setSelectedColumnId] = useState<string | undefined>(undefined);
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const projectColumns = project.columns ? [...project.columns].sort((a,b) => a.order - b.order) : [];
  
  const [availableUsersForDropdown, setAvailableUsersForDropdown] = useState<User[]>([]);

  useEffect(() => {
    if (initialTask) {
      setTitle(initialTask.title);
      setDescription(initialTask.description || "");
      setAssignedTo(initialTask.assignedTo || "unassigned");
      setSelectedColumnId(initialTask.columnId);
      if (initialTask.dueDate) {
        try {
            setDueDate(parseISO(initialTask.dueDate));
        } catch (e) {
            console.error("Error parsing initial due date:", e);
            setDueDate(undefined);
        }
      } else {
        setDueDate(undefined);
      }
    }
  }, [initialTask]);

  useEffect(() => {
    if (project.members && project.members.length > 0) {
        const projectMemberUsers = allSystemUsers.filter(u => project.members.includes(u.id));
        setAvailableUsersForDropdown(projectMemberUsers.length > 0 ? projectMemberUsers : allSystemUsers);
    } else {
        setAvailableUsersForDropdown(allSystemUsers);
    }
  }, [project, allSystemUsers]);


  const handleSubmit = async () => {
    if (!initialTask) return;
    if (!title.trim()) {
      toast({ title: "Validation Error", description: "Task title cannot be empty.", variant: "destructive" });
      return;
    }
    if (!selectedColumnId) {
      toast({ title: "Validation Error", description: "Please select a column.", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    
    const taskUpdates: Partial<Omit<Task, 'id' | 'createdAt' | 'projectId'>> = {
      title: title.trim(),
      description: description.trim(),
      assignedTo: (assignedTo === "unassigned" || !assignedTo) ? null : assignedTo,
      columnId: selectedColumnId,
      dueDate: dueDate ? dueDate.toISOString() : null,
    };

    try {
      const updatedTaskData = await updateTask(initialTask.id, taskUpdates);
      if (updatedTaskData) {
        onTaskUpdated(updatedTaskData);
        toast({ title: "Task Updated", description: `Task "${updatedTaskData.title}" has been updated.` });
        onClose(); 
      } else {
        toast({ title: "Update Failed", description: "Could not update task.", variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update task.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleDialogClose = () => {
    setIsDatePickerOpen(false); // Ensure date picker is closed when dialog closes
    onClose();
  };


  if (!initialTask) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleDialogClose}>
      <DialogContent className="sm:max-w-lg flex flex-col max-h-[90vh]">
        <DialogHeader className="shrink-0">
          <DialogTitle>Edit Task: {initialTask.title}</DialogTitle>
          <DialogDescription>
            Modify the task details below for project: {project.name}.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="flex-grow min-h-0 pr-3 -mr-3">
          {/* Removed form tag, will use DialogFooter button's form prop */}
          <div id="edit-task-form-fields" className="space-y-4 py-1">
            <div className="space-y-2">
              <Label htmlFor="editTaskTitleDialog">Title</Label>
              <Input
                id="editTaskTitleDialog"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Implement feature X"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editTaskDescriptionDialog">Description (Optional)</Label>
              <Textarea
                id="editTaskDescriptionDialog"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed description of the task"
                disabled={isLoading}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="editAssignedToDialog">Assign To (Optional)</Label>
                <Select value={assignedTo} onValueChange={setAssignedTo} disabled={isLoading}>
                  <SelectTrigger id="editAssignedToDialog">
                    <SelectValue placeholder="Select user" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {availableUsersForDropdown.map(user => (
                      <SelectItem key={user.id} value={user.id}>{user.name || "Unnamed User"}</SelectItem>
                    ))}
                    {availableUsersForDropdown.length === 0 && (
                      <div className="px-2 py-1.5 text-sm text-muted-foreground">No users available.</div>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="editColumnSelectDialog">Column</Label>
                <Select 
                  value={selectedColumnId} 
                  onValueChange={(value) => setSelectedColumnId(value as string)}
                  disabled={isLoading || projectColumns.length === 0}
                >
                  <SelectTrigger id="editColumnSelectDialog">
                    <SelectValue placeholder={projectColumns.length > 0 ? "Select column" : "No columns available"} />
                  </SelectTrigger>
                  <SelectContent>
                    {projectColumns.map(col => (
                      <SelectItem key={col.id} value={col.id}>{col.name}</SelectItem>
                    ))}
                    {projectColumns.length === 0 && (
                      <div className="px-2 py-1.5 text-sm text-muted-foreground">Project has no columns.</div>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="editDueDateDialog">Due Date (Optional)</Label>
              <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant={"outline"}
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !dueDate && "text-muted-foreground"
                    )}
                    disabled={isLoading}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dueDate ? format(dueDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={dueDate}
                    onSelect={(date) => {
                        setDueDate(date);
                        setIsDatePickerOpen(false);
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </ScrollArea>
        <DialogFooter className="pt-4 border-t mt-2 shrink-0">
          <Button type="button" variant="outline" onClick={handleDialogClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button 
            type="button" // Changed from submit
            onClick={handleSubmit} 
            disabled={isLoading || !selectedColumnId}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
