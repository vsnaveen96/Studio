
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
import { adminUpdateUser } from "@/lib/mock-data"; // adminUpdateUser is now RTDB backed
import type { User } from "@/types";
import { Loader2 } from "lucide-react";
// No longer need useAuth here, ceoUser will be passed as prop

interface EditUserDialogProps {
  ceoUser: User; // CEO's user object for authorization
  userToEdit: User | null;
  isOpen: boolean;
  onClose: () => void;
  onUserUpdated: (updatedUser: User) => void;
}

export function EditUserDialog({ ceoUser, userToEdit, isOpen, onClose, onUserUpdated }: EditUserDialogProps) {
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (userToEdit) {
      setName(userToEdit.name);
    }
  }, [userToEdit]);

  const handleSubmit = async () => {
    if (!userToEdit || !ceoUser) return;
    if (!name.trim()) {
      toast({ title: "Validation Error", description: "User name cannot be empty.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      // adminUpdateUser now updates RTDB and takes ceoUser for auth check
      const updatedUser = await adminUpdateUser(ceoUser, userToEdit.id, name); 
      if (updatedUser) {
        onUserUpdated(updatedUser);
        toast({ title: "User Updated", description: `${updatedUser.name}'s information has been updated.` });
        onClose();
      } else {
        toast({ title: "Update Failed", description: "Could not update user information.", variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update user.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  if (!userToEdit) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Edit User: {userToEdit.name}</DialogTitle>
          <DialogDescription>
            Modify the user's details below.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="userName" className="text-right">
              Name
            </Label>
            <Input
              id="userName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="col-span-3"
              placeholder="User's full name"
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
