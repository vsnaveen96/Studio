
"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { addLeadComment, getUsers } from "@/lib/mock-data";
import type { LeadComment, Lead, User } from "@/types";
import { Loader2, Send, UserCircle, AtSign } from "lucide-react";
import { format } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, off, query, orderByChild, type Unsubscribe } from "firebase/database";

interface LeadCommentsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  currentUser: User | null;
}

export function LeadCommentsDialog({ isOpen, onClose, lead, currentUser }: LeadCommentsDialogProps) {
  const [comments, setComments] = useState<LeadComment[]>([]);
  const [newCommentText, setNewCommentText] = useState("");
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isAddingComment, setIsAddingComment] = useState(false);
  const { toast } = useToast();
  const commentsListRef = useRef<HTMLDivElement>(null);
  const commentsListenerUnsubscribeRef = useRef<Unsubscribe | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [userForMentionSelect, setUserForMentionSelect] = useState("");
  const [isFormDirty, setIsFormDirty] = useState(false);


  const [allUsers, setAllUsers] = useState<User[]>([]);

  useEffect(() => {
    if (isOpen && currentUser) {
      getUsers().then(users => {
        const filteredUsers = users.filter(u => u.id !== currentUser.id);
        setAllUsers(filteredUsers);
      }).catch(err => {
        console.error("Failed to fetch users for mentions:", err);
        toast({ title: "Error", description: "Could not load users for mentions.", variant: "destructive" });
      });
    } else {
      setAllUsers([]);
    }
    if (!isOpen) { // Reset dirty state when dialog is closed
      setIsFormDirty(false);
      setNewCommentText("");
    }
  }, [isOpen, currentUser, toast]);

  useEffect(() => {
    if (!isOpen || !lead) {
      setComments([]);
      if (commentsListenerUnsubscribeRef.current) {
        commentsListenerUnsubscribeRef.current();
        commentsListenerUnsubscribeRef.current = null;
      }
      return;
    }

    setIsLoadingComments(true);
    const commentsQuery = query(dbRef(db, `crm_lead_comments/${lead.id}`), orderByChild('timestamp'));

    commentsListenerUnsubscribeRef.current = onValue(commentsQuery, (snapshot) => {
      if (snapshot.exists()) {
        const commentsData = snapshot.val();
        const fetchedComments: LeadComment[] = Object.keys(commentsData).map(key => ({
          id: key,
          ...commentsData[key]
        } as LeadComment));
        setComments(fetchedComments);
      } else {
        setComments([]);
      }
      setIsLoadingComments(false);
    }, (error: any) => {
      console.error("Error fetching lead comments with listener:", error);
      if (error.code === 'PERMISSION_DENIED') {
        toast({
          title: "Access Denied",
          description: "You do not have permission to view comments for this lead.",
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

  }, [isOpen, lead, toast]);

  useEffect(() => {
    if (commentsListRef.current) {
      setTimeout(() => {
        if (commentsListRef.current) {
          commentsListRef.current.scrollTop = commentsListRef.current.scrollHeight;
        }
      }, 50); 
    }
  }, [comments]);

 const handleUserMentionSelect = (selectedUserId: string) => {
    if (!selectedUserId || !textareaRef.current) return;
    setUserForMentionSelect(""); 

    const userToMention = allUsers.find(u => u.id === selectedUserId);
    if (!userToMention) return;

    const currentText = textareaRef.current.value;
    const cursorPos = textareaRef.current.selectionStart ?? currentText.length;

    let mentionText = `@${userToMention.name} `;
    if (cursorPos === 0 || (cursorPos > 0 && currentText[cursorPos - 1] !== ' ')) {
      mentionText = ' ' + mentionText;
    }

    const newText = currentText.substring(0, cursorPos) + mentionText + currentText.substring(cursorPos);
    setNewCommentText(newText);
    setIsFormDirty(true);

    const newCursorPos = cursorPos + mentionText.length;
     setTimeout(() => {
        textareaRef.current?.focus();
        textareaRef.current?.setSelectionRange(newCursorPos, newCursorPos);
    },0);
  };

  const handleAddComment = async () => {
    if (!lead || !currentUser || !newCommentText.trim()) {
      toast({ title: "Cannot Add Comment", description: "Comment text cannot be empty.", variant: "destructive" });
      return;
    }
    setIsAddingComment(true);
    try {
      await addLeadComment(
        lead.id,
        currentUser,
        newCommentText.trim()
      );
      setNewCommentText("");
      setIsFormDirty(false); // Reset dirty after successful submission
    } catch (error: any) {
      toast({ title: "Error Adding Comment", description: `Failed to add comment: ${error.message}`, variant: "destructive" });
    } finally {
      setIsAddingComment(false);
    }
  };
  
  const handleDialogClose = () => {
    // No need to check isFormDirty here, onInteractOutside handles it.
    // 'X' button or Esc key should close it.
    setNewCommentText("");
    setIsFormDirty(false);
    onClose();
  };


  if (!lead || !currentUser) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleDialogClose()}>
      <DialogContent 
        className="flex flex-col max-h-[85vh] p-0 sm:max-w-lg"
        onInteractOutside={(event) => {
          if (isFormDirty && !isAddingComment) {
            event.preventDefault();
            toast({
              title: "Unsaved Comment",
              description: "Please post or clear your comment before closing.",
            });
          }
        }}
      >
        <DialogHeader className="shrink-0 p-6 pb-4 border-b">
          <DialogTitle>Comments/Follow-up for: {lead.clientName}</DialogTitle>
          <DialogDescription>
            View and add comments to this lead.
          </DialogDescription>
        </DialogHeader>

        <div ref={commentsListRef} className="flex-1 min-h-0 overflow-y-scroll">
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
        </div>

        <div className="shrink-0 p-6 pt-4 border-t">
          <Label htmlFor="newLeadComment" className="sr-only">Add a comment</Label>
          <Textarea
            id="newLeadComment"
            ref={textareaRef}
            value={newCommentText}
            onChange={(e) => {
                setNewCommentText(e.target.value);
                setIsFormDirty(e.target.value.trim() !== "");
            }}
            placeholder="Type your comment... "
            rows={3}
            disabled={isAddingComment}
            className="mb-2"
          />

          {allUsers.length > 0 && (
            <div className="my-2">
              <Select onValueChange={handleUserMentionSelect} value={userForMentionSelect}>
                <SelectTrigger className="w-full sm:w-[280px] h-9 text-xs">
                  <AtSign className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                  <SelectValue placeholder="Mention a User..." />
                </SelectTrigger>
                <SelectContent>
                  {allUsers.map(user => (
                    <SelectItem key={user.id} value={user.id} className="text-sm">
                     <div className="flex items-center">
                        <Avatar className="h-5 w-5 mr-2">
                          <AvatarImage src={user.avatarUrl || undefined} alt={user.name || "U"} data-ai-hint={user.dataAiHint || "person"} />
                          <AvatarFallback className="text-[10px]">
                            {user.name ? user.name.charAt(0).toUpperCase() : <UserCircle className="h-3 w-3" />}
                          </AvatarFallback>
                        </Avatar>
                        {user.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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

