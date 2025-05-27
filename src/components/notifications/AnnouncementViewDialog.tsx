
"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription, // For potential future use
  DialogClose, // For a manual close button if needed outside header X
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { UserNotification } from "@/types";
import { Button } from "@/components/ui/button";

interface AnnouncementViewDialogProps {
  isOpen: boolean;
  onClose: () => void;
  announcement: UserNotification | null;
}

export function AnnouncementViewDialog({ isOpen, onClose, announcement }: AnnouncementViewDialogProps) {
  if (!announcement) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{announcement.title || "Announcement Details"}</DialogTitle>
        </DialogHeader>
        <ScrollArea className="flex-grow pr-6 -mr-6"> {/* Negative margin to compensate for scrollbar */}
          <div className="whitespace-pre-wrap py-4 break-words">
            {announcement.fullMessage || "No message content."}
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
