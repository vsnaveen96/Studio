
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
import { addProject, getUsers, getLeads, updateLead } from "@/lib/mock-data";
import type { Project, Group, User, Lead, UserRole } from "@/types";
import { Loader2, PlusCircle, CalendarIcon } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { SARASWATE_PROJECTS_GROUP_NAME } from "@/lib/mock-data";

const CEO_EMAIL = "ceo@saraswate.com";

interface CreateProjectDialogProps {
  group: Group;
  onProjectCreated: (newProject: Project) => void;
  currentUser: User;
}

export function CreateProjectDialog({ group, onProjectCreated, currentUser }: CreateProjectDialogProps) {
  const [open, setOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [teamMembers, setTeamMembers] = useState<string[]>([]);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const { toast } = useToast();

  const [availableLeads, setAvailableLeads] = useState<Lead[]>([]);
  const [isLoadingLeads, setIsLoadingLeads] = useState(false);
  const [selectedLeadIdForLinking, setSelectedLeadIdForLinking] = useState<string | undefined>(undefined);
  
  const [isFormDirty, setIsFormDirty] = useState(false);

  const showLinkToCrmOption = group.name === SARASWATE_PROJECTS_GROUP_NAME;
  const canCurrentUserAccessCrmData = currentUser && (currentUser.email === CEO_EMAIL || currentUser.roles?.includes('CRM Manager' as UserRole));

  useEffect(() => {
    async function loadInitialData() {
      if (open && currentUser) {
        setIsFormDirty(false);
        setIsLoadingUsers(true);
        try {
          let users = await getUsers();
          if (currentUser.roles?.includes('CTO' as UserRole)) {
            users = users.filter(user => user.roles?.includes('Developer' as UserRole) || user.id === currentUser.id);
          }
          setAvailableUsers(users);
        } catch (error) {
          console.error("Failed to load users:", error);
          toast({ title: "Error", description: "Failed to load users for assignment.", variant: "destructive" });
          setAvailableUsers([]);
        } finally {
          setIsLoadingUsers(false);
        }

        if (showLinkToCrmOption && canCurrentUserAccessCrmData) {
          setIsLoadingLeads(true);
          try {
            const allLeads = await getLeads();
            const customerLeads = allLeads.filter(lead => lead.status === 'Customer');
            setAvailableLeads(customerLeads);
          } catch (error) {
            console.error("Failed to load CRM leads:", error);
            toast({ title: "Error", description: "Failed to load CRM contacts for linking.", variant: "destructive" });
            setAvailableLeads([]);
          } finally {
            setIsLoadingLeads(false);
          }
        } else if (showLinkToCrmOption && !canCurrentUserAccessCrmData) {
            setAvailableLeads([]);
            setIsLoadingLeads(false);
        }
      }
    }
    if (open) {
      loadInitialData();
    }
  }, [open, currentUser, toast, showLinkToCrmOption, group.name, canCurrentUserAccessCrmData]);

  const handleInputChange = (setter: React.Dispatch<React.SetStateAction<any>>, value: any) => {
    setter(value);
    setIsFormDirty(true);
  };

  const handleMemberToggle = (userId: string) => {
    setTeamMembers(prev => {
      const newSelected = prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId];
      setIsFormDirty(true);
      return newSelected;
    });
  };
  
  const handleLeadSelectionChange = (value: string) => {
    setSelectedLeadIdForLinking(value);
    setIsFormDirty(true);
  };

  const handleDueDateSelect = (date: Date | undefined) => {
    setDueDate(date);
    setIsDatePickerOpen(false);
    setIsFormDirty(true);
  };


  const internalResetAndClose = (markDirty = false) => {
    setProjectName("");
    setDescription("");
    setDueDate(undefined);
    setIsDatePickerOpen(false);
    setTeamMembers([]);
    setSelectedLeadIdForLinking(undefined);
    setAvailableLeads([]);
    setAvailableUsers([]);
    setIsFormDirty(markDirty);
    setOpen(false);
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
        currentUser.roles,
        dueDate ? dueDate.toISOString() : null
      );
      onProjectCreated(newProject);
      toast({ title: "Project Created", description: `Project "${newProject.name}" has been successfully created in ${group.name}.` });

      if (showLinkToCrmOption && canCurrentUserAccessCrmData && selectedLeadIdForLinking && selectedLeadIdForLinking !== "none_crm_link" && newProject.id) {
        const leadToUpdate = availableLeads.find(lead => lead.id === selectedLeadIdForLinking);
        if (leadToUpdate) {
          const updatedProjectIds = Array.from(new Set([...(leadToUpdate.projectIds || []), newProject.id]));
          await updateLead(selectedLeadIdForLinking, { projectIds: updatedProjectIds }, currentUser.id);
          toast({ title: "Project Linked", description: `Project "${newProject.name}" linked to CRM contact "${leadToUpdate.clientName}".` });
        }
      }

      internalResetAndClose(false);
    } catch (error:any) {
      toast({ title: "Error", description: error.message || "Failed to create project.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleOpenChange = (isOpenState: boolean) => {
    if (!isOpenState) {
      internalResetAndClose();
    } else {
      setOpen(true); 
      setIsFormDirty(false); 
    }
  };


  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="default" size="sm">
          <PlusCircle className="mr-2 h-4 w-4" /> Add Project
        </Button>
      </DialogTrigger>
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
          <DialogTitle>Create New Project in {group.name}</DialogTitle>
          <DialogDescription>
            Add a new project to this group to start organizing tasks.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-scroll">
          <div className="p-6 space-y-4">
            <form onSubmit={(e) => { e.preventDefault(); handleSubmit();}} id="create-project-form-fields" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="projectNameDialogCreateInGroup">Project Name</Label>
                <Input
                  id="projectNameDialogCreateInGroup"
                  value={projectName}
                  onChange={(e) => handleInputChange(setProjectName, e.target.value)}
                  placeholder="e.g., Q3 Marketing Campaign"
                  disabled={isLoading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="projectDescriptionDialogCreateInGroup">Description (Optional)</Label>
                <Textarea
                  id="projectDescriptionDialogCreateInGroup"
                  value={description}
                  onChange={(e) => handleInputChange(setDescription, e.target.value)}
                  placeholder="A brief overview of the project"
                  disabled={isLoading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="projectDueDateDialogCreateInGroup">Due Date (Optional)</Label>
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
              <div className="space-y-2">
                <Label>Assign Team Members (Optional)</Label>
                {isLoadingUsers ? (
                  <div className="flex items-center justify-center h-20">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  </div>
                ) : availableUsers.length === 0 ? (
                    <p className="text-sm text-muted-foreground italic p-2 border rounded-md">
                      {currentUser?.roles?.includes('CTO' as UserRole) ? "No 'Developer' role users available for assignment." : "No users available for assignment."}
                      {(currentUser?.roles?.includes('CTO' as UserRole)) && " (CEO, CGO, and yourself will be added automatically)"}
                    </p>
                ) : (
                  <ScrollArea className="max-h-40 rounded-md border p-2">
                    <div className="space-y-2">
                    {availableUsers.map(user => (
                        <div key={user.id} className="flex items-center space-x-2">
                          <Checkbox
                            id={`user-assign-create-ingroup-${user.id}`}
                            checked={teamMembers.includes(user.id)}
                            onCheckedChange={() => handleMemberToggle(user.id)}
                            disabled={isLoading}
                          />
                          <Label htmlFor={`user-assign-create-ingroup-${user.id}`} className="font-normal cursor-pointer">
                            {user.name} ({user.email}) {user.roles && user.roles.length > 0 && `[${user.roles.join(', ')}]`}
                          </Label>
                        </div>
                    ))}
                    </div>
                  </ScrollArea>
                )}
                {(currentUser?.roles?.includes('CTO' as UserRole)) && (
                    <p className="text-xs text-muted-foreground">
                        Note: CEO, CGO, and yourself (CTO) will be automatically added to this project.
                    </p>
                )}
              </div>

              {showLinkToCrmOption && canCurrentUserAccessCrmData && (
                <div className="space-y-2">
                  <Label htmlFor="linkToCrmContact">Link to CRM Customer (Optional)</Label>
                  {isLoadingLeads ? (
                    <div className="flex items-center justify-center h-10 rounded-md border border-input">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <Select
                      value={selectedLeadIdForLinking}
                      onValueChange={handleLeadSelectionChange}
                      disabled={isLoading || availableLeads.length === 0}
                    >
                      <SelectTrigger id="linkToCrmContact">
                        <SelectValue placeholder={availableLeads.length > 0 ? "Select a customer to link" : "No customers available"} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none_crm_link">Do not link</SelectItem>
                        {availableLeads.map(lead => (
                          <SelectItem key={lead.id} value={lead.id}>
                            {lead.clientName} {lead.companyName ? `(${lead.companyName})` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {availableLeads.length === 0 && !isLoadingLeads && (
                    <p className="text-xs text-muted-foreground italic mt-1">Only leads with status 'Customer' are shown here.</p>
                  )}
                </div>
              )}
            </form>
          </div>
        </div>
        <DialogFooter className="shrink-0 p-6 pt-4 border-t">
          <Button type="button" variant="outline" onClick={() => internalResetAndClose(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-project-form-fields"
            disabled={isLoading || isLoadingUsers || (showLinkToCrmOption && canCurrentUserAccessCrmData && isLoadingLeads) }
          >
            {(isLoading || isLoadingUsers || (showLinkToCrmOption && canCurrentUserAccessCrmData && isLoadingLeads)) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Project
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

