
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
  currentUser: User;
}

export function CreateProjectDialog({ group, onProjectCreated, currentUser }: CreateProjectDialogProps) {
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
      if (open && currentUser) {
        setIsLoadingUsers(true);
        try {
          let users = await getUsers();
          // If currentUser is CTO, filter to show only Developers for selection
          if (currentUser.roles?.includes('CTO')) {
            // CTO can select developers. CEO and CGO will be auto-added.
            users = users.filter(user => user.roles?.includes('Developer') || user.id === currentUser.id);
          }
          setAvailableUsers(users);
        } catch (error) {
          console.error("Failed to load users:", error);
          toast({ title: "Error", description: "Failed to load users for assignment.", variant: "destructive" });
          setAvailableUsers([]);
        } finally {
          setIsLoadingUsers(false);
        }
      }
    }
    loadUsers();
  }, [open, toast, currentUser]);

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
    if (!currentUser) {
        toast({ title: "Error", description: "User not authenticated.", variant: "destructive" });
        return;
    }
    setIsLoading(true);
    try {
      const newProject = await addProject(
        projectName,
        group.id,
        description,
        teamMembers,
        currentUser.id,
        currentUser.roles // Pass the array of roles
      );
      onProjectCreated(newProject);
      toast({ title: "Project Created", description: `Project "${newProject.name}" has been successfully created in ${group.name}.` });
      setOpen(false);
      setProjectName("");
      setDescription("");
      setTeamMembers([]);
    } catch (error:any) {
      toast({ title: "Error", description: error.message || "Failed to create project.", variant: "destructive" });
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
            <Label htmlFor="projectNameDialogCreate">Project Name</Label>
            <Input
              id="projectNameDialogCreate"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g., Q3 Marketing Campaign"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="projectDescriptionDialogCreate">Description (Optional)</Label>
            <Textarea
              id="projectDescriptionDialogCreate"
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
                <p className="text-sm text-muted-foreground italic p-2 border rounded-md">
                  {currentUser?.roles?.includes('CTO') ? "No 'Developer' role users available for assignment." : "No users available for assignment."}
                  {(currentUser?.roles?.includes('CTO')) && " (CEO, CGO, and yourself will be added automatically)"}
                </p>
            ) : (
              <ScrollArea className="max-h-40 overflow-y-auto rounded-md border p-2">
                <div className="space-y-2">
                {availableUsers.map(user => (
                    <div key={user.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`user-assign-create-${user.id}`}
                        checked={teamMembers.includes(user.id)}
                        onCheckedChange={() => handleMemberToggle(user.id)}
                        disabled={isLoading}
                      />
                      <Label htmlFor={`user-assign-create-${user.id}`} className="font-normal cursor-pointer">
                        {user.name} ({user.email}) {user.roles && user.roles.length > 0 && `[${user.roles.join(', ')}]`}
                      </Label>
                    </div>
                ))}
                </div>
              </ScrollArea>
            )}
             {(currentUser?.roles?.includes('CTO')) && (
                <p className="text-xs text-muted-foreground">
                    Note: CEO, CGO, and yourself (CTO) will be automatically added to this project.
                </p>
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
