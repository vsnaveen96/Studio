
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
  getProjectDocumentsFromFirestore
} from "@/lib/mock-data";
import type { Project, User, ProjectDocument } from "@/types";
import { Loader2, FileText, Trash2, Download, LinkIcon, FilePlus2, ImageUp } from "lucide-react"; // Added ImageUp
import { format, parseISO } from "date-fns"; // Added parseISO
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
import { cn } from "@/lib/utils";
import Image from "next/image"; // For displaying uploaded image preview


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
  const [newDocumentTextContent, setNewDocumentTextContent] = useState(""); // For text content
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [isSubmittingDoc, setIsSubmittingDoc] = useState(false);
  const { toast } = useToast();

  const [docToDelete, setDocToDelete] = useState<ProjectDocument | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (isOpen && project && phaseId && category) {
      setIsLoadingDocs(true);
      getProjectDocumentsFromFirestore(project.id, phaseId, category.id)
        .then(setDocuments)
        .catch(error => {
          console.error(`Error fetching documents for ${project.id}/phases/${phaseId}/${category.id}:`, error);
          if (error.code === 'permission-denied' || error.code === 'PERMISSION_DENIED') { // Check both casings
             toast({ title: "Access Denied", description: "You don't have permission to view documents in this category for this phase.", variant: "destructive" });
          } else {
             toast({ title: "Error Loading Documents", description: "Could not load documents.", variant: "destructive" });
          }
          setDocuments([]);
        })
        .finally(() => setIsLoadingDocs(false));
    } else {
      setDocuments([]); // Clear documents if dialog is not open or props are missing
    }
  }, [isOpen, project?.id, phaseId, category?.id, toast]); // Added project?.id to dependencies

  const handleImageFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast({ title: "Image Too Large", description: "Please select an image smaller than 5MB.", variant: "destructive" });
        return;
      }
      setSelectedImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setSelectedImageFile(null);
      setImagePreview(null);
    }
  };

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
    const docPayload = {
      fileName: newDocumentName.trim(),
      description: newDocumentDescription.trim() || null,
      textContent: newDocumentTextContent.trim() || null,
      uploadedBy: currentUser.id,
      uploadedByName: currentUser.name,
    };

    try {
      await addProjectDocumentToFirestore(project.id, phaseId, category.id, docPayload, selectedImageFile);
      toast({ title: "Document Added", description: `${newDocumentName.trim()} added successfully.` });
      setNewDocumentName("");
      setNewDocumentDescription("");
      setNewDocumentTextContent("");
      setSelectedImageFile(null);
      setImagePreview(null);
      if(imageInputRef.current) imageInputRef.current.value = "";
      // Documents list will refresh via useEffect listener if it's set up for Firestore, or refetch here
      const updatedDocs = await getProjectDocumentsFromFirestore(project.id, phaseId, category.id);
      setDocuments(updatedDocs);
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
       const updatedDocs = await getProjectDocumentsFromFirestore(project.id, phaseId, category.id);
      setDocuments(updatedDocs);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete document.", variant: "destructive" });
    } finally {
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
      setDocToDelete(null);
    }
  };

  const canManageDocs = currentUser && (currentUser.email === "ceo@saraswate.com" || currentUser.roles?.includes("CTO"));

  const resetFormAndClose = () => {
    setNewDocumentName("");
    setNewDocumentDescription("");
    setNewDocumentTextContent("");
    setSelectedImageFile(null);
    setImagePreview(null);
    if(imageInputRef.current) imageInputRef.current.value = "";
    onClose();
  };


  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) {
        resetFormAndClose();
      }
    }}>
      <DialogContent className="flex flex-col max-h-[85vh] p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 p-6 pb-4 border-b">
          <DialogTitle>
            {category.title} for: {project.name}
            {project.phases?.find(p => p.id === phaseId) && ` (Phase: ${project.phases.find(p => p.id === phaseId)!.name})`}
          </DialogTitle>
          <DialogDescription>
            {category.description}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0">
            <div className="p-6 space-y-6">
                {canManageDocs && (
                <div className="p-4 border rounded-md bg-muted/30 space-y-3">
                    <h3 className="text-lg font-semibold flex items-center">
                        <FilePlus2 className="mr-2 h-5 w-5 text-primary" /> Add New Document
                    </h3>
                    <div className="space-y-1.5">
                        <Label htmlFor="newDocFileName">Document Name/Title *</Label>
                        <Input
                            id="newDocFileName"
                            value={newDocumentName}
                            onChange={(e) => setNewDocumentName(e.target.value)}
                            placeholder="e.g., Q1 Project Proposal"
                            disabled={isSubmittingDoc}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="newDocDescription">Description (Optional)</Label>
                        <Textarea
                            id="newDocDescription"
                            value={newDocumentDescription}
                            onChange={(e) => setNewDocumentDescription(e.target.value)}
                            placeholder="Briefly describe the document..."
                            rows={2}
                            disabled={isSubmittingDoc}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="newDocTextContent">Text Content (Optional)</Label>
                        <Textarea
                            id="newDocTextContent"
                            value={newDocumentTextContent}
                            onChange={(e) => setNewDocumentTextContent(e.target.value)}
                            placeholder="Enter main text content here..."
                            rows={4}
                            disabled={isSubmittingDoc}
                        />
                    </div>
                     <div className="space-y-1.5">
                        <Label htmlFor="imageUpload">Upload Image (Optional)</Label>
                        <Input
                            id="imageUpload"
                            type="file"
                            accept="image/*"
                            onChange={handleImageFileChange}
                            className="text-sm"
                            disabled={isSubmittingDoc}
                            ref={imageInputRef}
                        />
                        {imagePreview && (
                            <div className="mt-2 p-2 border rounded-md max-w-xs">
                                <Image src={imagePreview} alt="Image preview" width={150} height={150} className="object-contain rounded-md" />
                            </div>
                        )}
                        <p className="text-xs text-muted-foreground">Max 5MB. (JPG, PNG, GIF)</p>
                    </div>
                    <Button onClick={handleAddDocument} disabled={isSubmittingDoc || !newDocumentName.trim()}>
                    {isSubmittingDoc && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isSubmittingDoc ? "Adding..." : "Add Document"}
                    </Button>
                </div>
                )}

                <div className="mt-4">
                <h3 className="text-lg font-semibold mb-2">Existing Documents</h3>
                <div className="max-h-[300px] overflow-y-auto pr-2 -mr-2 space-y-3">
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
                                    <span className="text-sm font-medium text-foreground break-all" title={doc.fileName}>
                                      {doc.fileName}
                                    </span>
                                    {doc.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{doc.description}</p>}
                                    <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                                        <Avatar className="h-5 w-5">
                                            <AvatarImage src={undefined /* Placeholder for user who uploaded */} alt={doc.uploadedByName}/>
                                            <AvatarFallback className="text-xs">{doc.uploadedByName?.charAt(0).toUpperCase() || 'U'}</AvatarFallback>
                                        </Avatar>
                                        <span>{doc.uploadedByName} &bull; {doc.uploadedAt ? format(new Date(doc.uploadedAt), "PP") : 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                                {doc.imageDownloadURL && (
                                  <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
                                      <a href={doc.imageDownloadURL} target="_blank" rel="noopener noreferrer" title="View/Download Image">
                                          <Download className="h-4 w-4" />
                                      </a>
                                  </Button>
                                )}
                                {canManageDocs && (
                                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleOpenDeleteDialog(doc)} title="Delete document">
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                )}
                            </div>
                          </div>
                          {doc.textContent && (
                            <div className="mt-2 pt-2 border-t">
                                <p className="text-xs font-semibold text-muted-foreground mb-1">Content:</p>
                                <div className="text-sm bg-muted/20 p-2 rounded-md whitespace-pre-wrap break-words max-h-28 overflow-y-auto">
                                    {doc.textContent}
                                </div>
                            </div>
                          )}
                          {doc.imageDownloadURL && (
                            <div className="mt-2 pt-2 border-t">
                                <p className="text-xs font-semibold text-muted-foreground mb-1">Attached Image:</p>
                                <Image src={doc.imageDownloadURL} alt={doc.imageFileName || doc.fileName} width={100} height={100} className="rounded-md object-contain border" />
                            </div>
                          )}
                        </div>
                    ))
                    )}
                </div>
                </div>
            </div>
        </ScrollArea>

        <DialogFooter className="shrink-0 p-6 pt-4 border-t">
          <Button variant="outline" onClick={resetFormAndClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {docToDelete && (
        <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
            <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Delete Document?</AlertDialogTitle>
                <AlertDialogDesc>
                Are you sure you want to delete the document: <span className="font-semibold">{docToDelete.fileName}</span>?
                This will remove its metadata and any associated image from Firebase Storage. This action cannot be undone.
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
    </>
  );
}
