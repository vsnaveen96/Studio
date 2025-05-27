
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
import { useToast } from "@/hooks/use-toast";
import { editProject as editProjectData, getUsers } from "@/lib/mock-data"; 
import type { Project, User } from "@/types";
import { Loader2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";

interface EditProjectDialogProps {
  project: Project | null;
  isOpen: boolean;
  onClose: () => void;
  onProjectUpdated: (updatedProject: Project) => void;
  currentUser: User | null; // For CEO authorization
}

export function EditProjectDialog({ project, isOpen, onClose, onProjectUpdated, currentUser }: EditProjectDialogProps) {
  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [teamMembers, setTeamMembers] = useState<string[]>([]);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]); 
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (project) {
      setProjectName(project.name);
      setDescription(project.description || "");
      setTeamMembers(project.members || []);
    }
  }, [project]);

  useEffect(() => {
    async function loadUsers() {
      if (isOpen) { // Only load users when the dialog is open
        setIsLoadingUsers(true);
        try {
          const users = await getUsers();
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
  }, [isOpen, toast]);


  const handleMemberToggle = (userId: string) => {
    setTeamMembers(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleSubmit = async () => {
    if (!project || !currentUser) {
      toast({ title: "Error", description: "User or project data missing.", variant: "destructive" });
      return;
    }
    if (!projectName.trim()) {
      toast({ title: "Validation Error", description: "Project name cannot be empty.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const updatedProject = await editProjectData(currentUser, project.id, projectName, description, teamMembers);
      if (updatedProject) {
        onProjectUpdated(updatedProject);
        toast({ title: "Project Updated", description: `Project "${updatedProject.name}" has been successfully updated.` });
        onClose();
      } else {
        toast({ title: "Update Failed", description: "Could not update project.", variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update project.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  if (!project) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Project: {project.name}</DialogTitle>
          <DialogDescription>
            Modify the project's details below.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="editProjectNameVal">Project Name</Label>
            <Input
              id="editProjectNameVal"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g., Q3 Marketing Campaign"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="editProjectDescriptionVal">Description (Optional)</Label>
            <Textarea
              id="editProjectDescriptionVal"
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
                      id={`edit-user-${user.id}`}
                      checked={teamMembers.includes(user.id)}
                      onCheckedChange={() => handleMemberToggle(user.id)}
                      disabled={isLoading}
                    />
                    <Label htmlFor={`edit-user-${user.id}`} className="font-normal cursor-pointer">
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
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" onClick={handleSubmit} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
