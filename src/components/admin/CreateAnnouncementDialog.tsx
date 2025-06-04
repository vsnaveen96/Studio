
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { getUsers, addAnnouncement } from "@/lib/mock-data";
import type { User } from "@/types";
import { Loader2, Users as UsersIcon, Send, Megaphone } from "lucide-react";

interface CreateAnnouncementDialogProps {
  isOpen: boolean;
  onClose: () => void;
  ceoUser: User;
}

type TargetType = "all" | "selected";

export function CreateAnnouncementDialog({ isOpen, onClose, ceoUser }: CreateAnnouncementDialogProps) {
  const [message, setMessage] = useState("");
  const [targetType, setTargetType] = useState<TargetType>("all");
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isFormDirty, setIsFormDirty] = useState(false); // For dirty check
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen) {
      setIsFormDirty(false); // Reset dirty state on open
      if (targetType === "selected") {
        setIsLoadingUsers(true);
        getUsers()
          .then(users => {
            setAvailableUsers(users); 
          })
          .catch(err => {
            toast({ title: "Error loading users", description: "Could not fetch users for selection.", variant: "destructive" });
            console.error("Failed to load users for announcement dialog:", err);
            setAvailableUsers([]);
          })
          .finally(() => setIsLoadingUsers(false));
      } else {
        setSelectedUserIds([]);
        setAvailableUsers([]);
      }
    }
  }, [isOpen, targetType, toast]);


  const handleUserSelection = (userId: string) => {
    setSelectedUserIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
    setIsFormDirty(true);
  };

  const handleSubmit = async () => {
    if (!message.trim()) {
      toast({ title: "Validation Error", description: "Announcement message cannot be empty.", variant: "destructive" });
      return;
    }
    if (targetType === "selected" && selectedUserIds.length === 0 && availableUsers.length > 0) {
      toast({ title: "Validation Error", description: "Please select at least one user for a targeted announcement.", variant: "destructive" });
      return;
    }

    setIsSending(true);
    try {
      await addAnnouncement(ceoUser, message.trim(), targetType, selectedUserIds);
      toast({ title: "Announcement Sent", description: "Your announcement has been dispatched." });
      closeAndResetDialog(false); // Pass false as form is no longer dirty
    } catch (error: any) {
      toast({ title: "Failed to Send", description: error.message || "Could not send announcement.", variant: "destructive" });
    } finally {
      setIsSending(false);
    }
  };

  const closeAndResetDialog = (markDirty = false) => {
    if (isSending) return;
    setMessage("");
    setTargetType("all");
    setSelectedUserIds([]);
    setAvailableUsers([]);
    setIsFormDirty(markDirty);
    onClose();
  };

  const handleOpenChange = (openStatus: boolean) => {
    if (!openStatus) {
      if (isFormDirty && !isSending) {
        // onInteractOutside handles the toast
      } else {
        closeAndResetDialog();
      }
    }
  };


  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent 
        className="flex flex-col max-h-[85vh] p-0 sm:max-w-lg"
        onInteractOutside={(event) => {
          if (isFormDirty && !isSending) {
            event.preventDefault();
            toast({
              title: "Unsaved Changes",
              description: "Please save or cancel your changes before closing.",
            });
          }
        }}
      >
        <DialogHeader className="shrink-0 p-6 pb-4 border-b">
          <DialogTitle className="flex items-center">
            <Megaphone className="mr-2 h-5 w-5 text-primary" /> Create Announcement
          </DialogTitle>
          <DialogDescription>
            Compose and send an announcement to users.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-scroll">
          <div className="p-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="announcementMessage">Message</Label>
              <Textarea
                id="announcementMessage"
                value={message}
                onChange={(e) => { setMessage(e.target.value); setIsFormDirty(true); }}
                placeholder="Type your announcement here..."
                rows={5}
                disabled={isSending}
                className="min-h-[120px]"
              />
            </div>
            <div className="space-y-2">
              <Label>Target Audience</Label>
              <RadioGroup
                value={targetType}
                onValueChange={(value: string) => {
                  setTargetType(value as TargetType);
                  setIsFormDirty(true);
                }}
                className="flex space-x-4"
                disabled={isSending}
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="all" id="targetAll" />
                  <Label htmlFor="targetAll" className="font-normal">All Users (including self if CEO)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="selected" id="targetSelected" />
                  <Label htmlFor="targetSelected" className="font-normal">Select Users</Label>
                </div>
              </RadioGroup>
            </div>

            {targetType === "selected" && (
              <div className="space-y-2">
                <Label>Select Users ({selectedUserIds.length} selected)</Label>
                {isLoadingUsers ? (
                  <div className="flex items-center justify-center h-32 border rounded-md">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : availableUsers.length === 0 ? (
                  <div className="flex items-center justify-center h-32 border rounded-md">
                      <p className="text-sm text-muted-foreground">No users available to select.</p>
                  </div>
                ) : (
                  <ScrollArea className="max-h-60 rounded-md border p-3">
                    <div className="space-y-2">
                      {availableUsers.map(user => (
                        <div key={user.id} className="flex items-center space-x-3 p-1.5 hover:bg-muted/50 rounded-md">
                          <Checkbox
                            id={`user-checkbox-${user.id}`}
                            checked={selectedUserIds.includes(user.id)}
                            onCheckedChange={() => handleUserSelection(user.id)}
                            disabled={isSending}
                          />
                          <Label htmlFor={`user-checkbox-${user.id}`} className="font-normal cursor-pointer flex-grow">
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
          <Button type="button" variant="outline" onClick={() => closeAndResetDialog(false)} disabled={isSending}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isSending || !message.trim() || (targetType === 'selected' && selectedUserIds.length === 0 && availableUsers.length > 0) }
          >
            {isSending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Send className="mr-2 h-4 w-4" />
            )}
            Send Announcement
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

    