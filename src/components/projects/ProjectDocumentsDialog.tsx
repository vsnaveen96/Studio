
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
  updateProjectDocumentInFirestore, // New import
} from "@/lib/mock-data";
import type { Project, User, ProjectDocument } from "@/types";
import { Loader2, FileText, Trash2, FilePlus2, Eye, Edit3 } from "lucide-react"; // Added Edit3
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

  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [currentDocumentForForm, setCurrentDocumentForForm] = useState<ProjectDocument | null>(null);

  // Form state - used for both add and edit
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
    setDocToDelete(null);
    setIsDeleteConfirmOpen(false);
    setViewingDocContent(null);
    setViewingDocTitle(null);
    setIsViewDocContentDialogOpen(false);
    onClose();
  };

  useEffect(() => {
    if (isOpen) {
      fetchDocs();
      resetFormFields();
      setViewMode('list');
      setEditorFullScreen(false);
    } else {
      setDocuments([]);
      setDocToDelete(null);
      setIsDeleteConfirmOpen(false);
      setViewingDocContent(null);
      setViewingDocTitle(null);
      setIsViewDocContentDialogOpen(false);
    }
  }, [isOpen, project?.id, phaseId, category?.id]);


  const handleOpenAddForm = () => {
    resetFormFields();
    setViewMode('form');
    setCurrentDocumentForForm(null); // Explicitly ensure it's for adding
  };

  const handleOpenEditForm = (doc: ProjectDocument) => {
    setViewMode('form');
    setCurrentDocumentForForm(doc);
    setFormDocumentName(doc.fileName);
    setFormDocumentDescription(doc.description || "");
    setFormDocumentTextContent(doc.textContent || "<p></p>");
    setIsFormDirty(false); // Reset dirty state when loading a new doc for edit
  };

  const handleCancelForm = () => {
    resetFormFields();
    setViewMode('list');
    setEditorFullScreen(false); // Ensure full screen is exited when cancelling form
  };

  const handleFormSubmit = async () => {
    if (!formDocumentName.trim()) {
      toast({ title: "Missing Information", description: "Please provide a document name/title.", variant: "destructive" });
      return;
    }
    if (!phaseId) {
      toast({ title: "Phase Missing", description: "Cannot save document without a phase context.", variant: "destructive" });
      return;
    }
    setIsSubmittingDoc(true);

    if (currentDocumentForForm) { // Editing existing document
      const docUpdates: Partial<ProjectDocument> = {
        fileName: formDocumentName.trim(),
        description: formDocumentDescription.trim() || null,
        textContent: formDocumentTextContent.trim() || "<p></p>",
      };
      try {
        await updateProjectDocumentInFirestore(project.id, phaseId, category.id, currentDocumentForForm.id, docUpdates);
        toast({ title: "Document Updated", description: `${formDocumentName.trim()} updated successfully.` });
        fetchDocs(); // Refresh list
        handleCancelForm(); // Go back to list view
        if (editorFullScreen) setEditorFullScreen(false);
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
        handleCancelForm(); // Go back to list view and clear form
        if (editorFullScreen) setEditorFullScreen(false);
      } catch (error: any) {
        toast({ title: "Error Adding Document", description: error.message || "Could not add document.", variant: "destructive" });
      }
    }
    setIsSubmittingDoc(false);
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

  // Form field change handlers
  const onFormNameChange = (value: string) => { setFormDocumentName(value); setIsFormDirty(true); };
  const onFormDescriptionChange = (value: string) => { setFormDocumentDescription(value); setIsFormDirty(true); };
  const onFormTextContentChange = (value: string) => { setFormDocumentTextContent(value); setIsFormDirty(true); };


  // Determine if the main dialog close ("X") button should be shown
  // It should be hidden if the editor is full screen AND the form is active.
  const showMainDialogCloseButton = !(editorFullScreen && viewMode === 'form');

  return (
    <>
      <Dialog
        open={isOpen}
        onOpenChange={(openStatus) => {
          if (!openStatus) {
            internalOnCloseDialog();
          }
        }}
      >
        <DialogContent
          className={cn(
            "flex flex-col overflow-hidden", // Base for dialog layout
            (editorFullScreen && viewMode === 'form')
              ? "fixed inset-0 !w-full !h-full !max-w-none !max-h-none !p-0 rounded-none border-none z-[100] !left-0 !top-0 !transform-none"
              : "p-0 sm:max-w-2xl max-h-[85vh]"
          )}
          showCloseButton={showMainDialogCloseButton}
          onInteractOutside={(event) => {
            if (viewMode === 'form' && isFormDirty && !editorFullScreen && !isSubmittingDoc) {
              event.preventDefault();
              toast({
                title: "Unsaved Changes",
                description: "You have unsaved content. Click 'Cancel Form' or save changes.",
              });
            }
          }}
          onEscapeKeyDown={(event) => {
            if (editorFullScreen && viewMode === 'form') {
              toggleEditorFullScreen();
              event.preventDefault();
            } else if (viewMode === 'form' && isFormDirty && !isSubmittingDoc) {
              event.preventDefault();
              toast({
                title: "Unsaved Changes",
                description: "You have unsaved content. Click 'Cancel Form' or save changes.",
              });
            }
          }}
        >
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

          <div className={cn(
             "flex-1 flex flex-col min-h-0",
             (editorFullScreen && viewMode === 'form') ? "overflow-hidden" : "overflow-y-auto"
          )}>
            <div className={cn(
               (editorFullScreen && viewMode === 'form') ? "flex-1 flex flex-col min-h-0 h-full" : "p-6 space-y-6"
            )}>
              {viewMode === 'list' && !editorFullScreen && (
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
                  "space-y-3",
                  editorFullScreen ? "flex-1 flex flex-col min-h-0 h-full" : "p-4 border rounded-md bg-muted/30"
                )}>
                  <h3 className="text-lg font-semibold flex items-center">
                    {currentDocumentForForm ? <Edit3 className="mr-2 h-5 w-5 text-primary" /> : <FilePlus2 className="mr-2 h-5 w-5 text-primary" />}
                    {currentDocumentForForm ? `Edit Document: ${currentDocumentForForm.fileName}` : "Add New Document"}
                  </h3>

                  {/* Form Inputs - Name & Description (conditionally hidden in full screen) */}
                  {!(editorFullScreen) && (
                    <>
                      <div className="space-y-1.5">
                        <Label htmlFor="formDocNameDialogProjectDocs">Document Name/Title *</Label>
                        <Input
                          id="formDocNameDialogProjectDocs"
                          value={formDocumentName}
                          onChange={(e) => onFormNameChange(e.target.value)}
                          placeholder="Document Name/Title *"
                          disabled={isSubmittingDoc}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="formDocDescriptionDialog">Description (Optional)</Label>
                        <Textarea
                          id="formDocDescriptionDialog"
                          value={formDocumentDescription}
                          onChange={(e) => onFormDescriptionChange(e.target.value)}
                          placeholder="Briefly describe the document..."
                          rows={2}
                          disabled={isSubmittingDoc}
                        />
                      </div>
                    </>
                  )}
                  {/* Show title input in fullscreen as well, but smaller if description is hidden */}
                   {(editorFullScreen) && (
                     <div className={cn("space-y-1.5", editorFullScreen && "p-4 pb-2 border-b bg-background shrink-0 flex items-center gap-2")}>
                        <Input
                          id="formDocNameDialogProjectDocsFs"
                          value={formDocumentName}
                          onChange={(e) => onFormNameChange(e.target.value)}
                          placeholder="Document Name/Title *"
                          disabled={isSubmittingDoc}
                          className={cn(editorFullScreen && "h-9 text-base flex-grow")}
                        />
                      </div>
                   )}


                  <div className={cn(
                    "space-y-1.5",
                    editorFullScreen ? "flex-1 flex flex-col min-h-0" : ""
                  )}>
                    {!(editorFullScreen) && <Label htmlFor="formDocTextContentDialogProjectDocs">Text Content</Label>}
                    <RichTextEditor
                        content={formDocumentTextContent || "<p></p>"}
                        onChange={onFormTextContentChange}
                        editable={!isSubmittingDoc}
                        isFullScreen={editorFullScreen}
                        onToggleFullScreen={toggleEditorFullScreen}
                        className={cn(editorFullScreen && "border-0 shadow-none rounded-none")}
                    />
                  </div>

                  {/* Form Actions - Save/Cancel (only if not full screen) */}
                  {!editorFullScreen && (
                    <div className="flex justify-end gap-2 pt-3">
                      <Button variant="outline" onClick={handleCancelForm} disabled={isSubmittingDoc}>
                        Cancel Form
                      </Button>
                      <Button onClick={handleFormSubmit} disabled={isSubmittingDoc || !formDocumentName.trim()}>
                        {isSubmittingDoc && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {isSubmittingDoc ? (currentDocumentForForm ? "Updating..." : "Adding...") : (currentDocumentForForm ? "Update Document" : "Add Document")}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Main Dialog Footer (shown when not in full-screen editor for the form) */}
          {!(editorFullScreen && viewMode === 'form') && (
            <DialogFooter className="shrink-0 p-6 pt-4 border-t">
              <Button variant="outline" onClick={() => internalOnCloseDialog()}>
                Close Dialog
              </Button>
            </DialogFooter>
          )}

          {/* Special Footer for Full-Screen Editor when form is active */}
          {(editorFullScreen && viewMode === 'form') && (
            <div className="shrink-0 p-4 border-t bg-background flex justify-end gap-2">
                <Button variant="outline" onClick={toggleEditorFullScreen} disabled={isSubmittingDoc}>
                    Exit Full Screen
                </Button>
                <Button onClick={handleFormSubmit} disabled={isSubmittingDoc || !formDocumentName.trim()}>
                  {isSubmittingDoc && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isSubmittingDoc ? (currentDocumentForForm ? "Updating..." : "Adding...") : (currentDocumentForForm ? "Update Document" : "Add Document")}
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

    