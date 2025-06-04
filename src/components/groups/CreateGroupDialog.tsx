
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { addGroup, getUsers } from "@/lib/mock-data";
import type { Group, User, GroupMemberAccess } from "@/types";
import { Loader2, PlusCircle, Users as UsersIcon } from "lucide-react";

interface CreateGroupDialogProps {
  onGroupCreated: (newGroup: Group) => void;
  currentUser: User;
}

export function CreateGroupDialog({ onGroupCreated, currentUser }: CreateGroupDialogProps) {
  const [open, setOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [description, setDescription] = useState("");
  const [memberAccess, setMemberAccess] = useState<GroupMemberAccess>("all");
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFormDirty, setIsFormDirty] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    async function loadUsersForSelection() {
      if (open && memberAccess === "selected" && currentUser) {
        setIsLoadingUsers(true);
        try {
          let users = await getUsers();
          users = users.filter(user => user.id !== currentUser.id);
          setAvailableUsers(users);
        } catch (error) {
          console.error("Failed to load users for group member selection:", error);
          toast({ title: "Error", description: "Failed to load users for selection.", variant: "destructive" });
          setAvailableUsers([]);
        } finally {
          setIsLoadingUsers(false);
        }
      }
    }
    if (open) {
      setIsFormDirty(false); // Reset dirty state when dialog opens
      loadUsersForSelection();
    }
  }, [open, memberAccess, currentUser, toast]);


  const handleMemberToggle = (userId: string) => {
    setSelectedMemberIds(prev => {
      const newSelected = prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId];
      setIsFormDirty(true);
      return newSelected;
    });
  };

  const handleSubmit = async () => {
    if (!groupName.trim()) {
      toast({ title: "Validation Error", description: "Group name cannot be empty.", variant: "destructive" });
      return;
    }
    if (memberAccess === "selected" && selectedMemberIds.length === 0 && availableUsers.length > 0) {
      toast({ title: "Validation Error", description: "Please select at least one member for 'Selected Users' access or choose a different access type.", variant: "destructive" });
      return;
    }
    if (!currentUser) {
      toast({ title: "Error", description: "User not authenticated.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const newGroup = await addGroup(
        groupName,
        description,
        currentUser.id,
        memberAccess,
        memberAccess === "selected" ? selectedMemberIds : undefined
      );
      onGroupCreated(newGroup);
      toast({ title: "Group Created", description: `Group "${newGroup.name}" has been successfully created.` });
      resetFormAndClose(false); 
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to create group.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const resetFormAndClose = (markDirty = false) => {
    setGroupName("");
    setDescription("");
    setMemberAccess("all");
    setSelectedMemberIds([]);
    setAvailableUsers([]);
    setIsFormDirty(markDirty);
    setOpen(false);
  };

  const handleOpenChange = (isOpenState: boolean) => {
    if (!isOpenState) {
      // If a close is requested (by 'X', Esc, or non-dirty outside click),
      // then reset and close. onInteractOutside handles dirty outside clicks.
      resetFormAndClose();
    } else {
      setOpen(true);
      setIsFormDirty(false); 
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <PlusCircle className="mr-2 h-4 w-4" /> Create Group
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
          <DialogTitle>Create New Group</DialogTitle>
          <DialogDescription>
            Organize your teams and projects by creating a new group. Define who can access this group.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-scroll">
          <div id="create-group-form-fields" className="p-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="groupNameModal">Group Name</Label>
              <Input
                id="groupNameModal"
                value={groupName}
                onChange={(e) => { setGroupName(e.target.value); setIsFormDirty(true); }}
                placeholder="e.g., Marketing Team, Q3 Project"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="groupDescriptionModal">Description (Optional)</Label>
              <Textarea
                id="groupDescriptionModal"
                value={description}
                onChange={(e) => { setDescription(e.target.value); setIsFormDirty(true); }}
                placeholder="A brief description of the group"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label>Member Access</Label>
              <RadioGroup
                value={memberAccess}
                onValueChange={(value: string) => { setMemberAccess(value as GroupMemberAccess); setIsFormDirty(true); }}
                className="flex flex-col sm:flex-row sm:space-x-4 space-y-2 sm:space-y-0"
                disabled={isLoading}
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="all" id="accessAll" />
                  <Label htmlFor="accessAll" className="font-normal">All Users</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="selected" id="accessSelected" />
                  <Label htmlFor="accessSelected" className="font-normal">Selected Users</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="only_me" id="accessOnlyMe" />
                  <Label htmlFor="accessOnlyMe" className="font-normal">Only Me (Creator)</Label>
                </div>
              </RadioGroup>
            </div>

            {memberAccess === "selected" && (
              <div className="space-y-2">
                <Label>Select Members ({selectedMemberIds.length} selected)</Label>
                {isLoadingUsers ? (
                  <div className="flex items-center justify-center h-32 border rounded-md">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : availableUsers.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-32 border rounded-md p-4 text-center">
                    <UsersIcon className="h-8 w-8 text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">No other users available to select.</p>
                    <p className="text-xs text-muted-foreground">(You will be added automatically as the creator)</p>
                  </div>
                ) : (
                  <ScrollArea className="max-h-40 rounded-md border p-3">
                    <div className="space-y-2">
                      {availableUsers.map(user => (
                        <div key={user.id} className="flex items-center space-x-3 p-1.5 hover:bg-muted/50 rounded-md">
                          <Checkbox
                            id={`group-member-checkbox-${user.id}`}
                            checked={selectedMemberIds.includes(user.id)}
                            onCheckedChange={() => handleMemberToggle(user.id)}
                            disabled={isLoading}
                          />
                          <Label htmlFor={`group-member-checkbox-${user.id}`} className="font-normal cursor-pointer flex-grow">
                            {user.name} <span className="text-xs text-muted-foreground">({user.email})</span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="shrink-0 p-6 pt-4 border-t">
          <Button type="button" variant="outline" onClick={() => resetFormAndClose(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isLoading || (memberAccess === "selected" && selectedMemberIds.length === 0 && availableUsers.length > 0 && !isLoadingUsers) }
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Group
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
