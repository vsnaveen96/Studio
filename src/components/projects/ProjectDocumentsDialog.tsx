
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
  const [isSubmittingDoc, setIsSubmittingDoc] = useState(false);

  const { toast } = useToast();

  const [docToDelete, setDocToDelete] = useState<ProjectDocument | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const documentsListenerUnsubscribeRef = useRef<Unsubscribe | null>(null);

  useEffect(() => {
    if (!isOpen || !project || !phaseId || !category) { 
      setDocuments([]);
      if (documentsListenerUnsubscribeRef.current) {
        documentsListenerUnsubscribeRef.current();
        documentsListenerUnsubscribeRef.current = null;
      }
      return;
    }

    setIsLoadingDocs(true);
    const documentsPath = `project_documents_by_phase/${project.id}/${phaseId}/${category.id}`;
    const documentsQuery = query(dbRef(db, documentsPath), orderByChild('uploadedAt'));

    documentsListenerUnsubscribeRef.current = onValue(documentsQuery, (snapshot) => {
      const fetchedDocs: ProjectDocument[] = [];
      if (snapshot.exists()) {
        snapshot.forEach(childSnapshot => {
          fetchedDocs.push({
            id: childSnapshot.key!,
            projectId: project.id,
            phaseId: phaseId, 
            categoryId: category.id,
            ...childSnapshot.val()
          });
        });
      }
      setDocuments(fetchedDocs.sort((a, b) => (b.uploadedAt || 0) - (a.uploadedAt || 0)));
      setIsLoadingDocs(false);
    }, (error) => {
      console.error(`Error fetching documents for ${project.id}/phases/${phaseId}/${category.id}:`, error);
      if (error.code === 'PERMISSION_DENIED') {
         toast({ title: "Access Denied", description: "You don't have permission to view documents in this category for this phase.", variant: "destructive" });
      } else {
         toast({ title: "Error Loading Documents", description: "Could not load documents for this phase category.", variant: "destructive" });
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
  }, [isOpen, project?.id, phaseId, category?.id, toast]);


  const handleAddDocumentReference = async () => {
    if (!newDocumentName.trim()) {
      toast({ title: "Missing Information", description: "Please provide a file name.", variant: "destructive" });
      return;
    }
    if (!phaseId) {
        toast({ title: "Phase Missing", description: "Cannot add document reference without a phase context.", variant: "destructive" });
        return;
    }
    setIsSubmittingDoc(true);
    const docPayload: Pick<ProjectDocument, 'fileName' | 'description' | 'uploadedBy' | 'uploadedByName'> = {
      fileName: newDocumentName.trim(),
      description: newDocumentDescription.trim() || null,
      uploadedBy: currentUser.id,
      uploadedByName: currentUser.name,
    };

    try {
      await addProjectDocumentMetadata(project.id, phaseId, category.id, docPayload);
      toast({ title: "Document Reference Added", description: `${newDocumentName.trim()} reference added. You can link the actual file later.` });
      setNewDocumentName("");
      setNewDocumentDescription("");
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Could not add document reference.", variant: "destructive" });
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
      await deleteProjectDocumentMetadata(project.id, docToDelete.phaseId, category.id, docToDelete.id);
      toast({ title: "Document Reference Deleted", description: `${docToDelete.fileName} reference has been removed.` });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete document reference.", variant: "destructive" });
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

        <div className="flex-1 min-h-0 overflow-y-scroll">
            <div className="p-6 space-y-6">
                {canManageDocs && (
                <div className="p-4 border rounded-md bg-muted/30 space-y-3">
                    <h3 className="text-lg font-semibold flex items-center">
                        <FilePlus2 className="mr-2 h-5 w-5 text-primary" /> Add Document Reference
                    </h3>
                    <div className="space-y-1.5">
                        <Label htmlFor="newDocFileName">Document Name *</Label>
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
                    <Button onClick={handleAddDocumentReference} disabled={isSubmittingDoc || !newDocumentName.trim()}>
                    {isSubmittingDoc && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isSubmittingDoc ? "Adding..." : "Add Document Reference"}
                    </Button>
                </div>
                )}

                <div className="mt-4">
                <h3 className="text-lg font-semibold mb-2">Linked Document References</h3>
                <div className="max-h-[300px] overflow-y-auto pr-2 -mr-2 space-y-3">
                    {isLoadingDocs ? (
                    <div className="flex justify-center items-center py-10">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    </div>
                    ) : documents.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                        No document references found in this category for this phase.
                    </p>
                    ) : (
                    documents.map((doc) => (
                        <div key={doc.id} className="p-3 rounded-md border bg-card flex items-start justify-between gap-3 hover:shadow-sm transition-shadow">
                        <div className="flex items-start gap-3 flex-grow min-w-0">
                            <FileText className="h-6 w-6 mt-1 text-primary shrink-0" />
                            <div className="flex-grow min-w-0">
                            <a
                                href={doc.downloadURL || "#"}
                                target={doc.downloadURL ? "_blank" : "_self"}
                                rel="noopener noreferrer"
                                className={cn(
                                    "text-sm font-medium text-primary hover:underline break-all",
                                    !doc.downloadURL && "cursor-not-allowed opacity-70"
                                )}
                                title={doc.fileName}
                                onClick={(e) => !doc.downloadURL && e.preventDefault()}
                            >
                                {doc.fileName}
                            </a>
                            {doc.status === "pending_url" && <span className="text-xs text-amber-500 ml-2">(Link Pending)</span>}
                            {doc.status === "error_linking" && <span className="text-xs text-red-500 ml-2">(Error)</span>}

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
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                asChild={!!doc.downloadURL}
                                disabled={!doc.downloadURL}
                            >
                                <a
                                    href={doc.downloadURL || undefined}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open document"
                                >
                                    <Download className="h-4 w-4" />
                                </a>
                            </Button>
                            {canManageDocs && (
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleOpenDeleteDialog(doc)} title="Delete document reference">
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            )}
                        </div>
                        </div>
                    ))
                    )}
                </div>
                </div>
            </div>
        </div>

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
                <AlertDialogTitle>Delete Document Reference?</AlertDialogTitle>
                <AlertDialogDesc>
                Are you sure you want to delete the reference for <span className="font-semibold">{docToDelete.fileName}</span>?
                This will only remove the reference from this application, not the actual file if it exists elsewhere.
                </AlertDialogDesc>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setDocToDelete(null)} disabled={isDeleting}>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirmDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete Reference
                </AlertDialogAction>
            </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )}
    </>
  );
}
