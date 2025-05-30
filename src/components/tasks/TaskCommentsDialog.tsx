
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
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { addTaskComment, getUsers } from "@/lib/mock-data";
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
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [allUsers, setAllUsers] = useState<User[]>([]);

  useEffect(() => {
    if (isOpen && currentUser) {
      getUsers().then(users => {
        const filteredUsers = users.filter(u => u.id !== currentUser.id);
        setAllUsers(filteredUsers);
        console.log("[TaskCommentsDialog] Users loaded for mentions:", filteredUsers);
      }).catch(err => {
        console.error("Failed to fetch users for mentions:", err);
        toast({ title: "Error", description: "Could not load users for mentions.", variant: "destructive" });
      });
    } else {
      setAllUsers([]);
    }
  }, [isOpen, currentUser, toast]);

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
        setTimeout(() => { // Defer scroll to allow DOM to update
          scrollViewport.scrollTop = scrollViewport.scrollHeight;
        }, 0);
      }
    }
  }, [comments]);

  const handleCommentTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNewCommentText(e.target.value);
  };

  const handleUserMentionClick = (userToMention: User) => {
    if (!textareaRef.current) return;

    const currentText = textareaRef.current.value;
    const cursorPos = textareaRef.current.selectionStart;
    const mention = `@${userToMention.name} `;
    
    const newText = currentText.substring(0, cursorPos) + mention + currentText.substring(cursorPos);
    setNewCommentText(newText);

    const newCursorPos = cursorPos + mention.length;
    setTimeout(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  };

  const handleAddComment = async () => {
    if (!task || !currentUser || !newCommentText.trim()) {
      toast({ title: "Cannot Add Comment", description: "Comment text cannot be empty.", variant: "destructive" });
      return;
    }
    setIsAddingComment(true);
    try {
      await addTaskComment(
        task.id,
        currentUser, 
        newCommentText.trim()
      );
      setNewCommentText("");
      // Comments are updated by RTDB listener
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
            ref={textareaRef}
            value={newCommentText}
            onChange={handleCommentTextChange}
            placeholder="Type your comment..."
            rows={3}
            disabled={isAddingComment}
            className="mb-2"
          />
          <p className="text-xs text-muted-foreground mb-2">Hint: Type @ and a user's full name to mention them (e.g., @Jane Doe). They will be notified.</p>
          
          {allUsers.length > 0 && (
            <div className="mb-2">
              <Label className="text-xs text-muted-foreground">Click to mention:</Label>
              <ScrollArea orientation="horizontal" className="w-full whitespace-nowrap rounded-md">
                <div className="flex gap-1.5 p-1">
                  {allUsers.map(user => (
                    <Button
                      key={user.id}
                      variant="outline"
                      size="sm"
                      className="h-auto px-2 py-1 text-xs"
                      onClick={() => handleUserMentionClick(user)}
                      disabled={isAddingComment}
                    >
                      <Avatar className="h-4 w-4 mr-1.5 -ml-0.5">
                        <AvatarImage src={user.avatarUrl || undefined} alt={user.name || "U"} data-ai-hint={user.dataAiHint || "person"} />
                        <AvatarFallback className="text-[8px]">
                          {user.name ? user.name.charAt(0).toUpperCase() : <UserCircle className="h-2.5 w-2.5" />}
                        </AvatarFallback>
                      </Avatar>
                      {user.name}
                    </Button>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}

          <Button onClick={handleAddComment} disabled={isAddingComment || !newCommentText.trim()} className="w-full">
            {isAddingComment ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Add Comment
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
