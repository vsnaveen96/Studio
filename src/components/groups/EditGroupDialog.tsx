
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
import { editGroup as editGroupData } from "@/lib/mock-data"; 
import type { Group, User } from "@/types";
import { Loader2 } from "lucide-react";

interface EditGroupDialogProps {
  group: Group | null;
  isOpen: boolean;
  onClose: () => void;
  onGroupUpdated: (updatedGroup: Group) => void;
  currentUser: User | null; // For CEO authorization
}

export function EditGroupDialog({ group, isOpen, onClose, onGroupUpdated, currentUser }: EditGroupDialogProps) {
  const [groupName, setGroupName] = useState("");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (group) {
      setGroupName(group.name);
      setDescription(group.description || "");
    }
  }, [group]);

  const handleSubmit = async () => {
    if (!group || !currentUser) {
      toast({ title: "Error", description: "User or group data missing.", variant: "destructive" });
      return;
    }
    if (!groupName.trim()) {
      toast({ title: "Validation Error", description: "Group name cannot be empty.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const updatedGroup = await editGroupData(currentUser, group.id, groupName, description);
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
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Edit Group: {group.name}</DialogTitle>
          <DialogDescription>
            Modify the group's details below.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="editGroupName" className="text-right">
              Name
            </Label>
            <Input
              id="editGroupName"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="col-span-3"
              placeholder="e.g., Developers, Leadership"
            />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="editGroupDescription" className="text-right">
              Description
            </Label>
            <Textarea
              id="editGroupDescription"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="col-span-3"
              placeholder="Optional: A brief description of the group"
            />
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
