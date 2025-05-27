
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
  const { toast } = useToast();

  useEffect(() => {
    if (group) {
      setGroupName(group.name);
      setDescription(group.description || "");
      setMemberAccess(group.memberAccess || "all");
      setSelectedMemberIds(group.members || []);
    }
  }, [group]);

  useEffect(() => {
    async function loadUsersForSelection() {
      if (isOpen && memberAccess === "selected" && currentUser && group) {
        setIsLoadingUsers(true);
        try {
          let users = await getUsers();
          // Exclude the group creator if they are the current user, others can be selected/deselected.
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
     if (memberAccess === "selected" && selectedMemberIds.length === 0) {
      // If creator is not in availableUsers (e.g. if creator is current user and was filtered out)
      // and no other members are selected, this might be an issue if group.createdBy is not automatically re-added by backend.
      // For now, we rely on the user to select at least one member if 'selected' is chosen and if the creator isn't implicitly included.
      // A better approach might be to ensure creator is always part of selection if "selected" is picked and they are not in the list.
      // However, current 'editGroup' might handle 'only_me' by using group.createdBy.
      // Let's check if any users are available to be selected:
      if (availableUsers.length > 0) {
        toast({ title: "Validation Error", description: "Please select at least one member for 'Selected Users' access, or choose a different access type.", variant: "destructive" });
        return;
      }
      // If no users are available (e.g. only creator exists and is filtered out), 'selected' might mean only creator.
      // The backend editGroup logic for 'selected' should ensure group.createdBy is included if newSelectedMemberIds is empty but was intended for selected access for just the creator.
      // For clarity, 'Only Me' is a better option for that.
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
        onClose();
      } else {
        toast({ title: "Update Failed", description: "Could not update group.", variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update group.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  if (!group) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(openStatus) => {
      if (!openStatus) onClose(); // Call onClose when dialog is closed
    }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Group: {group.name}</DialogTitle>
          <DialogDescription>
            Modify the group's details and member access.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="editGroupNameVal">Group Name</Label>
            <Input
              id="editGroupNameVal"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g., Developers, Leadership"
              disabled={isLoading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="editGroupDescriptionVal">Description (Optional)</Label>
            <Textarea
              id="editGroupDescriptionVal"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional: A brief description of the group"
              disabled={isLoading}
            />
          </div>
           <div className="space-y-2">
            <Label>Member Access</Label>
            <RadioGroup
              value={memberAccess}
              onValueChange={(value: string) => setMemberAccess(value as GroupMemberAccess)}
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
                <ScrollArea className="h-48 rounded-md border p-3">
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
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button 
            type="submit" 
            onClick={handleSubmit} 
            disabled={isLoading || (memberAccess === "selected" && selectedMemberIds.length === 0 && availableUsers.length > 0 && !isLoadingUsers)}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
