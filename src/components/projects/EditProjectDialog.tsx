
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
import type { Project, User, UserRole } from "@/types";
import { Loader2, User as UserIconLucide, Settings, CalendarIcon } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { docCategoriesConfig } from "@/config/documentCategories"; 
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";


const CEO_EMAIL = "ceo@saraswate.com";
const ASSIGNABLE_ROLES_FOR_DOCS: UserRole[] = ['CGO', 'CTO', 'Developer', 'CRM Manager'];


interface EditProjectDialogProps {
  project: Project | null;
  isOpen: boolean;
  onClose: () => void;
  onProjectUpdated: (updatedProject: Project) => void;
  currentUser: User | null;
}

export function EditProjectDialog({ project, isOpen, onClose, onProjectUpdated, currentUser }: EditProjectDialogProps) {
  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState<Date | undefined | null>(undefined);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [teamMembers, setTeamMembers] = useState<string[]>([]);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [docCategoryAccess, setDocCategoryAccess] = useState<Record<string, UserRole[]>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isFormDirty, setIsFormDirty] = useState(false); // For dirty check
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && project) { // Reset dirty state when dialog opens or project data changes
      setProjectName(project.name);
      setDescription(project.description || "");
      setTeamMembers(project.members || []);
      setDocCategoryAccess(project.docCategoryAccess || {});
      setDueDate(project.dueDate ? parseISO(project.dueDate) : null);
      setIsFormDirty(false);
    }
  }, [isOpen, project]);

  useEffect(() => {
    async function loadUsers() {
      if (isOpen && currentUser) {
        setIsLoadingUsers(true);
        try {
          let users = await getUsers();
           if (currentUser.roles?.includes('CTO') && project?.createdBy === currentUser.id) {
             users = users.filter(user =>
                user.roles?.includes('Developer') ||
                user.id === currentUser.id ||
                project?.members.includes(user.id)
             );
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
  }, [isOpen, toast, currentUser, project]);


  const handleMemberToggle = (userId: string) => {
    setTeamMembers(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
    setIsFormDirty(true);
  };

  const handleDocAccessToggle = (categoryId: string, role: UserRole) => {
    setDocCategoryAccess(prev => {
      const currentRolesForCategory = prev[categoryId] || [];
      const newRolesForCategory = currentRolesForCategory.includes(role)
        ? currentRolesForCategory.filter(r => r !== role)
        : [...currentRolesForCategory, role];
      return { ...prev, [categoryId]: newRolesForCategory };
    });
    setIsFormDirty(true);
  };
  
  const handleInputChange = (setter: React.Dispatch<React.SetStateAction<any>>, value: any) => {
    setter(value);
    setIsFormDirty(true);
  };
  
  const handleDueDateSelect = (date: Date | undefined | null) => {
    setDueDate(date);
    setIsDatePickerOpen(false);
    setIsFormDirty(true);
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
      const updatedProject = await editProjectData(
        currentUser,
        project.id,
        projectName,
        description,
        teamMembers,
        project.columns,
        docCategoryAccess,
        dueDate ? dueDate.toISOString() : null,
        project.phases 
      );
      if (updatedProject) {
        onProjectUpdated(updatedProject);
        toast({ title: "Project Updated", description: `Project "${updatedProject.name}" has been successfully updated.` });
        closeAndResetDialog(false); // Pass false as form is no longer dirty
      } else {
        toast({ title: "Update Failed", description: "Could not update project.", variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update project.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const closeAndResetDialog = (markDirty = false) => {
    setIsDatePickerOpen(false);
    setIsFormDirty(markDirty);
    onClose();
    // State reset is handled by useEffect on isOpen and project change
  };
  
  const handleOpenChange = (openStatus: boolean) => {
    if (!openStatus) {
      if (isFormDirty && !isLoading) {
        // onInteractOutside will handle toast
      } else {
        closeAndResetDialog();
      }
    }
  };


  if (!project) return null;

  const canCurrentUserEditMembers = currentUser?.email === CEO_EMAIL ||
                                   (currentUser?.roles?.includes('CTO') && project?.createdBy === currentUser.id);
  const isCEO = currentUser?.email === CEO_EMAIL;

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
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
          <DialogTitle>Edit Project: {project.name}</DialogTitle>
          <DialogDescription>
            Modify the project's details below.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-scroll">
          <div className="p-6 space-y-6">
            <div className="space-y-2">
              <Label htmlFor="editProjectNameDialog">Project Name</Label>
              <Input
                id="editProjectNameDialog"
                value={projectName}
                onChange={(e) => handleInputChange(setProjectName, e.target.value)}
                placeholder="e.g., Q3 Marketing Campaign"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editProjectDescriptionDialog">Description (Optional)</Label>
              <Textarea
                id="editProjectDescriptionDialog"
                value={description}
                onChange={(e) => handleInputChange(setDescription, e.target.value)}
                placeholder="A brief overview of the project"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editProjectDueDateDialog">Due Date (Optional)</Label>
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
                    selected={dueDate || undefined}
                    onSelect={(date) => handleDueDateSelect(date || null)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label>Assign Team Members</Label>
              {isLoadingUsers ? (
                <div className="flex items-center justify-center h-20">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : availableUsers.length === 0 ? (
                  <p className="text-sm text-muted-foreground italic p-2 border rounded-md">No users available for assignment.</p>
              ) : (
              <ScrollArea className="max-h-32 rounded-md border p-2">
                <div className="space-y-2">
                  {availableUsers.map(user => {
                    const isUserCEO = user.email === CEO_EMAIL;
                    const userIsCGO = user.roles?.includes('CGO');
                    let isUnselectableByCTO = false;

                    if (currentUser?.roles?.includes('CTO') && project?.createdBy === currentUser.id) {
                       if (isUserCEO || userIsCGO) {
                          isUnselectableByCTO = project.members?.includes(user.id) || false;
                       }
                    }
                    return (
                      <div key={user.id} className="flex items-center space-x-2">
                        <Checkbox
                          id={`edit-user-assign-${user.id}`}
                          checked={teamMembers.includes(user.id)}
                          onCheckedChange={() => handleMemberToggle(user.id)}
                          disabled={isLoading || !canCurrentUserEditMembers || isUnselectableByCTO}
                        />
                        <Label htmlFor={`edit-user-assign-${user.id}`} className="font-normal cursor-pointer">
                          {user.name} ({user.email}) {user.roles && user.roles.length > 0 && `[${user.roles.join(', ')}]`}
                          {isUnselectableByCTO && <span className="text-xs text-muted-foreground"> (Auto-assigned)</span>}
                        </Label>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
              )}
               {(currentUser?.roles?.includes('CTO') && project?.createdBy === currentUser.id) && (
                  <p className="text-xs text-muted-foreground">
                      Note: CEO and CGO (if originally auto-assigned) cannot be removed by CTO.
                  </p>
              )}
            </div>

            {isCEO && (
              <div className="space-y-4 border-t pt-4 mt-4">
                <h3 className="text-md font-semibold flex items-center">
                  <Settings className="mr-2 h-5 w-5 text-primary" />
                  Document Category Access
                </h3>
                <p className="text-xs text-muted-foreground">
                  Configure which roles can view specific document categories for this project. "Invoices" are always CEO-only.
                </p>
                {docCategoriesConfig.filter(cat => cat.id !== 'invoices').map(category => (
                  <div key={category.id} className="space-y-1.5 p-2 border rounded-md">
                    <Label className="font-medium text-sm">{category.title}</Label>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                      {ASSIGNABLE_ROLES_FOR_DOCS.map(role => (
                        <div key={role} className="flex items-center space-x-2">
                          <Checkbox
                            id={`doc-access-${project.id}-${category.id}-${role}`}
                            checked={(docCategoryAccess[category.id] || []).includes(role)}
                            onCheckedChange={() => handleDocAccessToggle(category.id, role)}
                            disabled={isLoading}
                          />
                          <Label
                            htmlFor={`doc-access-${project.id}-${category.id}-${role}`}
                            className="text-xs font-normal cursor-pointer"
                          >
                            {role}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <DialogFooter className="shrink-0 p-6 pt-4 border-t">
          <Button type="button" variant="outline" onClick={() => closeAndResetDialog(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isLoading || !isFormDirty}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

    