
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import {
  addProjectDocumentMetadata,
  deleteProjectDocumentMetadata,
} from "@/lib/mock-data";
import type { Project, User, ProjectDocument } from "@/types";
import { Loader2, UploadCloud, FileText, Trash2, Download, Link as LinkIcon, FilePlus2 } from "lucide-react";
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
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, off, query, orderByChild, type Unsubscribe } from "firebase/database";
// SiteSettingsContext is not used here anymore to display the folder URL.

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
  category: DocCategory;
  currentUser: User;
}

export function ProjectDocumentsDialog({
  isOpen,
  onClose,
  project,
  category,
  currentUser,
}: ProjectDocumentsDialogProps) {
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  
  const [newDocumentName, setNewDocumentName] = useState("");
  const [newDocumentDescription, setNewDocumentDescription] = useState("");
  const [isSubmittingDoc, setIsSubmittingDoc] = useState(false);
  
  const { toast } = useToast();

  const [docToDelete, setDocToDelete] = useState<ProjectDocument | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const documentsListenerUnsubscribeRef = useRef<Unsubscribe | null>(null);

  useEffect(() => {
    if (!isOpen || !project || !category) {
      setDocuments([]);
      if (documentsListenerUnsubscribeRef.current) {
        documentsListenerUnsubscribeRef.current();
        documentsListenerUnsubscribeRef.current = null;
      }
      return;
    }

    setIsLoadingDocs(true);
    const documentsPath = `project_documents/${project.id}/${category.id}`;
    const documentsQuery = query(dbRef(db, documentsPath), orderByChild('uploadedAt'));

    documentsListenerUnsubscribeRef.current = onValue(documentsQuery, (snapshot) => {
      const fetchedDocs: ProjectDocument[] = [];
      if (snapshot.exists()) {
        snapshot.forEach(childSnapshot => {
          fetchedDocs.push({ 
            id: childSnapshot.key!, 
            projectId: project.id,
            categoryId: category.id,
            ...childSnapshot.val() 
          });
        });
      }
      setDocuments(fetchedDocs.sort((a, b) => (b.uploadedAt || 0) - (a.uploadedAt || 0))); // Sort newest first
      setIsLoadingDocs(false);
    }, (error) => {
      console.error(`Error fetching documents for ${project.id}/${category.id}:`, error);
      if (error.code === 'PERMISSION_DENIED') {
         toast({ title: "Access Denied", description: "You don't have permission to view documents in this category.", variant: "destructive" });
      } else {
         toast({ title: "Error Loading Documents", description: "Could not load documents for this category.", variant: "destructive" });
      }
      setDocuments([]);
      setIsLoadingDocs(false);
    });

    return () => {
      if (documentsListenerUnsubscribeRef.current) {
        documentsListenerUnsubscribeRef.current();
        documentsListenerUnsubscribeRef.current = null;
      }
    };
  }, [isOpen, project?.id, category?.id, toast]);


  const handleCreateAndLinkDocument = async () => {
    if (!newDocumentName.trim()) {
      toast({ title: "Missing Information", description: "Please provide a file name.", variant: "destructive" });
      return;
    }

    setIsSubmittingDoc(true);

    // The actual Google Drive file creation & link generation would happen on a backend/Apps Script.
    // Here, we are just preparing the metadata for it.
    const docPayload: Omit<ProjectDocument, 'id' | 'projectId' | 'categoryId' | 'downloadURL'> & { downloadURL?: string } = {
      fileName: newDocumentName.trim(),
      // downloadURL will be set by addProjectDocumentMetadata (simulated for now)
      uploadedBy: currentUser.id,
      uploadedByName: currentUser.name,
      uploadedAt: Date.now(), // Client-side timestamp, serverTimestamp preferred in backend
    };

    const trimmedDescription = newDocumentDescription.trim();
    if (trimmedDescription) {
      docPayload.description = trimmedDescription;
    }

    try {
      // addProjectDocumentMetadata will now simulate the link generation.
      await addProjectDocumentMetadata(project.id, category.id, docPayload as Omit<ProjectDocument, 'id' | 'projectId' | 'categoryId'>);
      toast({ title: "Document Link Prepared", description: `${newDocumentName.trim()} metadata saved. Backend would create file.` });
      
      setNewDocumentName("");
      setNewDocumentDescription("");
    } catch (error: any) {
      console.error("Error saving document metadata:", error);
      toast({ title: "Error", description: error.message || "Could not save document metadata.", variant: "destructive" });
    } finally {
      setIsSubmittingDoc(false);
    }
  };

  const handleOpenDeleteDialog = (doc: ProjectDocument) => {
    setDocToDelete(doc);
    setIsDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!docToDelete) return;
    setIsDeleting(true);
    try {
      // This only deletes the metadata from RTDB.
      // Actual file deletion from Drive would need a backend/Apps Script.
      await deleteProjectDocumentMetadata(project.id, category.id, docToDelete.id);
      toast({ title: "Document Link Deleted", description: `${docToDelete.fileName} link has been removed.` });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete document link.", variant: "destructive" });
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
    onClose();
  };


  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) {
        resetFormAndClose();
      }
    }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>
            {category.title} for: {project.name}
          </DialogTitle>
          <DialogDescription>
            {category.description}
          </DialogDescription>
          {/* Removed the display of siteSettings.googleDriveDocFolderUrl */}
        </DialogHeader>

        {canManageDocs && (
            <div className="mt-4 p-4 border rounded-md bg-muted/30">
            <h3 className="text-lg font-semibold mb-3 flex items-center">
                <FilePlus2 className="mr-2 h-5 w-5 text-primary" /> Create and Link New Document
            </h3>
            <div className="space-y-3">
                <div>
                    <Label htmlFor="newDocFileName">Document Name *</Label>
                    <Input 
                        id="newDocFileName" 
                        value={newDocumentName} 
                        onChange={(e) => setNewDocumentName(e.target.value)}
                        placeholder="e.g., Q1 Project Proposal" 
                        disabled={isSubmittingDoc} 
                    />
                </div>
                <div>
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
                <Button onClick={handleCreateAndLinkDocument} disabled={isSubmittingDoc || !newDocumentName.trim()}>
                {isSubmittingDoc && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isSubmittingDoc ? "Processing..." : "Create and Link Document"}
                </Button>
            </div>
            </div>
        )}

        <div className="mt-6 flex-grow min-h-0">
          <h3 className="text-lg font-semibold mb-3">Linked Documents</h3>
          <ScrollArea className="h-72 border rounded-md">
            <div className="p-3 space-y-3">
              {isLoadingDocs ? (
                <div className="flex justify-center items-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : documents.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No documents linked in this category.
                </p>
              ) : (
                documents.map((doc) => (
                  <div key={doc.id} className="p-3 rounded-md border bg-card flex items-start justify-between gap-3 hover:shadow-sm transition-shadow">
                    <div className="flex items-start gap-3">
                        <FileText className="h-6 w-6 mt-1 text-primary shrink-0" />
                        <div>
                        <a
                            href={doc.downloadURL} // This will be the simulated Google Drive link
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-medium text-primary hover:underline"
                            title={doc.fileName}
                        >
                            {doc.fileName}
                        </a>
                        {doc.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{doc.description}</p>}
                        <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                            <Avatar className="h-5 w-5">
                                <AvatarImage src={undefined} alt={doc.uploadedByName}/>
                                <AvatarFallback className="text-xs">{doc.uploadedByName?.charAt(0).toUpperCase() || 'U'}</AvatarFallback>
                            </Avatar>
                            <span>{doc.uploadedByName} &bull; {format(new Date(doc.uploadedAt), "PP")}</span>
                        </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                         <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
                            <a href={doc.downloadURL} target="_blank" rel="noopener noreferrer" title="Open document in Google Drive">
                                <Download className="h-4 w-4" />
                            </a>
                        </Button>
                        {canManageDocs && (
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleOpenDeleteDialog(doc)} title="Delete document link">
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </div>

        <DialogFooter className="mt-auto pt-4 border-t">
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
                <AlertDialogTitle>Delete Document Link?</AlertDialogTitle>
                <AlertDialogDesc>
                Are you sure you want to delete the link for <span className="font-semibold">{docToDelete.fileName}</span>?
                This will only remove the link from this application, not the actual file from Google Drive.
                </AlertDialogDesc>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setDocToDelete(null)} disabled={isDeleting}>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirmDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete Link
                </AlertDialogAction>
            </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )}
    </>
  );
}
