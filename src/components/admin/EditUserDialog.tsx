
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
import { useToast } from "@/hooks/use-toast";
import { adminUpdateUser } from "@/lib/mock-data";
import type { User } from "@/types";
import { Loader2 } from "lucide-react";

interface EditUserDialogProps {
  ceoUser: User;
  userToEdit: User | null;
  isOpen: boolean;
  onClose: () => void;
  onUserUpdated: (updatedUser: User) => void;
}

export function EditUserDialog({ ceoUser, userToEdit, isOpen, onClose, onUserUpdated }: EditUserDialogProps) {
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isFormDirty, setIsFormDirty] = useState(false); // For dirty check
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && userToEdit) { // Reset dirty state when dialog opens or user data changes
      setName(userToEdit.name);
      setIsFormDirty(false);
    }
  }, [isOpen, userToEdit]);

  const handleNameChange = (newName: string) => {
    setName(newName);
    setIsFormDirty(true);
  };

  const handleSubmit = async () => {
    if (!userToEdit || !ceoUser) return;
    if (!name.trim()) {
      toast({ title: "Validation Error", description: "User name cannot be empty.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const updatedUser = await adminUpdateUser(ceoUser, userToEdit.id, name);
      if (updatedUser) {
        onUserUpdated(updatedUser);
        toast({ title: "User Updated", description: `${updatedUser.name}'s information has been updated.` });
        closeAndResetDialog(false); // Pass false as form is no longer dirty
      } else {
        toast({ title: "Update Failed", description: "Could not update user information.", variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update user.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const closeAndResetDialog = (markDirty = false) => {
    setIsFormDirty(markDirty);
    onClose();
    // State reset is handled by useEffect on isOpen and userToEdit change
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

  if (!userToEdit) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent 
        className="flex flex-col max-h-[85vh] p-0 sm:max-w-[425px]"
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
          <DialogTitle>Edit User: {userToEdit.name}</DialogTitle>
          <DialogDescription>
            Modify the user's details below.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-scroll">
            <div className="p-6 space-y-4">
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="userName" className="text-right">
                    Name
                    </Label>
                    <Input
                    id="userName"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="col-span-3"
                    placeholder="User's full name"
                    disabled={isLoading}
                    />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="userEmail" className="text-right">
                    Email
                    </Label>
                    <Input
                    id="userEmail"
                    value={userToEdit.email}
                    className="col-span-3"
                    disabled
                    />
                </div>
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

    