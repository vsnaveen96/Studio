"use client";

import { useState, useEffect, useRef, type ChangeEvent } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  addProjectDocumentToFirestore,
  deleteProjectDocumentFromFirestore,
  getProjectDocumentsFromFirestore,
} from "@/lib/mock-data";
import type { Project, User, ProjectDocument } from "@/types";
import { Loader2, FileText, Trash2, FilePlus2, Download, Eye } from "lucide-react";
import { format } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Image from "next/image";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription as AlertDialogDesc,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RichTextEditor } from "@/components/editor/RichTextEditor";
import { cn } from "@/lib/utils";


interface DocCategory {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
}

interface ProjectDocumentsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  phaseId: string;
  category: DocCategory;
  currentUser: User;
}

export function ProjectDocumentsDialog({
  isOpen,
  onClose,
  project,
  phaseId,
  category,
  currentUser,
}: ProjectDocumentsDialogProps) {
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);

  const [newDocumentName, setNewDocumentName] = useState("");
  const [newDocumentDescription, setNewDocumentDescription] = useState("");
  const [newDocumentTextContent, setNewDocumentTextContent] = useState("<p></p>");

  const [isSubmittingDoc, setIsSubmittingDoc] = useState(false);
  const { toast } = useToast();

  const [docToDelete, setDocToDelete] = useState<ProjectDocument | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [viewingDocContent, setViewingDocContent] = useState<string | null>(null);
  const [viewingDocTitle, setViewingDocTitle] = useState<string | null>(null);
  const [isViewDocContentDialogOpen, setIsViewDocContentDialogOpen] = useState(false);

  const [editorFullScreen, setEditorFullScreen] = useState(false);
  const [isFormDirty, setIsFormDirty] = useState(false);

  const fetchDocs = async () => {
    if (!project || !phaseId || !category) return;
    setIsLoadingDocs(true);
    try {
      const fetchedDocs = await getProjectDocumentsFromFirestore(project.id, phaseId, category.id);
      setDocuments(fetchedDocs);
    } catch (error: any) {
      console.error(`Error fetching documents for ${project.id}/phases/${phaseId}/${category.id}:`, error);
      if (error.code === 'permission-denied' || error.code === 'PERMISSION_DENIED') {
        toast({ title: "Access Denied", description: "You don't have permission to view documents in this category for this phase.", variant: "destructive" });
      } else {
        toast({ title: "Error Loading Documents", description: "Could not load documents.", variant: "destructive" });
      }
      setDocuments([]);
    } finally {
      setIsLoadingDocs(false);
    }
  };

  const resetFormFields = () => {
    setNewDocumentName("");
    setNewDocumentDescription("");
    setNewDocumentTextContent("<p></p>");
    setIsFormDirty(false);
  };

  useEffect(() => {
    if (isOpen) {
      fetchDocs();
      resetFormFields(); // Reset form when dialog opens
      setEditorFullScreen(false);
    } else {
      // Full reset when dialog is truly closed by parent
      setDocuments([]);
      resetFormFields();
      setEditorFullScreen(false);
      setDocToDelete(null);
      setIsDeleteConfirmOpen(false);
      setViewingDocContent(null);
      setViewingDocTitle(null);
      setIsViewDocContentDialogOpen(false);
    }
  }, [isOpen, project?.id, phaseId, category?.id]); // Only refetch docs if these key identifiers change while open


  const handleAddDocument = async () => {
    if (!newDocumentName.trim()) {
      toast({ title: "Missing Information", description: "Please provide a document name/title.", variant: "destructive" });
      return;
    }
    if (!phaseId) {
      toast({ title: "Phase Missing", description: "Cannot add document without a phase context.", variant: "destructive" });
      return;
    }
    setIsSubmittingDoc(true);
    const docPayload: Partial<Omit<ProjectDocument, 'id' | 'projectId' | 'phaseId' | 'categoryId'| 'uploadedAt'>> & Pick<ProjectDocument, 'fileName' | 'uploadedBy' | 'uploadedByName' | 'textContent'> = {
      fileName: newDocumentName.trim(),
      description: newDocumentDescription.trim() || null,
      textContent: newDocumentTextContent.trim() || "<p></p>",
      uploadedBy: currentUser.id,
      uploadedByName: currentUser.name,
    };

    try {
      await addProjectDocumentToFirestore(project.id, phaseId, category.id, docPayload);
      toast({ title: "Document Added", description: `${newDocumentName.trim()} added successfully.` });
      resetFormFields();
      fetchDocs();
      if (editorFullScreen) {
        setEditorFullScreen(false);
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Could not add document.", variant: "destructive" });
    } finally {
      setIsSubmittingDoc(false);
    }
  };

  const handleOpenDeleteDialog = (doc: ProjectDocument) => {
    setDocToDelete(doc);
    setIsDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!docToDelete || !docToDelete.phaseId) return;
    setIsDeleting(true);
    try {
      await deleteProjectDocumentFromFirestore(project.id, docToDelete.phaseId, category.id, docToDelete.id);
      toast({ title: "Document Deleted", description: `${docToDelete.fileName} has been removed.` });
      fetchDocs();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete document.", variant: "destructive" });
    } finally {
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
      setDocToDelete(null);
    }
  };

  const handleViewDocumentContent = (doc: ProjectDocument) => {
    setViewingDocTitle(doc.fileName);
    setViewingDocContent(doc.textContent || "<p><em>No text content available for this document.</em></p>");
    setIsViewDocContentDialogOpen(true);
  };

  const toggleEditorFullScreen = () => {
    setEditorFullScreen(prev => !prev);
  };

  const canManageDocs = currentUser && (currentUser.email === "ceo@saraswate.com" || currentUser.roles?.includes("CTO"));

  const handleDialogCloseAttempt = () => {
    if (isFormDirty && !editorFullScreen) {
      toast({
        title: "Unsaved Changes",
        description: "You have unsaved changes. Please save or explicitly cancel.",
      });
      return false; // Indicate close should be prevented
    }
    if (editorFullScreen) {
        toggleEditorFullScreen(); // If full screen, escape should exit full screen first
        return false; // Prevent dialog closing
    }
    return true; // Allow close
  };

  const handleOnOpenChange = (openStatus: boolean) => {
    if (!openStatus) { // If dialog is attempting to close
      if (handleDialogCloseAttempt()) {
        onClose(); // Actually close (this resets all state via useEffect on isOpen)
      }
    } else {
      // Dialog is opening, useEffect handles state reset
    }
  };


  const handleInteractOutside = (event: Event) => {
    if (isFormDirty && !editorFullScreen) {
      event.preventDefault();
      toast({
        title: "Unsaved Changes",
        description: "Click 'Cancel' or 'Add Document' to proceed.",
      });
    }
    // If editor is full screen, onInteractOutside is less relevant
    // as the dialog covers everything. Escape key is handled by onEscapeKeyDown.
  };

  const handleEscapeKeyDown = (event: Event) => {
    if (editorFullScreen) {
      event.preventDefault();
      toggleEditorFullScreen();
    } else if (isFormDirty) {
      event.preventDefault();
      toast({
        title: "Unsaved Changes",
        description: "Press Cancel, Add Document, or explicitly close the dialog.",
      });
    }
    // If not dirty and not fullscreen, default escape behavior (closing dialog) is fine.
  };

  // Update isFormDirty whenever a form field changes
  useEffect(() => {
    if (!isOpen) return; // Only track dirtiness if dialog is open
    const emptyTextContent = "<p></p>";
    const dirty =
      newDocumentName.trim() !== "" ||
      newDocumentDescription.trim() !== "" ||
      (newDocumentTextContent.trim() !== "" && newDocumentTextContent.trim() !== emptyTextContent) ;
    setIsFormDirty(dirty);
  }, [newDocumentName, newDocumentDescription, newDocumentTextContent, isOpen]);


  return (
    <>
      <Dialog open={isOpen} onOpenChange={handleOnOpenChange}>
        <DialogContent
          className={cn(
            "flex flex-col overflow-hidden", // Base styles
            editorFullScreen
              ? "fixed inset-0 !w-full !h-full !max-w-none !max-h-none !p-0 rounded-none border-none z-[100] !left-0 !top-0 !transform-none dialog-content-fullscreen"
              : "p-0 sm:max-w-2xl max-h-[85vh]" // Styles when not fullscreen
          )}
          onInteractOutside={handleInteractOutside}
          onEscapeKeyDown={handleEscapeKeyDown}
        >
          {!editorFullScreen && (
            <DialogHeader className="shrink-0 p-6 pb-4 border-b">
              <DialogTitle>
                {category.title} for: {project.name}
                {project.phases?.find(p => p.id === phaseId) && ` (Phase: ${project.phases.find(p => p.id === phaseId)!.name})`}
              </DialogTitle>
              <DialogDescription>
                {category.description}
              </DialogDescription>
            </DialogHeader>
          )}

          <div className={cn(
            "flex-1 flex flex-col min-h-0",
            editorFullScreen ? "overflow-hidden" : "overflow-y-auto"
          )}>
            <div className={cn(
               editorFullScreen ? "flex-1 flex flex-col min-h-0 h-full" : "p-6 space-y-6"
            )}>
              {canManageDocs && (
                <div className={cn(
                  editorFullScreen ? "flex-1 flex flex-col min-h-0 h-full" : "p-4 border rounded-md bg-muted/30 space-y-3"
                )}>
                  {!editorFullScreen && (
                    <h3 className="text-lg font-semibold flex items-center">
                      <FilePlus2 className="mr-2 h-5 w-5 text-primary" /> Add New Document
                    </h3>
                  )}
                  
                  <div className={cn("space-y-1.5", editorFullScreen && "p-4 pb-2 border-b bg-background shrink-0 flex items-center gap-2")}>
                    {!editorFullScreen && <Label htmlFor="newDocFileNameDialogProjectDocs">Document Name/Title *</Label>}
                    <Input
                      id="newDocFileNameDialogProjectDocs"
                      value={newDocumentName}
                      onChange={(e) => setNewDocumentName(e.target.value)}
                      placeholder="Document Name/Title *"
                      disabled={isSubmittingDoc}
                      className={cn(editorFullScreen && "h-9 text-base flex-grow")}
                    />
                  </div>

                  {!editorFullScreen && (
                    <div className="space-y-1.5">
                      <Label htmlFor="newDocDescriptionDialogProjectDocs">Description (Optional)</Label>
                      <Textarea
                        id="newDocDescriptionDialogProjectDocs"
                        value={newDocumentDescription}
                        onChange={(e) => setNewDocumentDescription(e.target.value)}
                        placeholder="Briefly describe the document..."
                        rows={2}
                        disabled={isSubmittingDoc}
                      />
                    </div>
                  )}
                  
                  <div className={cn(
                    "space-y-1.5",
                     editorFullScreen ? "flex-1 flex flex-col min-h-0" : ""
                  )}>
                    {!editorFullScreen && <Label htmlFor="newDocTextContentDialogProjectDocs">Text Content</Label>}
                    <RichTextEditor
                        content={newDocumentTextContent || "<p></p>"}
                        onChange={setNewDocumentTextContent}
                        editable={!isSubmittingDoc}
                        isFullScreen={editorFullScreen}
                        onToggleFullScreen={toggleEditorFullScreen} // This prop is for the editor's internal button
                        className={cn(editorFullScreen && "border-0 shadow-none rounded-none")}
                    />
                  </div>

                  {!editorFullScreen && (
                    <Button onClick={handleAddDocument} disabled={isSubmittingDoc || !newDocumentName.trim()}>
                      {isSubmittingDoc && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {isSubmittingDoc ? "Adding..." : "Add Document"}
                    </Button>
                  )}
                </div>
              )}

              {!editorFullScreen && (
                <div className="mt-4">
                  <h3 className="text-lg font-semibold mb-2">Existing Documents</h3>
                  <div className="space-y-3">
                    {isLoadingDocs ? (
                      <div className="flex justify-center items-center py-10">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      </div>
                    ) : documents.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        No documents found in this category for this phase.
                      </p>
                    ) : (
                      documents.map((doc) => (
                        <div key={doc.id} className="p-3 rounded-md border bg-card flex flex-col gap-2 hover:shadow-sm transition-shadow">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-grow min-w-0">
                              <FileText className="h-6 w-6 mt-1 text-primary shrink-0" />
                              <div className="flex-grow min-w-0">
                                <span
                                  className="text-sm font-medium text-foreground break-all cursor-pointer hover:underline"
                                  title={doc.fileName}
                                  onClick={() => handleViewDocumentContent(doc)}
                                >
                                  {doc.fileName}
                                </span>
                                {doc.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{doc.description}</p>}
                                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                                  <Avatar className="h-5 w-5">
                                    <AvatarImage src={undefined} alt={doc.uploadedByName} />
                                    <AvatarFallback className="text-xs">{doc.uploadedByName?.charAt(0).toUpperCase() || 'U'}</AvatarFallback>
                                  </Avatar>
                                  <span>{doc.uploadedByName} &bull; {doc.uploadedAt ? format(new Date(doc.uploadedAt), "PP") : 'N/A'}</span>
                                </div>
                              </div>
                            </div>
                            {canManageDocs && (
                              <div className="flex items-center gap-1 shrink-0">
                                 <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-primary" onClick={() => handleViewDocumentContent(doc)} title="View document content">
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleOpenDeleteDialog(doc)} title="Delete document">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {!editorFullScreen && (
            <DialogFooter className="shrink-0 p-6 pt-4 border-t">
              <Button variant="outline" onClick={() => {
                  if (handleDialogCloseAttempt()) {
                    onClose();
                  }
              }}>
                Close
              </Button>
            </DialogFooter>
          )}
          {editorFullScreen && canManageDocs && (
            <div className="shrink-0 p-4 border-t bg-background flex justify-end gap-2">
                <Button variant="outline" onClick={toggleEditorFullScreen} disabled={isSubmittingDoc}>
                    Exit Full Screen
                </Button>
                <Button onClick={handleAddDocument} disabled={isSubmittingDoc || !newDocumentName.trim()}>
                {isSubmittingDoc && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isSubmittingDoc ? "Adding..." : "Add Document"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {docToDelete && (
        <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Document?</AlertDialogTitle>
              <AlertDialogDesc>
                Are you sure you want to delete the document: <span className="font-semibold">{docToDelete.fileName}</span>?
                This action cannot be undone.
              </AlertDialogDesc>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setDocToDelete(null)} disabled={isDeleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete Document
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

    {isViewDocContentDialogOpen && viewingDocContent !== null && (
        <Dialog open={isViewDocContentDialogOpen} onOpenChange={setIsViewDocContentDialogOpen}>
          <DialogContent className="flex flex-col max-h-[85vh] p-0 sm:max-w-2xl">
            <DialogHeader className="shrink-0 p-6 pb-4 border-b">
              <DialogTitle>{viewingDocTitle || "Document Content"}</DialogTitle>
            </DialogHeader>
            <ScrollArea className="flex-1 min-h-0">
              <div className="p-6">
                <RichTextEditor
                  content={viewingDocContent}
                  onChange={() => {}}
                  editable={false}
                />
              </div>
            </ScrollArea>
            <DialogFooter className="shrink-0 p-6 pt-4 border-t">
              <Button variant="outline" onClick={() => setIsViewDocContentDialogOpen(false)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}