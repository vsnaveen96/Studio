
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
import { useToast } from "@/hooks/use-toast";
import { addProject, getUsers, mockUsers } from "@/lib/mock-data"; // Assuming addProject and getUsers
import type { Project, Group, User } from "@/types";
import { Loader2, PlusCircle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

interface CreateProjectDialogProps {
  group: Group;
  onProjectCreated: (newProject: Project) => void;
}

export function CreateProjectDialog({ group, onProjectCreated }: CreateProjectDialogProps) {
  const [open, setOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [teamMembers, setTeamMembers] = useState<string[]>([]);
  const [availableUsers, setAvailableUsers] = useState<User[]>(mockUsers); // Default to mockUsers
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  // useEffect(() => {
  //   async function loadUsers() {
  //     // In a real app, fetch users. For now, use mock.
  //     // const users = await getUsers();
  //     // setAvailableUsers(users);
  //   }
  //   loadUsers();
  // }, []);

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
            <div className="max-h-40 overflow-y-auto rounded-md border p-2 space-y-2">
              {availableUsers.map(user => (
                <div key={user.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={`user-${user.id}`}
                    checked={teamMembers.includes(user.id)}
                    onCheckedChange={() => handleMemberToggle(user.id)}
                  />
                  <Label htmlFor={`user-${user.id}`} className="font-normal cursor-pointer">
                    {user.name} ({user.email})
                  </Label>
                </div>
              ))}
            </div>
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
