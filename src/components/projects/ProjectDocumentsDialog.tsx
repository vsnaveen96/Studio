
"use client";

import { useState, useEffect, useRef, type ChangeEvent, useCallback } from "react";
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
  updateProjectDocumentInFirestore,
} from "@/lib/mock-data";
import type { Project, User, ProjectDocument } from "@/types";
import { Loader2, FileText, Trash2, FilePlus2, Eye, Edit3 } from "lucide-react";
import { format } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import type { DocCategory } from "@/config/documentCategories";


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

  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [currentDocumentForForm, setCurrentDocumentForForm] = useState<ProjectDocument | null>(null);

  const [formDocumentName, setFormDocumentName] = useState("");
  const [formDocumentDescription, setFormDocumentDescription] = useState("");
  const [formDocumentTextContent, setFormDocumentTextContent] = useState("<p></p>");
  const [isFormDirty, setIsFormDirty] = useState(false);

  const [isSubmittingDoc, setIsSubmittingDoc] = useState(false);
  const { toast } = useToast();

  const [docToDelete, setDocToDelete] = useState<ProjectDocument | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [viewingDocContent, setViewingDocContent] = useState<string | null>(null);
  const [viewingDocTitle, setViewingDocTitle] = useState<string | null>(null);
  const [isViewDocContentDialogOpen, setIsViewDocContentDialogOpen] = useState(false);

  const [editorFullScreen, setEditorFullScreen] = useState(false);

  const isAnySubDialogOpenRef = useRef(false);

  useEffect(() => {
    isAnySubDialogOpenRef.current = isViewDocContentDialogOpen || isDeleteConfirmOpen;
  }, [isViewDocContentDialogOpen, isDeleteConfirmOpen]);


  const resetFormFields = () => {
    setFormDocumentName("");
    setFormDocumentDescription("");
    setFormDocumentTextContent("<p></p>");
    setCurrentDocumentForForm(null);
    setIsFormDirty(false);
  };

  const internalOnCloseDialog = () => {
    resetFormFields();
    setViewMode('list');
    setEditorFullScreen(false);
    setDocuments([]); // Clear documents to ensure fresh fetch next time
    setDocToDelete(null);
    setIsDeleteConfirmOpen(false);
    setViewingDocContent(null);
    setViewingDocTitle(null);
    setIsViewDocContentDialogOpen(false);
    onClose(); // Call the parent's onClose to update its state
  };

  const fetchDocs = useCallback(async () => {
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
  }, [project?.id, phaseId, category?.id, toast]); // Ensure project.id, phaseId, category.id are stable or part of dep array


  useEffect(() => {
    if (isOpen) {
      fetchDocs();
      resetFormFields(); // Ensure form is reset when dialog opens
      setViewMode('list'); // Default to list view
      setEditorFullScreen(false);
    }
  }, [isOpen, fetchDocs]); // fetchDocs is memoized, safe to include


  const handleOpenAddForm = () => {
    resetFormFields();
    setViewMode('form');
    setCurrentDocumentForForm(null);
  };

  const handleOpenEditForm = (doc: ProjectDocument) => {
    setViewMode('form');
    setCurrentDocumentForForm(doc);
    setFormDocumentName(doc.fileName);
    setFormDocumentDescription(doc.description || "");
    setFormDocumentTextContent(doc.textContent || "<p></p>");
    setIsFormDirty(false); // Reset dirty state for new edit session
  };

  const handleCancelForm = () => {
    resetFormFields();
    setViewMode('list');
    setEditorFullScreen(false);
  };

  // Individual handlers for form field changes to set dirty state
  const onFormNameChange = (value: string) => { setFormDocumentName(value); setIsFormDirty(true); };
  const onFormDescriptionChange = (value: string) => { setFormDocumentDescription(value); setIsFormDirty(true); };
  const onFormTextContentChange = (value: string) => { setFormDocumentTextContent(value); setIsFormDirty(true); };

  const handleFormSubmit = async () => {
    if (!formDocumentName.trim()) {
      toast({ title: "Missing Information", description: "Please provide a document name/title.", variant: "destructive" });
      return;
    }
    if (!phaseId) { // Should always be present if dialog is open for a phase
      toast({ title: "Phase Missing", description: "Cannot save document without a phase context.", variant: "destructive" });
      return;
    }
    setIsSubmittingDoc(true);

    if (currentDocumentForForm) { // Editing existing document
      const docUpdates: Partial<ProjectDocument> = {
        fileName: formDocumentName.trim(),
        description: formDocumentDescription.trim() || null, // Ensure empty string becomes null
        textContent: formDocumentTextContent.trim() || "<p></p>", // Ensure empty content is a default paragraph
      };
      try {
        await updateProjectDocumentInFirestore(project.id, phaseId, category.id, currentDocumentForForm.id, docUpdates);
        toast({ title: "Document Updated", description: `${formDocumentName.trim()} updated successfully.` });
        fetchDocs(); // Refresh list
        handleCancelForm(); // Go back to list view and reset form
      } catch (error: any) {
        toast({ title: "Error Updating Document", description: error.message || "Could not update document.", variant: "destructive" });
      }
    } else { // Adding new document
      const docPayload = {
        fileName: formDocumentName.trim(),
        description: formDocumentDescription.trim() || null,
        textContent: formDocumentTextContent.trim() || "<p></p>",
        uploadedBy: currentUser.id,
        uploadedByName: currentUser.name,
      };
      try {
        await addProjectDocumentToFirestore(project.id, phaseId, category.id, docPayload);
        toast({ title: "Document Added", description: `${formDocumentName.trim()} added successfully.` });
        fetchDocs(); // Refresh list
        handleCancelForm(); // Go back to list view and reset form
      } catch (error: any) {
        toast({ title: "Error Adding Document", description: error.message || "Could not add document.", variant: "destructive" });
      }
    }
    setIsSubmittingDoc(false);
    if (editorFullScreen) setEditorFullScreen(false); // Exit full screen on save
  };


  const handleOpenDeleteDialog = (doc: ProjectDocument) => {
    setDocToDelete(doc);
    setIsDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!docToDelete || !docToDelete.phaseId) return; // phaseId check for safety
    setIsDeleting(true);
    try {
      await deleteProjectDocumentFromFirestore(project.id, docToDelete.phaseId, category.id, docToDelete.id);
      toast({ title: "Document Deleted", description: `${docToDelete.fileName} has been removed.` });
      fetchDocs(); // Refresh list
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

  // --- Main Dialog Event Handlers for Closing ---
  const handleMainDialogInteractOutside = (event: Event) => {
    if (isAnySubDialogOpenRef.current) {
      event.preventDefault(); // If a sub-dialog is open, prevent main dialog from closing
      return;
    }
    if (editorFullScreen && viewMode === 'form') return; // Prevent closing by outside click when editor is full screen
    if (viewMode === 'form' && isFormDirty && !isSubmittingDoc) {
      event.preventDefault();
      toast({ title: "Unsaved Changes", description: "You have unsaved content. Click 'Cancel Form' or save changes." });
    }
  };

  const handleMainDialogEscapeKeyDown = (event: KeyboardEvent) => {
    if (isAnySubDialogOpenRef.current) {
      event.preventDefault(); // If a sub-dialog is open, prevent main dialog from closing via Escape
      return;
    }
    if (editorFullScreen && viewMode === 'form') {
      toggleEditorFullScreen(); // Prioritize exiting full-screen editor mode
      event.preventDefault(); // Prevent dialog from closing
      return;
    }
    if (viewMode === 'form' && isFormDirty && !isSubmittingDoc) {
      event.preventDefault();
      toast({ title: "Unsaved Changes", description: "You have unsaved content. Click 'Cancel Form' or save changes." });
      return;
    }
    // If not handled above, allow Radix to close the dialog via its default Escape behavior,
    // which will trigger onOpenChange(false)
  };


  return (
    <>
      <Dialog
        open={isOpen}
        onOpenChange={(openStatus) => { // This is the main dialog's onOpenChange
          if (!openStatus) {
            // If Radix decides to close (e.g., Escape not prevented, or explicit DialogClose),
            // then run our full cleanup.
            internalOnCloseDialog();
          }
          // If opening, we don't need to do anything extra here, `isOpen` prop handles it.
        }}
      >
        <DialogContent
          className={cn(
            "flex flex-col overflow-hidden", // Base styles
            (editorFullScreen && viewMode === 'form')
              ? "fixed inset-0 !w-full !h-full !max-w-none !max-h-none !p-0 rounded-none border-none z-[100] !left-0 !top-0 !transform-none" // Full-screen editor styles
              : "p-0 sm:max-w-2xl max-h-[85vh]" // Normal dialog styles
          )}
          showCloseButton={!(editorFullScreen && viewMode === 'form')} // Hide "X" if editor is full-screen in form mode
          onInteractOutside={handleMainDialogInteractOutside}
          onEscapeKeyDown={handleMainDialogEscapeKeyDown}
        >
          {/* Conditional Header for non-full-screen editor */}
          {!(editorFullScreen && viewMode === 'form') && (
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

          {/* Main Content Area (Scrollable or Flex for Full Screen) */}
          <div className={cn(
             "flex-1 flex flex-col min-h-0", // Ensures this div can shrink and grow within flex layout
             (editorFullScreen && viewMode === 'form') ? "overflow-hidden" : "overflow-y-auto" // Manages scrolling
          )}>
            <div className={cn(
               (editorFullScreen && viewMode === 'form') ? "flex-1 flex flex-col min-h-0 h-full" : "p-6 space-y-6" // Full-screen takes full height
            )}>
              {viewMode === 'list' && (
                <>
                  {canManageDocs && (
                    <Button onClick={handleOpenAddForm} className="w-full sm:w-auto">
                      <FilePlus2 className="mr-2 h-4 w-4" /> Add New Document
                    </Button>
                  )}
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
                                      <AvatarImage src={undefined} alt={doc.uploadedByName} data-ai-hint="person initial" />
                                      <AvatarFallback className="text-xs">{doc.uploadedByName?.charAt(0).toUpperCase() || 'U'}</AvatarFallback>
                                    </Avatar>
                                    <span>{doc.uploadedByName} &bull; {doc.uploadedAt ? format(new Date(doc.uploadedAt), "PP") : 'N/A'}</span>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-primary" onClick={() => handleViewDocumentContent(doc)} title="View document content">
                                  <Eye className="h-4 w-4" />
                                </Button>
                                {canManageDocs && (
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-primary" onClick={() => handleOpenEditForm(doc)} title="Edit document">
                                    <Edit3 className="h-4 w-4" />
                                  </Button>
                                )}
                                {canManageDocs && (
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleOpenDeleteDialog(doc)} title="Delete document">
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}

              {viewMode === 'form' && (
                <div className={cn(
                  "space-y-3", // Base form spacing
                  editorFullScreen ? "flex-1 flex flex-col min-h-0 h-full" : "p-4 border rounded-md bg-muted/30" // Conditional full-screen layout
                )}>
                  {/* Title Input - always visible or adapted for full screen */}
                  <div className={cn("space-y-1.5", editorFullScreen && "p-4 pb-2 border-b bg-background shrink-0 flex items-center gap-2")}>
                    <Label htmlFor="formDocNameDialogProjectDocs" className={cn(editorFullScreen && "sr-only")}>Document Name/Title *</Label>
                    <Input
                      id="formDocNameDialogProjectDocs"
                      value={formDocumentName}
                      onChange={(e) => onFormNameChange(e.target.value)}
                      placeholder="Document Name/Title *"
                      disabled={isSubmittingDoc}
                      className={cn(editorFullScreen && "h-9 text-base flex-grow")}
                    />
                  </div>
                  {/* Description - hidden in full screen editor */}
                  {!(editorFullScreen) && (
                     <div className="space-y-1.5">
                        <Label htmlFor="formDocDescriptionDialog">Description (Optional)</Label>
                        <Input // Changed from Textarea to Input
                          id="formDocDescriptionDialog"
                          value={formDocumentDescription}
                          onChange={(e) => onFormDescriptionChange(e.target.value)}
                          placeholder="Briefly describe the document..."
                          disabled={isSubmittingDoc}
                        />
                      </div>
                  )}
                  {/* Rich Text Editor Area */}
                  <div className={cn(
                    "space-y-1.5",
                    editorFullScreen ? "flex-1 flex flex-col min-h-0" : "" // Flex grow for editor in full screen
                  )}>
                    <Label htmlFor="formDocTextContentDialogProjectDocs" className={cn(editorFullScreen && "sr-only")}>Text Content</Label>
                    <RichTextEditor
                        content={formDocumentTextContent || "<p></p>"}
                        onChange={onFormTextContentChange}
                        editable={!isSubmittingDoc}
                        isFullScreen={editorFullScreen}
                        onToggleFullScreen={toggleEditorFullScreen}
                        className={cn(editorFullScreen && "border-0 shadow-none rounded-none")}
                    />
                  </div>
                  {/* Form Buttons - only for non-full-screen editor */}
                  {!editorFullScreen && (
                    <div className="flex justify-end gap-2 pt-3">
                      <Button variant="outline" onClick={handleCancelForm} disabled={isSubmittingDoc}>
                        Cancel Form
                      </Button>
                      <Button onClick={handleFormSubmit} disabled={isSubmittingDoc || !formDocumentName.trim() || !isFormDirty}>
                        {isSubmittingDoc && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {currentDocumentForForm ? "Update Document" : "Add Document"}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Conditional Footer for non-full-screen editor */}
          {!(editorFullScreen && viewMode === 'form') && (
            <DialogFooter className="shrink-0 p-6 pt-4 border-t">
              <Button variant="outline" onClick={internalOnCloseDialog}>
                Close Dialog
              </Button>
            </DialogFooter>
          )}

          {/* Special Footer for Full-Screen Editor */}
          {(editorFullScreen && viewMode === 'form') && (
            <div className="shrink-0 p-4 border-t bg-background flex justify-end gap-2">
                {/* Exit Full Screen button is now only in the RichTextEditor's toolbar */}
                <Button onClick={handleFormSubmit} disabled={isSubmittingDoc || !formDocumentName.trim() || !isFormDirty}>
                  {isSubmittingDoc && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {currentDocumentForForm ? "Update Document" : "Save Document"}
                </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Sub-dialog for Viewing Document Content */}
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
                    onChange={() => {}} // Read-only, so no-op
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

      {/* Sub-dialog for Delete Confirmation */}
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
              <AlertDialogCancel onClick={() => { setDocToDelete(null); setIsDeleteConfirmOpen(false); }} disabled={isDeleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete Document
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
