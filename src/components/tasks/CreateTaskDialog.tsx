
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
import { ScrollArea } from "@/components/ui/scroll-area";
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
}

export function CreateTaskDialog({ project, onTaskCreated, initialColumnId }: CreateTaskDialogProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState<string | undefined>(undefined);
  
  const [projectColumns, setProjectColumns] = useState<ProjectColumn[]>([]);
  const [selectedColumnId, setSelectedColumnId] = useState<string | undefined>(undefined);

  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]);
  const [availableUsersForDropdown, setAvailableUsersForDropdown] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const currentProjectColumns = project.columns ? [...project.columns].sort((a, b) => a.order - b.order) : [];
    setProjectColumns(currentProjectColumns);
    if (open) {
      const effectiveInitialColumnId = initialColumnId || (currentProjectColumns.length > 0 ? currentProjectColumns[0].id : undefined);
      setSelectedColumnId(effectiveInitialColumnId);
      // console.log("[CreateTaskDialog] useEffect[project, open, initialColumnId] - Setting selectedColumnId:", effectiveInitialColumnId, "Initial:", initialColumnId, "Project Columns:", currentProjectColumns);
    }
  }, [project, open, initialColumnId]);


  useEffect(() => {
    async function loadUsersAndDetermineAvailable() {
      if (open) { 
        // console.log("[CreateTaskDialog] Dialog opened. Project for user loading:", JSON.parse(JSON.stringify(project)));
        setIsLoadingUsers(true);
        try {
          const fetchedUsers = await getUsers();
          // console.log("[CreateTaskDialog] Fetched users from getUsers():", fetchedUsers);
          setAllSystemUsers(fetchedUsers);

          const projectMemberIds = project.members || [];
          // console.log("[CreateTaskDialog] Project member IDs for filtering:", projectMemberIds);
          
          let usersForDropdown: User[] = [];
          if (projectMemberIds.length > 0) {
            const projectMembers = fetchedUsers.filter(u => projectMemberIds.includes(u.id));
            // console.log("[CreateTaskDialog] Filtered project members based on projectMemberIds:", projectMembers);
            usersForDropdown = projectMembers.length > 0 ? projectMembers : fetchedUsers;
          } else {
            // console.log("[CreateTaskDialog] No specific project members, using all fetched users.");
            usersForDropdown = fetchedUsers;
          }
          // console.log("[CreateTaskDialog] Final users for dropdown:", usersForDropdown);
          setAvailableUsersForDropdown(usersForDropdown);

        } catch (error) {
          console.error("[CreateTaskDialog] Failed to load users for assignment:", error);
          toast({ title: "Error", description: "Failed to load users.", variant: "destructive" });
          setAvailableUsersForDropdown([]);
        } finally {
          setIsLoadingUsers(false);
        }
      }
    }
    loadUsersAndDetermineAvailable();
  }, [open, project, toast]);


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
    try {
      const newTask = await addTask(
        title,
        project.id,
        description,
        assignedTo === "unassigned" ? undefined : assignedTo, 
        selectedColumnId,
        dueDate?.toISOString()
      );
      if (onTaskCreated) { 
         onTaskCreated(newTask);
      }
      const columnName = projectColumns.find(c => c.id === selectedColumnId)?.name || "the board";
      toast({ title: "Task Created", description: `Task "${newTask.title}" added to ${columnName}.` });
      setOpen(false);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to create task.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };
  
  const resetFormAndClose = () => {
    setTitle("");
    setDescription("");
    setAssignedTo(undefined);
    const currentProjCols = project.columns ? [...project.columns].sort((a, b) => a.order - b.order) : [];
    setSelectedColumnId(initialColumnId || (currentProjCols.length > 0 ? currentProjCols[0].id : undefined));
    setDueDate(undefined);
    setIsDatePickerOpen(false);
    setAvailableUsersForDropdown([]);
    setAllSystemUsers([]);
    setIsLoadingUsers(false);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpenState) => {
      if (!isOpenState) { 
        resetFormAndClose();
      } else {
        setOpen(true);
      }
    }}>
      <DialogTrigger asChild>
        <Button variant="default" size={initialColumnId ? "sm" : "default"} className={initialColumnId ? "w-full" : ""}> 
          <PlusCircle className="mr-2 h-4 w-4" /> Add Task
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg flex flex-col max-h-[90vh]">
        <DialogHeader className="shrink-0">
          <DialogTitle>Create New Task for {project.name}</DialogTitle>
          <DialogDescription>
            Fill in the details for the new task.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="flex-grow min-h-0 pr-3 -mr-3">
          {/* Removed form tag, will use DialogFooter button's form prop */}
          <div id="create-task-form-fields" className="space-y-4 py-1">
            <div className="space-y-2">
              <Label htmlFor="taskTitleCreateDialog">Title</Label>
              <Input
                id="taskTitleCreateDialog"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Implement feature X"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="taskDescriptionCreateDialog">Description (Optional)</Label>
              <Textarea
                id="taskDescriptionCreateDialog"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed description of the task"
                disabled={isLoading}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="assignedToCreateDialog">Assign To (Optional)</Label>
                {isLoadingUsers ? (
                  <div className="flex items-center justify-center h-10 rounded-md border border-input">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                <Select value={assignedTo} onValueChange={setAssignedTo} disabled={isLoading}>
                  <SelectTrigger id="assignedToCreateDialog">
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
                <Label htmlFor="columnSelectCreateDialog">Column</Label>
                <Select 
                  value={selectedColumnId} 
                  onValueChange={(value) => setSelectedColumnId(value as string)}
                  disabled={isLoading || projectColumns.length === 0}
                >
                  <SelectTrigger id="columnSelectCreateDialog">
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
              <Label htmlFor="dueDateCreateDialog">Due Date (Optional)</Label>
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
          <Button type="button" variant="outline" onClick={resetFormAndClose} disabled={isLoading || isLoadingUsers}>
            Cancel
          </Button>
          <Button 
            type="button" // Changed from submit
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
