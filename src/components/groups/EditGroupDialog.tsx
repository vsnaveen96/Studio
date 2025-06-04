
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { editGroup as editGroupData, getUsers } from "@/lib/mock-data";
import type { Group, User, GroupMemberAccess } from "@/types";
import { Loader2, Users as UsersIcon } from "lucide-react";

interface EditGroupDialogProps {
  group: Group | null;
  isOpen: boolean;
  onClose: () => void;
  onGroupUpdated: (updatedGroup: Group) => void;
  currentUser: User | null;
}

export function EditGroupDialog({ group, isOpen, onClose, onGroupUpdated, currentUser }: EditGroupDialogProps) {
  const [groupName, setGroupName] = useState("");
  const [description, setDescription] = useState("");
  const [memberAccess, setMemberAccess] = useState<GroupMemberAccess>("all");
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFormDirty, setIsFormDirty] = useState(false); // For dirty check
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && group) { // Reset dirty state when dialog opens or group data changes
      setGroupName(group.name);
      setDescription(group.description || "");
      setMemberAccess(group.memberAccess || "all");
      setSelectedMemberIds(group.members || []);
      setIsFormDirty(false);
    }
  }, [isOpen, group]);

  useEffect(() => {
    async function loadUsersForSelection() {
      if (isOpen && memberAccess === "selected" && currentUser && group) {
        setIsLoadingUsers(true);
        try {
          let users = await getUsers();
          users = users.filter(user => user.id !== group.createdBy);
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
    loadUsersForSelection();
  }, [isOpen, memberAccess, currentUser, group, toast]);

  const handleMemberToggle = (userId: string) => {
    setSelectedMemberIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
    setIsFormDirty(true);
  };

  const handleInputChange = (setter: React.Dispatch<React.SetStateAction<any>>, value: any) => {
    setter(value);
    setIsFormDirty(true);
  };

  const handleSubmit = async () => {
    if (!group || !currentUser) {
      toast({ title: "Error", description: "User or group data missing.", variant: "destructive" });
      return;
    }
    if (!groupName.trim()) {
      toast({ title: "Validation Error", description: "Group name cannot be empty.", variant: "destructive" });
      return;
    }
     if (memberAccess === "selected" && selectedMemberIds.length === 0 && availableUsers.length > 0) {
        toast({ title: "Validation Error", description: "Please select at least one member for 'Selected Users' access, or choose a different access type.", variant: "destructive" });
        return;
    }

    setIsLoading(true);
    try {
      const updatedGroup = await editGroupData(
        currentUser,
        group.id,
        groupName,
        description,
        memberAccess,
        memberAccess === "selected" ? selectedMemberIds : undefined
      );
      if (updatedGroup) {
        onGroupUpdated(updatedGroup);
        toast({ title: "Group Updated", description: `Group "${updatedGroup.name}" has been successfully updated.` });
        closeAndResetDialog(false); // Pass false as form is no longer dirty
      } else {
        toast({ title: "Update Failed", description: "Could not update group.", variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update group.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const closeAndResetDialog = (markDirty = false) => {
    setIsFormDirty(markDirty);
    onClose();
    // State reset is handled by useEffect on isOpen and group change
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

  if (!group) return null;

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
          <DialogTitle>Edit Group: {group.name}</DialogTitle>
          <DialogDescription>
            Modify the group's details and member access.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-scroll">
          <div id="edit-group-form-fields" className="p-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="editGroupNameVal">Group Name</Label>
              <Input
                id="editGroupNameVal"
                value={groupName}
                onChange={(e) => handleInputChange(setGroupName, e.target.value)}
                placeholder="e.g., Developers, Leadership"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editGroupDescriptionVal">Description (Optional)</Label>
              <Textarea
                id="editGroupDescriptionVal"
                value={description}
                onChange={(e) => handleInputChange(setDescription, e.target.value)}
                placeholder="Optional: A brief description of the group"
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label>Member Access</Label>
              <RadioGroup
                value={memberAccess}
                onValueChange={(value: string) => handleInputChange(setMemberAccess, value as GroupMemberAccess)}
                className="flex flex-col sm:flex-row sm:space-x-4 space-y-2 sm:space-y-0"
                disabled={isLoading}
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="all" id="editAccessAll" />
                  <Label htmlFor="editAccessAll" className="font-normal">All Users</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="selected" id="editAccessSelected" />
                  <Label htmlFor="editAccessSelected" className="font-normal">Selected Users</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="only_me" id="editAccessOnlyMe" />
                  <Label htmlFor="editAccessOnlyMe" className="font-normal">Only Me (Creator)</Label>
                </div>
              </RadioGroup>
            </div>

            {memberAccess === "selected" && (
              <div className="space-y-2">
                <Label>Select Members ({selectedMemberIds.filter(id => id !== group.createdBy).length} selected, creator auto-included)</Label>
                {isLoadingUsers ? (
                  <div className="flex items-center justify-center h-32 border rounded-md">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : availableUsers.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-32 border rounded-md p-4 text-center">
                      <UsersIcon className="h-8 w-8 text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">No other users available to select.</p>
                      <p className="text-xs text-muted-foreground">(Group creator is automatically included if not listed)</p>
                  </div>
                ) : (
                  <ScrollArea className="max-h-40 rounded-md border p-3">
                    <div className="space-y-2">
                      {availableUsers.map(user => (
                        <div key={user.id} className="flex items-center space-x-3 p-1.5 hover:bg-muted/50 rounded-md">
                          <Checkbox
                            id={`edit-group-member-checkbox-${user.id}`}
                            checked={selectedMemberIds.includes(user.id)}
                            onCheckedChange={() => handleMemberToggle(user.id)}
                            disabled={isLoading}
                          />
                          <Label htmlFor={`edit-group-member-checkbox-${user.id}`} className="font-normal cursor-pointer flex-grow">
                            {user.name} <span className="text-xs text-muted-foreground">({user.email})</span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  Note: The group creator ({currentUser?.id === group.createdBy ? "You" : "original creator"}) will always have access if "Selected Users" or "Only Me" is chosen.
                </p>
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
            disabled={isLoading || (memberAccess === "selected" && selectedMemberIds.length === 0 && availableUsers.length > 0 && !isLoadingUsers) || !isFormDirty }
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

    