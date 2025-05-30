
"use client";

import { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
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
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { addProject, updateLead, getUsers, getGroups } from "@/lib/mock-data";
import type { Lead, User, Project, Group } from "@/types";
import { Loader2, FolderPlus } from "lucide-react";

const SARASWATE_PROJECTS_GROUP_NAME = "Saraswate Projects";

interface CreateProjectForLeadDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onProjectCreatedForLead: () => void;
  lead: Lead;
  currentUser: User;
}

const projectSchema = z.object({
  projectName: z.string().min(1, "Project name is required"),
  description: z.string().optional(),
  teamMembers: z.array(z.string()).optional(),
});

type ProjectFormData = z.infer<typeof projectSchema>;

export function CreateProjectForLeadDialog({
  isOpen,
  onClose,
  onProjectCreatedForLead,
  lead,
  currentUser,
}: CreateProjectForLeadDialogProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [saraswateGroupId, setSaraswateGroupId] = useState<string | null>(null);
  const [isLoadingGroup, setIsLoadingGroup] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
    setValue,
    watch,
  } = useForm<ProjectFormData>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      projectName: `${lead.clientName} Project`, // Pre-fill project name
      description: "",
      teamMembers: [],
    },
  });

  const selectedTeamMembers = watch("teamMembers") || [];

  useEffect(() => {
    if (isOpen) {
      // Reset form with potentially updated lead name
      reset({
        projectName: `${lead.clientName} Project`,
        description: "",
        teamMembers: [],
      });

      const fetchPrerequisites = async () => {
        setIsLoadingUsers(true);
        setIsLoadingGroup(true);
        try {
          const users = await getUsers();
          let assignableUsers = users;
          // If current user is CTO, filter for 'Developer' role users or the CTO themselves
          if (currentUser.roles?.includes('CTO')) {
            assignableUsers = users.filter(u => u.roles?.includes('Developer') || u.id === currentUser.id);
          }
          setAvailableUsers(assignableUsers);

          const groups = await getGroups(null); // Fetch all groups
          const saraswateGroup = groups.find(g => g.name === SARASWATE_PROJECTS_GROUP_NAME);
          if (saraswateGroup) {
            setSaraswateGroupId(saraswateGroup.id);
          } else {
            toast({
              title: "Error",
              description: `Critical: Group "${SARASWATE_PROJECTS_GROUP_NAME}" not found. Cannot create project.`,
              variant: "destructive",
            });
            setSaraswateGroupId(null);
          }
        } catch (error) {
          console.error("Failed to load prerequisites for project creation:", error);
          toast({ title: "Error", description: "Could not load necessary data.", variant: "destructive" });
        } finally {
          setIsLoadingUsers(false);
          setIsLoadingGroup(false);
        }
      };
      fetchPrerequisites();
    }
  }, [isOpen, lead, currentUser, reset, toast]);

  const handleMemberToggle = (userId: string) => {
    const newSelected = selectedTeamMembers.includes(userId)
      ? selectedTeamMembers.filter(id => id !== userId)
      : [...selectedTeamMembers, userId];
    setValue("teamMembers", newSelected, { shouldValidate: true, shouldDirty: true });
  };

  const onSubmit = async (data: ProjectFormData) => {
    if (!saraswateGroupId) {
      toast({ title: "Error", description: `Group "${SARASWATE_PROJECTS_GROUP_NAME}" ID is missing. Cannot create project.`, variant: "destructive" });
      return;
    }
    setIsSubmitting(true);
    try {
      // 1. Create the project
      const newProject = await addProject(
        data.projectName,
        saraswateGroupId,
        data.description,
        data.teamMembers || [],
        currentUser.id,
        currentUser.roles // Pass current user's roles
      );

      // 2. Link project to lead
      const updatedProjectIds = [...(lead.projectIds || []), newProject.id];
      await updateLead(lead.id, { projectIds: updatedProjectIds }, currentUser.id);

      toast({
        title: "Project Created & Linked",
        description: `Project "${newProject.name}" created and linked to ${lead.clientName}.`,
      });
      onProjectCreatedForLead();
      handleClose();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to create or link project.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handleClose = () => {
    if (isSubmitting) return;
    reset({ projectName: "", description: "", teamMembers: [] });
    onClose();
  };


  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <FolderPlus className="mr-2 h-5 w-5 text-primary" />
            Create Project for {lead.clientName}
          </DialogTitle>
          <DialogDescription>
            This project will be created under the "{SARASWATE_PROJECTS_GROUP_NAME}" group and linked to this lead.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)}>
          <ScrollArea className="max-h-[calc(80vh-200px)] p-1 pr-3 -mr-1"> {/* Adjusted max-height */}
            <div className="grid gap-4 py-4 pr-2">
              <div className="space-y-1.5">
                <Label htmlFor="newProjectNameCrmDialog">Project Name *</Label> {/* Unique ID */}
                <Controller
                  name="projectName"
                  control={control}
                  render={({ field }) => <Input id="newProjectNameCrmDialog" placeholder="e.g., Q1 Marketing Campaign" {...field} />}
                />
                {errors.projectName && <p className="text-xs text-destructive">{errors.projectName.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="newProjectDescriptionCrmDialog">Description (Optional)</Label> {/* Unique ID */}
                <Controller
                  name="description"
                  control={control}
                  render={({ field }) => <Textarea id="newProjectDescriptionCrmDialog" placeholder="A brief overview of the project" {...field} />}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Assign Team Members (Optional)</Label>
                {isLoadingUsers || isLoadingGroup ? (
                  <div className="flex items-center justify-center h-24 border rounded-md">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  </div>
                ) : !saraswateGroupId ? (
                  <p className="text-sm text-destructive italic p-2 border rounded-md">
                      Cannot assign members: "{SARASWATE_PROJECTS_GROUP_NAME}" group ID not found.
                  </p>
                ) : availableUsers.length === 0 ? (
                  <p className="text-sm text-muted-foreground italic p-2 border rounded-md">
                    {currentUser?.roles?.includes('CTO') ? "No 'Developer' role users available for assignment." : "No users available for assignment."}
                    {(currentUser?.roles?.includes('CTO')) && " (CEO, CGO, and yourself will be added automatically)"}
                  </p>
                ) : (
                  <ScrollArea className="h-32 rounded-md border p-2">
                    <div className="space-y-1">
                      {availableUsers.map(user => (
                        <div key={user.id} className="flex items-center space-x-2">
                          <Checkbox
                            id={`crm-project-member-${user.id}`}
                            checked={selectedTeamMembers.includes(user.id)}
                            onCheckedChange={() => handleMemberToggle(user.id)}
                            disabled={isSubmitting}
                          />
                          <Label htmlFor={`crm-project-member-${user.id}`} className="font-normal cursor-pointer">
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
          </ScrollArea>
          <DialogFooter className="pt-4 border-t mt-2">
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || isLoadingUsers || isLoadingGroup || !saraswateGroupId}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create and Link Project
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
