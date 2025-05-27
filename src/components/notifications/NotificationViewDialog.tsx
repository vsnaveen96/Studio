
"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription, 
  DialogClose, 
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { UserNotification } from "@/types";
import { Button } from "@/components/ui/button";

interface NotificationViewDialogProps { // Renamed interface
  isOpen: boolean;
  onClose: () => void;
  notification: UserNotification | null; // Renamed prop
}

export function NotificationViewDialog({ isOpen, onClose, notification }: NotificationViewDialogProps) { // Renamed component and props
  if (!notification) {
    return null;
  }

  // Use fullMessage for announcements, otherwise use messageSnippet
  const messageToShow = notification.type === 'announcement' && notification.fullMessage 
                        ? notification.fullMessage 
                        : notification.messageSnippet;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{notification.title || "Notification Details"}</DialogTitle>
        </DialogHeader>
        <ScrollArea className="flex-grow pr-6 -mr-6"> 
          <div className="whitespace-pre-wrap py-4 break-words">
            {messageToShow || "No message content."}
          </div>
        </ScrollArea>
        <div className="pt-4 border-t">
          <Button variant="outline" onClick={onClose} className="w-full">
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
