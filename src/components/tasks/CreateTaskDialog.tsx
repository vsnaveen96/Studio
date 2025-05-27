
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
import { addTask, getUsers } from "@/lib/mock-data"; // Removed mockUsers, kept getUsers
import type { Task, Project, User, TaskStatus } from "@/types";
import { CalendarIcon, Loader2, PlusCircle } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface CreateTaskDialogProps {
  project: Project;
  onTaskCreated: (newTask: Task) => void;
  columnStatus?: TaskStatus; 
}

export function CreateTaskDialog({ project, onTaskCreated, columnStatus }: CreateTaskDialogProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<TaskStatus>(columnStatus || "To Do");
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]);
  const [availableUsersForDropdown, setAvailableUsersForDropdown] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    async function loadUsersAndDetermineAvailable() {
      if (open) { 
        setIsLoadingUsers(true);
        try {
          const fetchedUsers = await getUsers();
          setAllSystemUsers(fetchedUsers);

          const projectMemberIds = project.members || [];
          if (projectMemberIds.length > 0) {
            const projectMembers = fetchedUsers.filter(u => projectMemberIds.includes(u.id));
            // If project members are defined, list them. Otherwise, list all users.
            setAvailableUsersForDropdown(projectMembers.length > 0 ? projectMembers : fetchedUsers);
          } else {
            setAvailableUsersForDropdown(fetchedUsers); // If project has no specific members, show all users
          }
        } catch (error) {
          console.error("Failed to load users for assignment:", error);
          toast({ title: "Error", description: "Failed to load users.", variant: "destructive" });
          setAvailableUsersForDropdown([]);
        } finally {
          setIsLoadingUsers(false);
        }
      }
    }
    loadUsersAndDetermineAvailable();
  }, [open, project.members, toast]);


  useEffect(() => {
    if(columnStatus) {
      setStatus(columnStatus);
    }
  }, [columnStatus, open]);


  const handleSubmit = async () => {
    if (!title.trim()) {
      toast({ title: "Validation Error", description: "Task title cannot be empty.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const newTask = await addTask(
        title,
        project.id,
        description,
        assignedTo === "unassigned" ? undefined : assignedTo, // Handle "unassigned"
        status,
        dueDate?.toISOString()
      );
      onTaskCreated(newTask);
      toast({ title: "Task Created", description: `Task "${newTask.title}" added to ${project.name}.` });
      setOpen(false);
      setTitle("");
      setDescription("");
      setAssignedTo(undefined);
      setStatus(columnStatus || "To Do");
      setDueDate(undefined);
    } catch (error) {
      toast({ title: "Error", description: "Failed to create task.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="default" size={columnStatus ? "sm" : "default"}> 
          <PlusCircle className="mr-2 h-4 w-4" /> Add Task
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create New Task for {project.name}</DialogTitle>
          <DialogDescription>
            Fill in the details for the new task.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="taskTitle">Title</Label>
            <Input
              id="taskTitle"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Implement feature X"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="taskDescription">Description (Optional)</Label>
            <Textarea
              id="taskDescription"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed description of the task"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="assignedTo">Assign To (Optional)</Label>
              {isLoadingUsers ? (
                 <div className="flex items-center justify-center h-10 rounded-md border border-input">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                 </div>
              ) : (
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger id="assignedTo">
                  <SelectValue placeholder="Select user" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {availableUsersForDropdown.map(user => (
                    <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select value={status} onValueChange={(value) => setStatus(value as TaskStatus)}>
                <SelectTrigger id="status">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="To Do">To Do</SelectItem>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="dueDate">Due Date (Optional)</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={"outline"}
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !dueDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {dueDate ? format(dueDate, "PPP") : <span>Pick a date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={dueDate}
                  onSelect={setDueDate}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isLoading || isLoadingUsers}>
            Cancel
          </Button>
          <Button type="submit" onClick={handleSubmit} disabled={isLoading || isLoadingUsers}>
            {(isLoading || isLoadingUsers) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
