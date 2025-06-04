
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
  const [isFormDirty, setIsFormDirty] = useState(false);

  const projectColumns = project.columns ? [...project.columns].sort((a,b) => a.order - b.order) : [];

  const [availableUsersForDropdown, setAvailableUsersForDropdown] = useState<User[]>([]);

  useEffect(() => {
    if (isOpen && initialTask) {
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
      setIsFormDirty(false); 
    }
  }, [initialTask, isOpen]);

  useEffect(() => {
    if (isOpen) {
      if (project.members && project.members.length > 0) {
          const projectMemberUsers = allSystemUsers.filter(u => project.members.includes(u.id));
          setAvailableUsersForDropdown(projectMemberUsers.length > 0 ? projectMemberUsers : allSystemUsers);
      } else {
          setAvailableUsersForDropdown(allSystemUsers);
      }
    }
  }, [project, allSystemUsers, isOpen]);


  const handleInputChange = (setter: React.Dispatch<React.SetStateAction<any>>, value: any) => {
    setter(value);
    setIsFormDirty(true);
  };

  const handleDueDateSelect = (date: Date | undefined) => {
    setDueDate(date);
    setIsDatePickerOpen(false);
    setIsFormDirty(true);
  };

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
        internalHandleDialogClose(false);
      } else {
        toast({ title: "Update Failed", description: "Could not update task.", variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update task.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const internalHandleDialogClose = (markDirty = false) => {
    setIsDatePickerOpen(false);
    setIsFormDirty(markDirty);
    onClose();
  };

  const handleOpenChange = (openStatus: boolean) => {
    if (!openStatus) {
        internalHandleDialogClose();
    }
    // If opening, useEffect will set form state based on initialTask and isOpen
  };


  if (!initialTask) return null;

  return (
    <Dialog 
      open={isOpen} 
      onOpenChange={handleOpenChange}
    >
      <DialogContent 
        className="flex flex-col max-h-[85vh] p-0 sm:max-w-lg"
        onInteractOutside={(event) => {
          if (isFormDirty && !isLoading) {
            event.preventDefault();
            toast({
              title: "Unsaved Changes",
              description: "Please save or cancel your changes.",
            });
          }
        }}
      >
        <DialogHeader className="shrink-0 p-6 pb-4 border-b">
          <DialogTitle>Edit Task: {initialTask.title}</DialogTitle>
          <DialogDescription>
            Modify the task details below for project: {project.name}.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-scroll">
          <div className="p-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="editTaskTitleDialog">Title</Label>
              <Input
                id="editTaskTitleDialog"
                value={title}
                onChange={(e) => handleInputChange(setTitle, e.target.value)}
                placeholder="e.g., Implement feature X"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editTaskDescriptionDialog">Description (Optional)</Label>
              <Textarea
                id="editTaskDescriptionDialog"
                value={description}
                onChange={(e) => handleInputChange(setDescription, e.target.value)}
                placeholder="Detailed description of the task"
                disabled={isLoading}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="editAssignedToDialog">Assign To (Optional)</Label>
                <Select 
                    value={assignedTo} 
                    onValueChange={(value) => handleInputChange(setAssignedTo, value)} 
                    disabled={isLoading}
                >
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
                  onValueChange={(value) => handleInputChange(setSelectedColumnId, value as string)}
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
                    onSelect={handleDueDateSelect}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>
        <DialogFooter className="shrink-0 p-6 pt-4 border-t">
          <Button type="button" variant="outline" onClick={() => internalHandleDialogClose(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isLoading || !selectedColumnId || !isFormDirty}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
