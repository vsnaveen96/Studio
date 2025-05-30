
"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { addTaskComment } from "@/lib/mock-data";
import type { TaskComment, EnrichedTask, User } from "@/types";
import { Loader2, Send, UserCircle } from "lucide-react";
import { format } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, off, query, orderByChild, type Unsubscribe } from "firebase/database";

interface TaskCommentsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  task: EnrichedTask | null;
  currentUser: User | null;
}

export function TaskCommentsDialog({ isOpen, onClose, task, currentUser }: TaskCommentsDialogProps) {
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [newCommentText, setNewCommentText] = useState("");
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isAddingComment, setIsAddingComment] = useState(false);
  const { toast } = useToast();
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const commentsListenerUnsubscribeRef = useRef<Unsubscribe | null>(null);


  useEffect(() => {
    if (!isOpen || !task) {
      setComments([]);
      if (commentsListenerUnsubscribeRef.current) {
        commentsListenerUnsubscribeRef.current();
        commentsListenerUnsubscribeRef.current = null;
      }
      return;
    }

    setIsLoadingComments(true);
    const commentsQuery = query(dbRef(db, `task_comments/${task.id}`), orderByChild('timestamp'));

    commentsListenerUnsubscribeRef.current = onValue(commentsQuery, (snapshot) => {
      if (snapshot.exists()) {
        const commentsData = snapshot.val();
        const fetchedComments: TaskComment[] = Object.keys(commentsData).map(key => ({
          id: key,
          ...commentsData[key]
        } as TaskComment));
        setComments(fetchedComments);
      } else {
        setComments([]);
      }
      setIsLoadingComments(false);
    }, (error: any) => {
      console.error("Error fetching comments with listener:", error);
      if (error.code === 'PERMISSION_DENIED') {
        toast({
          title: "Access Denied",
          description: "You do not have permission to view comments for this task.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error Loading Comments",
          description: `Failed to load comments: ${error.message || 'Unknown error'}`,
          variant: "destructive",
        });
      }
      setComments([]);
      setIsLoadingComments(false);
    });

    return () => {
      if (commentsListenerUnsubscribeRef.current) {
        commentsListenerUnsubscribeRef.current();
        commentsListenerUnsubscribeRef.current = null;
      }
    };

  }, [isOpen, task, toast]);


  useEffect(() => {
    if (scrollAreaRef.current) {
        const scrollViewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]') as HTMLElement;
        if (scrollViewport) {
          setTimeout(() => { 
            scrollViewport.scrollTop = scrollViewport.scrollHeight;
          }, 0);
        }
    }
  }, [comments]);


  const handleAddComment = async () => {
    if (!task || !currentUser || !newCommentText.trim()) {
      toast({ title: "Cannot Add Comment", description: "Comment text cannot be empty.", variant: "destructive" });
      return;
    }
    setIsAddingComment(true);
    try {
      await addTaskComment(
        task.id,
        currentUser, // Pass full currentUser object
        newCommentText.trim()
      );
      setNewCommentText("");
      // Comments will update via the onValue listener, triggering the scroll effect
    } catch (error: any) {
      toast({ title: "Error Adding Comment", description: `Failed to add comment: ${error.message}`, variant: "destructive" });
    } finally {
      setIsAddingComment(false);
    }
  };

  if (!task || !currentUser) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Comments for: {task.title}</DialogTitle>
          <DialogDescription>
            View and add comments to this task.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-grow border rounded-md min-h-0 h-80" ref={scrollAreaRef}>
          <div className="p-3 space-y-4">
            {isLoadingComments ? (
              <div className="flex justify-center items-center h-32">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : comments.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No comments yet.</p>
            ) : (
              comments.map(comment => (
                <div key={comment.id} className="flex items-start space-x-3 p-2 rounded-md bg-muted/50">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={comment.userAvatarUrl || undefined} alt={comment.userName || "User"} data-ai-hint="person" />
                    <AvatarFallback>{comment.userName?.charAt(0).toUpperCase() || <UserCircle className="h-4 w-4" />}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold">{comment.userName}</p>
                      <p className="text-xs text-muted-foreground">
                        {comment.timestamp ? format(new Date(comment.timestamp), "MMM d, h:mm a") : "Sending..."}
                      </p>
                    </div>
                    <p className="text-sm whitespace-pre-wrap break-words">{comment.text}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>

        <div className="mt-4 pt-4 border-t">
          <Label htmlFor="newComment" className="sr-only">Add a comment</Label>
          <Textarea
            id="newComment"
            value={newCommentText}
            onChange={(e) => setNewCommentText(e.target.value)}
            placeholder="Type your comment..."
            rows={3}
            disabled={isAddingComment}
            className="mb-2"
          />
           <p className="text-xs text-muted-foreground mb-2">Hint: Type @ and a user's full name to mention them (e.g., @Jane Doe). They will be notified.</p>
          <Button onClick={handleAddComment} disabled={isAddingComment || !newCommentText.trim()} className="w-full">
            {isAddingComment ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Add Comment
          </Button>
        </div>

      </DialogContent>
    </Dialog>
  );
}
