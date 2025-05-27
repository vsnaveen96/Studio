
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
import { useToast } from "@/hooks/use-toast";
import { addProject, getUsers } from "@/lib/mock-data"; 
import type { Project, Group, User } from "@/types";
import { Loader2, PlusCircle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";

interface CreateProjectDialogProps {
  group: Group;
  onProjectCreated: (newProject: Project) => void;
}

export function CreateProjectDialog({ group, onProjectCreated }: CreateProjectDialogProps) {
  const [open, setOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [teamMembers, setTeamMembers] = useState<string[]>([]);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]); 
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    async function loadUsers() {
      if (open) { // Only load users when the dialog is open
        setIsLoadingUsers(true);
        try {
          const users = await getUsers();
          setAvailableUsers(users);
        } catch (error) {
          console.error("Failed to load users:", error);
          toast({ title: "Error", description: "Failed to load users for assignment.", variant: "destructive" });
          setAvailableUsers([]); // Set to empty array on error
        } finally {
          setIsLoadingUsers(false);
        }
      }
    }
    loadUsers();
  }, [open, toast]);

  const handleMemberToggle = (userId: string) => {
    setTeamMembers(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleSubmit = async () => {
    if (!projectName.trim()) {
      toast({ title: "Validation Error", description: "Project name cannot be empty.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const newProject = await addProject(projectName, group.id, description, teamMembers);
      onProjectCreated(newProject);
      toast({ title: "Project Created", description: `Project "${newProject.name}" has been successfully created in ${group.name}.` });
      setOpen(false);
      setProjectName("");
      setDescription("");
      setTeamMembers([]);
    } catch (error) {
      toast({ title: "Error", description: "Failed to create project.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="default" size="sm">
          <PlusCircle className="mr-2 h-4 w-4" /> Add Project
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create New Project in {group.name}</DialogTitle>
          <DialogDescription>
            Add a new project to this group to start organizing tasks.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="projectName">Project Name</Label>
            <Input
              id="projectName"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g., Q3 Marketing Campaign"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="projectDescription">Description (Optional)</Label>
            <Textarea
              id="projectDescription"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A brief overview of the project"
            />
          </div>
          <div className="space-y-2">
            <Label>Assign Team Members (Optional)</Label>
            {isLoadingUsers ? (
              <div className="flex items-center justify-center h-20">
                <Loader2 className="h-5 w-5 animate-spin text-primary" /> 
              </div>
            ) : availableUsers.length === 0 ? (
                <p className="text-sm text-muted-foreground italic p-2 border rounded-md">No users available for assignment.</p>
            ) : (
              <ScrollArea className="max-h-40 overflow-y-auto rounded-md border p-2">
                <div className="space-y-2">
                {availableUsers.map(user => (
                  <div key={user.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`user-${user.id}`}
                      checked={teamMembers.includes(user.id)}
                      onCheckedChange={() => handleMemberToggle(user.id)}
                      disabled={isLoading}
                    />
                    <Label htmlFor={`user-${user.id}`} className="font-normal cursor-pointer">
                      {user.name} ({user.email})
                    </Label>
                  </div>
                ))}
                </div>
              </ScrollArea>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" onClick={handleSubmit} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Project
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
