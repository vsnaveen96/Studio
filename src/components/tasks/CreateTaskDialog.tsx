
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { addTask, getUsers } from "@/lib/mock-data";
import type { Task, Project, User, ProjectColumn } from "@/types";
import { CalendarIcon, Loader2, PlusCircle } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface CreateTaskDialogProps {
  project: Project;
  onTaskCreated: (newTask: Task) => void;
  initialColumnId?: string;
  currentPhaseId?: string | null; 
}

export function CreateTaskDialog({ project, onTaskCreated, initialColumnId, currentPhaseId }: CreateTaskDialogProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState<string | undefined>(undefined);
  const [selectedColumnId, setSelectedColumnId] = useState<string | undefined>(undefined);
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [availableUsersForDropdown, setAvailableUsersForDropdown] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFormDirty, setIsFormDirty] = useState(false); 
  const { toast } = useToast();

  const projectColumns = project.columns ? [...project.columns].sort((a, b) => a.order - b.order) : [];

  useEffect(() => {
    if (open) {
      const currentProjectCols = project.columns ? [...project.columns].sort((a, b) => a.order - b.order) : [];
      const effectiveInitialColumnId = initialColumnId || (currentProjectCols.length > 0 ? currentProjectCols[0].id : undefined);
      setSelectedColumnId(effectiveInitialColumnId);
      setIsFormDirty(false);

      console.log("[CreateTaskDialog USEEFFECT ON OPEN] currentPhaseId PROP:", currentPhaseId, "Type:", typeof currentPhaseId);

      setIsLoadingUsers(true);
      getUsers()
        .then(fetchedUsers => {
          const projectMemberIds = project.members || [];
          let usersForDropdown: User[] = [];
          if (projectMemberIds.length > 0) {
            const projectMembers = fetchedUsers.filter(u => projectMemberIds.includes(u.id));
            usersForDropdown = projectMembers.length > 0 ? projectMembers : fetchedUsers;
          } else {
            usersForDropdown = fetchedUsers;
          }
          setAvailableUsersForDropdown(usersForDropdown);
        })
        .catch(error => {
          console.error("[CreateTaskDialog] Failed to load users for assignment:", error);
          toast({ title: "Error", description: "Failed to load users.", variant: "destructive" });
          setAvailableUsersForDropdown([]);
        })
        .finally(() => setIsLoadingUsers(false));
    }
  }, [open, project, initialColumnId, toast, currentPhaseId]);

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
    if (!title.trim()) {
      toast({ title: "Validation Error", description: "Task title cannot be empty.", variant: "destructive" });
      return;
    }
    if (!selectedColumnId) {
      toast({ title: "Validation Error", description: "Please select a column for the task.", variant: "destructive" });
      return;
    }
    setIsLoading(true);

    const phaseIdToSendToAddTask = currentPhaseId; 
    console.log("[CreateTaskDialog handleSubmit] Value of currentPhaseId prop at submit time:", currentPhaseId);
    console.log("[CreateTaskDialog handleSubmit] Value being sent as phaseId to addTask:", phaseIdToSendToAddTask);

    try {
      const newTask = await addTask(
        title,
        project.id,
        description,
        assignedTo === "unassigned" ? undefined : assignedTo,
        selectedColumnId,
        dueDate?.toISOString(),
        phaseIdToSendToAddTask 
      );
      if (onTaskCreated) {
         onTaskCreated(newTask);
      }
      const columnName = projectColumns.find(c => c.id === selectedColumnId)?.name || "the board";
      toast({ title: "Task Created", description: `Task "${newTask.title}" added to ${columnName}.` });
      internalResetAndClose(false); 
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to create task.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const internalResetAndClose = (markDirty = false) => {
    setTitle("");
    setDescription("");
    setAssignedTo(undefined);
    const currentProjCols = project.columns ? [...project.columns].sort((a, b) => a.order - b.order) : [];
    setSelectedColumnId(initialColumnId || (currentProjCols.length > 0 ? currentProjCols[0].id : undefined));
    setDueDate(undefined);
    setIsDatePickerOpen(false);
    setAvailableUsersForDropdown([]);
    setIsLoadingUsers(false);
    setIsFormDirty(markDirty);
    setOpen(false);
  };

  const handleOpenChange = (isOpenState: boolean) => {
    if (!isOpenState) {
      internalResetAndClose();
    } else {
      setOpen(true);
      setIsFormDirty(false); 
    }
  };
  
  console.log("[CreateTaskDialog RENDER START] currentPhaseId PROP RECEIVED:", currentPhaseId);
  const phaseNameForTitle = currentPhaseId && project.phases?.find(p => p.id === currentPhaseId)?.name;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="default" size={initialColumnId ? "sm" : "default"} className={initialColumnId ? "w-full" : ""}>
          <PlusCircle className="mr-2 h-4 w-4" /> Add Task
        </Button>
      </DialogTrigger>
      <DialogContent 
        className="flex flex-col max-h-[85vh] p-0 sm:max-w-lg"
        onInteractOutside={(event) => {
          if (isFormDirty && !isLoading) {
            event.preventDefault();
            toast({
              title: "Unsaved Changes",
              description: "Please save or cancel your changes before closing.",
            });
          }
        }}
      >
        <DialogHeader className="shrink-0 p-6 pb-4 border-b">
          <DialogTitle>
            Create New Task for {project.name}
            {phaseNameForTitle && ` (Phase: ${phaseNameForTitle})`}
          </DialogTitle>
          <DialogDescription>
            Fill in the details for the new task.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-scroll">
          <div className="p-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="taskTitleCreateDialogNew">Title</Label>
              <Input
                id="taskTitleCreateDialogNew"
                value={title}
                onChange={(e) => handleInputChange(setTitle, e.target.value)}
                placeholder="e.g., Implement feature X"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="taskDescriptionCreateDialogNew">Description (Optional)</Label>
              <Textarea
                id="taskDescriptionCreateDialogNew"
                value={description}
                onChange={(e) => handleInputChange(setDescription, e.target.value)}
                placeholder="Detailed description of the task"
                disabled={isLoading}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="assignedToCreateDialogNew">Assign To (Optional)</Label>
                {isLoadingUsers ? (
                  <div className="flex items-center justify-center h-10 rounded-md border border-input">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                <Select 
                  value={assignedTo} 
                  onValueChange={(value) => handleInputChange(setAssignedTo, value)} 
                  disabled={isLoading}
                >
                  <SelectTrigger id="assignedToCreateDialogNew">
                    <SelectValue placeholder="Select user" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {availableUsersForDropdown.map(user => (
                      <SelectItem key={user.id} value={user.id}>{user.name || "Unnamed User"}</SelectItem>
                    ))}
                    {availableUsersForDropdown.length === 0 && !isLoadingUsers && (
                      <div className="px-2 py-1.5 text-sm text-muted-foreground">No users available.</div>
                    )}
                  </SelectContent>
                </Select>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="columnSelectCreateDialogNew">Column</Label>
                <Select
                  value={selectedColumnId}
                  onValueChange={(value) => handleInputChange(setSelectedColumnId, value as string)}
                  disabled={isLoading || projectColumns.length === 0}
                >
                  <SelectTrigger id="columnSelectCreateDialogNew">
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
              <Label htmlFor="dueDateCreateDialogNew">Due Date (Optional)</Label>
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
          <Button type="button" variant="outline" onClick={() => internalResetAndClose(false)} disabled={isLoading || isLoadingUsers}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isLoading || isLoadingUsers || !selectedColumnId || projectColumns.length === 0}
          >
            {(isLoading || isLoadingUsers) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
