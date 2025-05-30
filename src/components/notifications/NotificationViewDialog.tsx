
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

interface NotificationViewDialogProps {
  isOpen: boolean;
  onClose: () => void;
  notification: UserNotification | null;
}

export function NotificationViewDialog({ isOpen, onClose, notification }: NotificationViewDialogProps) {
  if (!notification) {
    return null;
  }

  let messageToShow = notification.messageSnippet;
  if (notification.type === 'announcement' && notification.fullMessage) {
    messageToShow = notification.fullMessage;
  } else if ((notification.type === 'task_comment_mention' || notification.type === 'lead_comment_mention') && notification.commentText) {
    messageToShow = notification.commentText;
  }


  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{notification.title || "Notification Details"}</DialogTitle>
        </DialogHeader>
        <ScrollArea className="flex-grow pr-6 -mr-6"> 
          <div className="whitespace-pre-wrap py-4 break-words">
            {notification.mentionedBy && (
              <p className="text-sm text-muted-foreground mb-2">
                Mentioned by: <span className="font-medium">{notification.mentionedBy}</span>
              </p>
            )}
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
