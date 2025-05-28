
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
  getProjectDocuments,
  deleteProjectDocumentMetadata,
} from "@/lib/mock-data";
import type { Project, User, ProjectDocument } from "@/types";
import { Loader2, UploadCloud, FileText, Trash2, Download } from "lucide-react";
import { format } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, off, query, orderByChild, type Unsubscribe } from "firebase/database";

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

// Firebase Storage would typically be imported and used here for actual uploads
// For now, we simulate and only manage metadata in RTDB.

export function ProjectDocumentsDialog({
  isOpen,
  onClose,
  project,
  category,
  currentUser,
}: ProjectDocumentsDialogProps) {
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [docToDelete, setDocToDelete] = useState<ProjectDocument | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);


  useEffect(() => {
    if (!isOpen || !project || !category) {
      setDocuments([]);
      return;
    }

    setIsLoadingDocs(true);
    const documentsPath = `project_documents/${project.id}/${category.id}`;
    const documentsQuery = query(dbRef(db, documentsPath), orderByChild('uploadedAt'));

    const unsubscribe = onValue(documentsQuery, (snapshot) => {
      const fetchedDocs: ProjectDocument[] = [];
      if (snapshot.exists()) {
        snapshot.forEach(childSnapshot => {
          fetchedDocs.push({ id: childSnapshot.key!, ...childSnapshot.val() });
        });
      }
      // Sort client-side as Firebase RTDB sorts ascending for timestamps by default with orderByChild
      setDocuments(fetchedDocs.sort((a, b) => (b.uploadedAt || 0) - (a.uploadedAt || 0)));
      setIsLoadingDocs(false);
    }, (error) => {
      console.error(`Error fetching documents for ${project.id}/${category.id}:`, error);
      toast({ title: "Error Loading Documents", description: "Could not load documents for this category.", variant: "destructive" });
      setDocuments([]);
      setIsLoadingDocs(false);
    });

    return () => {
      off(dbRef(db, documentsPath), 'value', unsubscribe);
    };
  }, [isOpen, project?.id, category?.id, toast]);


  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    } else {
      setSelectedFile(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !currentUser) {
      toast({ title: "No File", description: "Please select a file to upload.", variant: "destructive" });
      return;
    }
    setIsUploading(true);

    // **Actual Firebase Storage Upload Would Happen Here**
    const simulatedStoragePath = `project_documents/${project.id}/${category.id}/${selectedFile.name}`;
    const simulatedDownloadURL = `https://storage.googleapis.com/your-bucket/${simulatedStoragePath}`;

    try {
      const docPayload: Omit<ProjectDocument, 'id' | 'projectId' | 'categoryId'> = {
        fileName: selectedFile.name,
        storagePath: simulatedStoragePath,
        downloadURL: simulatedDownloadURL,
        uploadedBy: currentUser.id,
        uploadedByName: currentUser.name,
        uploadedAt: Date.now(),
        fileType: selectedFile.type,
        fileSize: selectedFile.size,
      };

      const trimmedDescription = description.trim();
      if (trimmedDescription) {
        (docPayload as any).description = trimmedDescription;
      }

      await addProjectDocumentMetadata(project.id, category.id, docPayload);
      toast({ title: "Document Info Saved", description: `${selectedFile.name} metadata saved. (File upload not implemented yet)` });
      
      setSelectedFile(null);
      setDescription("");
      if(fileInputRef.current) fileInputRef.current.value = "";
      // Real-time listener will update the list
    } catch (error) {
      console.error("Error saving document metadata:", error);
      toast({ title: "Error", description: "Could not save document information.", variant: "destructive" });
    } finally {
      setIsUploading(false);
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
      await deleteProjectDocumentMetadata(project.id, category.id, docToDelete.id);
      toast({ title: "Document Info Deleted", description: `${docToDelete.fileName} metadata removed. (File deletion from storage not implemented yet)` });
      // Real-time listener will update the list
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete document info.", variant: "destructive" });
    } finally {
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
      setDocToDelete(null);
    }
  };

  const canManageDocs = currentUser && (currentUser.email === "ceo@saraswate.com" || currentUser.roles?.includes("CTO"));


  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) {
        setSelectedFile(null);
        setDescription("");
        if(fileInputRef.current) fileInputRef.current.value = "";
        onClose();
      }
    }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>
            {category.title} for: {project.name}
          </DialogTitle>
          <DialogDescription>{category.description}</DialogDescription>
        </DialogHeader>

        {canManageDocs && (
            <div className="mt-4 p-4 border rounded-md bg-muted/30">
            <h3 className="text-lg font-semibold mb-3 flex items-center">
                <UploadCloud className="mr-2 h-5 w-5 text-primary" /> Upload New Document
            </h3>
            <div className="space-y-3">
                <div>
                <Label htmlFor="docFile">Select File</Label>
                <Input id="docFile" type="file" onChange={handleFileChange} ref={fileInputRef} disabled={isUploading} />
                </div>
                <div>
                <Label htmlFor="docDescription">Description (Optional)</Label>
                <Textarea
                    id="docDescription"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Briefly describe the document..."
                    rows={2}
                    disabled={isUploading}
                />
                </div>
                <Button onClick={handleUpload} disabled={isUploading || !selectedFile}>
                {isUploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isUploading ? "Uploading..." : "Upload Document Info"}
                </Button>
                 <p className="text-xs text-muted-foreground">Note: Actual file upload to cloud storage is not yet implemented in this prototype.</p>
            </div>
            </div>
        )}

        <div className="mt-6 flex-grow min-h-0">
          <h3 className="text-lg font-semibold mb-3">Existing Documents</h3>
          <ScrollArea className="h-72 border rounded-md"> {/* Adjust height as needed */}
            <div className="p-3 space-y-3">
              {isLoadingDocs ? (
                <div className="flex justify-center items-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : documents.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No documents found in this category.
                </p>
              ) : (
                documents.map((doc) => (
                  <div key={doc.id} className="p-3 rounded-md border bg-card flex items-start justify-between gap-3 hover:shadow-sm transition-shadow">
                    <div className="flex items-start gap-3">
                        <FileText className="h-6 w-6 mt-1 text-primary shrink-0" />
                        <div>
                        <a
                            href={doc.downloadURL}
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
                            {doc.fileSize && <span>&bull; {(doc.fileSize / 1024).toFixed(1)} KB</span>}
                        </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                         <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
                            <a href={doc.downloadURL} target="_blank" rel="noopener noreferrer" title="Download document">
                                <Download className="h-4 w-4" />
                            </a>
                        </Button>
                        {canManageDocs && (
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleOpenDeleteDialog(doc)} title="Delete document metadata">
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
          <Button variant="outline" onClick={() => {
             setSelectedFile(null);
             setDescription("");
             if(fileInputRef.current) fileInputRef.current.value = "";
             onClose();
          }}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {docToDelete && (
        <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
            <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Delete Document Info?</AlertDialogTitle>
                <AlertDialogDescription>
                Are you sure you want to delete the metadata for <span className="font-semibold">{docToDelete.fileName}</span>?
                This will not delete the actual file from storage in this prototype.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setDocToDelete(null)} disabled={isDeleting}>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirmDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete Info
                </AlertDialogAction>
            </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )}
    </>
  );
}
