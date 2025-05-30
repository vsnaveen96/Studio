
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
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
import { Popover, PopoverContent } from "@/components/ui/popover"; 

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

  // Mention state
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionSuggestions, setMentionSuggestions] = useState<User[]>([]);
  const [isMentionPopoverOpen, setIsMentionPopoverOpen] = useState(false);
  const [mentionStartIndex, setMentionStartIndex] = useState<number | null>(null);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);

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
      setMentionSuggestions([]);
      setIsMentionPopoverOpen(false);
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
        setTimeout(() => {
          scrollViewport.scrollTop = scrollViewport.scrollHeight;
        }, 0);
      }
    }
  }, [comments]);

  const handleCommentTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setNewCommentText(text);

    const cursorPos = e.target.selectionStart;
    const textBeforeCursor = text.substring(0, cursorPos);
    console.log("[TaskCommentsDialog] handleCommentTextChange - text:", text, "cursorPos:", cursorPos, "textBeforeCursor:", textBeforeCursor);

    const atMatch = textBeforeCursor.match(/@([\w\s.-]*)$/);
    console.log("[TaskCommentsDialog] handleCommentTextChange - atMatch:", atMatch);

    if (atMatch && cursorPos === textBeforeCursor.length) { // Check if cursor is at the end of the typed mention
      const query = atMatch[1];
      setMentionQuery(query);
      console.log("[TaskCommentsDialog] handleCommentTextChange - mentionQuery:", query);
      
      const suggestions = allUsers.filter(user =>
        user.name.toLowerCase().includes(query.toLowerCase())
      );
      setMentionSuggestions(suggestions);
      setActiveSuggestionIndex(0); // Reset active suggestion
      setMentionStartIndex(atMatch.index as number); // Store where the "@" starts
      setIsMentionPopoverOpen(suggestions.length > 0);
      console.log("[TaskCommentsDialog] handleCommentTextChange - suggestions:", suggestions, "isPopoverOpen:", suggestions.length > 0);
    } else {
      setIsMentionPopoverOpen(false);
      // Do not clear mentionQuery or mentionStartIndex here if we want to allow editing the query
      console.log("[TaskCommentsDialog] handleCommentTextChange - No match or cursor moved, potentially closing popover. Current query:", mentionQuery);
    }
  };

  const handleMentionSelect = (user: User) => {
    if (mentionStartIndex === null || !textareaRef.current) return;

    const text = newCommentText;
    // text.substring(0, mentionStartIndex) is the text BEFORE the "@"
    // user.name is the selected name
    // text.substring(mentionStartIndex + 1 + mentionQuery.length) is the text AFTER the typed query.
    // We need to ensure we correctly capture what was after the original query.
    const currentCursorPos = textareaRef.current.selectionStart;
    const textBeforeMentionTrigger = text.substring(0, mentionStartIndex);
    const textAfterOriginalQuery = text.substring(currentCursorPos); // Assuming cursor was at end of query

    const newText = `${textBeforeMentionTrigger}@${user.name} ${textAfterOriginalQuery.trimStart()}`;
    setNewCommentText(newText);
    
    setIsMentionPopoverOpen(false);
    setMentionQuery(""); // Clear query after selection
    setMentionStartIndex(null);
    setMentionSuggestions([]);

    const newCursorPos = (textBeforeMentionTrigger + "@" + user.name + " ").length;
     setTimeout(() => {
        textareaRef.current?.focus();
        textareaRef.current?.setSelectionRange(newCursorPos, newCursorPos);
    },0);
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isMentionPopoverOpen && mentionSuggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveSuggestionIndex(prev => (prev + 1) % mentionSuggestions.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveSuggestionIndex(prev => (prev - 1 + mentionSuggestions.length) % mentionSuggestions.length);
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        if (mentionSuggestions[activeSuggestionIndex]) {
          handleMentionSelect(mentionSuggestions[activeSuggestionIndex]);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        setIsMentionPopoverOpen(false);
      }
    }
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
      setIsMentionPopoverOpen(false); // Ensure popover closes after sending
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
           <div className="relative"> 
            <Popover open={isMentionPopoverOpen} onOpenChange={setIsMentionPopoverOpen}>
              <Textarea
                id="newComment"
                ref={textareaRef}
                value={newCommentText}
                onChange={handleCommentTextChange}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Type your comment... Use @ to mention users."
                rows={3}
                disabled={isAddingComment}
                className="mb-2"
              />
              {isMentionPopoverOpen && mentionSuggestions.length > 0 && (
                <PopoverContent 
                  className="w-[calc(100%-2rem)] sm:w-80 p-0 max-h-48 overflow-y-auto" 
                  side="bottom" // Changed from top to bottom
                  align="start" 
                  sideOffset={5}
                  onOpenAutoFocus={(e) => e.preventDefault()} 
                >
                  <ScrollArea className="h-full">
                    {mentionSuggestions.map((user, index) => (
                      <div
                        key={user.id}
                        className={`p-2 hover:bg-accent cursor-pointer ${index === activeSuggestionIndex ? 'bg-accent text-accent-foreground' : ''}`}
                        onClick={() => handleMentionSelect(user)}
                        onMouseEnter={() => setActiveSuggestionIndex(index)} 
                      >
                         <div className="flex items-center space-x-2">
                           <Avatar className="h-6 w-6">
                                <AvatarImage src={user.avatarUrl || undefined} alt={user.name || "User"} data-ai-hint={user.dataAiHint || "person"}/>
                                <AvatarFallback>{user.name?.charAt(0).toUpperCase() || 'U'}</AvatarFallback>
                            </Avatar>
                           <span className="text-sm">{user.name}</span>
                        </div>
                      </div>
                    ))}
                  </ScrollArea>
                </PopoverContent>
              )}
            </Popover>
          </div>
           <p className="text-xs text-muted-foreground mb-2">Hint: Type @ and a user's name to mention them (e.g., @Jane Doe). They will be notified.</p>
          <Button onClick={handleAddComment} disabled={isAddingComment || !newCommentText.trim()} className="w-full">
            {isAddingComment ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Add Comment
          </Button>
        </div>

      </DialogContent>
    </Dialog>
  );
}
