
"use client";

import React, { useState, useEffect, useCallback } from "react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { editProject } from "@/lib/mock-data";
import type { Project, User, ProjectPhase, ProjectPhaseStatus } from "@/types";
import { PROJECT_PHASE_STATUSES } from "@/types";
import { Loader2, PlusCircle, Edit3, Trash2, CalendarIcon, ArrowUp, ArrowDown, GripVertical } from "lucide-react";
import { format, parseISO, isValid } from "date-fns";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription as AlertDialogDescInternal, // Renamed to avoid conflict with DialogDescription
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card } from "@/components/ui/card";


interface ManagePhasesDialogProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  currentUser: User | null;
  onPhasesUpdated: () => void;
}

const newPhaseInitialState: Omit<ProjectPhase, 'id' | 'order'> = {
  name: "",
  description: "",
  startDate: null,
  endDate: null,
  status: "Not Started",
};


export function ManagePhasesDialog({ isOpen, onClose, project, currentUser, onPhasesUpdated }: ManagePhasesDialogProps) {
  const { toast } = useToast();
  const [currentPhases, setCurrentPhases] = useState<ProjectPhase[]>([]);
  const [initialPhasesOnOpen, setInitialPhasesOnOpen] = useState<ProjectPhase[]>([]);
  
  const [phaseToEdit, setPhaseToEdit] = useState<ProjectPhase | null>(null);
  const [originalPhaseBeforeEdit, setOriginalPhaseBeforeEdit] = useState<ProjectPhase | null>(null);
  
  const [newPhaseData, setNewPhaseData] = useState<Omit<ProjectPhase, 'id' | 'order'>>(newPhaseInitialState);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  const [phaseToDelete, setPhaseToDelete] = useState<ProjectPhase | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  
  const [isInlineFormDirty, setIsInlineFormDirty] = useState(false);

  useEffect(() => {
    if (isOpen && project) {
      const sortedPhases = [...(project.phases || [])].sort((a, b) => a.order - b.order);
      setCurrentPhases(sortedPhases);
      setInitialPhasesOnOpen(JSON.parse(JSON.stringify(sortedPhases)));
      setPhaseToEdit(null);
      setOriginalPhaseBeforeEdit(null);
      setNewPhaseData(newPhaseInitialState);
      setShowAddForm(false);
      setIsInlineFormDirty(false);
    }
  }, [isOpen, project]);

  const isPhaseListDirty = JSON.stringify(currentPhases) !== JSON.stringify(initialPhasesOnOpen);
  const isOverallDirty = isPhaseListDirty || isInlineFormDirty;


  const handleInputChange = (field: keyof Omit<ProjectPhase, 'id' | 'order'>, value: string | Date | null | ProjectPhaseStatus) => {
    setIsInlineFormDirty(true);
    if (phaseToEdit) {
      setPhaseToEdit(prev => prev ? { ...prev, [field]: value } : null);
    } else {
      setNewPhaseData(prev => ({ ...prev, [field]: value as any }));
    }
  };

  const handleAddOrUpdatePhase = () => {
    let targetPhaseData = phaseToEdit || newPhaseData;
    if (!targetPhaseData.name.trim()) {
      toast({ title: "Validation Error", description: "Phase name cannot be empty.", variant: "destructive" });
      return;
    }

    let updatedPhasesList: ProjectPhase[];
    if (phaseToEdit) {
      updatedPhasesList = currentPhases.map(p => p.id === phaseToEdit.id ? { ...phaseToEdit, name: targetPhaseData.name.trim(), description: targetPhaseData.description?.trim() || null } : p);
    } else {
      const newPhase: ProjectPhase = {
        id: `phase_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: targetPhaseData.name.trim(),
        description: targetPhaseData.description?.trim() || null,
        startDate: targetPhaseData.startDate,
        endDate: targetPhaseData.endDate,
        status: targetPhaseData.status,
        order: currentPhases.length > 0 ? Math.max(...currentPhases.map(p => p.order)) + 1 : 0,
      };
      updatedPhasesList = [...currentPhases, newPhase];
    }
    setCurrentPhases(updatedPhasesList.sort((a, b) => a.order - b.order));
    setPhaseToEdit(null);
    setOriginalPhaseBeforeEdit(null);
    setNewPhaseData(newPhaseInitialState);
    setShowAddForm(false);
    setIsInlineFormDirty(false);
  };

  const handleEditPhase = (phase: ProjectPhase) => {
    setPhaseToEdit(JSON.parse(JSON.stringify(phase)));
    setOriginalPhaseBeforeEdit(phase);
    setNewPhaseData(newPhaseInitialState);
    setShowAddForm(false);
    setIsInlineFormDirty(false);
  };

  const handleCancelInlineForm = () => {
    if (phaseToEdit && originalPhaseBeforeEdit) {
      setPhaseToEdit(null); 
    }
    setOriginalPhaseBeforeEdit(null);
    setShowAddForm(false);
    setNewPhaseData(newPhaseInitialState);
    setIsInlineFormDirty(false);
  };


  const handleOpenDeleteDialog = (phase: ProjectPhase) => {
    setPhaseToDelete(phase);
    setIsDeleteConfirmOpen(true);
  };

  const handleConfirmDeletePhase = () => {
    if (!phaseToDelete) return;
    setCurrentPhases(currentPhases.filter(p => p.id !== phaseToDelete.id).map((p, index) => ({ ...p, order: index })));
    setPhaseToDelete(null);
    setIsDeleteConfirmOpen(false);
  };

  const handleMovePhase = (phaseId: string, direction: 'up' | 'down') => {
    const index = currentPhases.findIndex(p => p.id === phaseId);
    if (index === -1) return;

    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === currentPhases.length - 1) return;

    const newIndex = direction === 'up' ? index - 1 : index + 1;
    const reorderedPhases = [...currentPhases];
    const [movedPhase] = reorderedPhases.splice(index, 1);
    reorderedPhases.splice(newIndex, 0, movedPhase);

    setCurrentPhases(reorderedPhases.map((p, idx) => ({ ...p, order: idx })));
  };

  const handleSaveChangesToDb = async () => {
    if (!currentUser || !project) return;
    if (showAddForm || phaseToEdit) { 
        toast({title: "Unsaved Phase Details", description: "Please save or cancel the current phase form before saving all changes.", variant: "default"});
        return;
    }
    setIsSubmitting(true);
    try {
      await editProject(
        currentUser,
        project.id,
        project.name,
        project.description,
        project.members,
        project.columns,
        project.docCategoryAccess,
        project.dueDate,
        currentPhases
      );
      toast({ title: "Project Phases Updated", description: "Changes to project phases have been saved." });
      onPhasesUpdated();
      onClose(); 
    } catch (error: any) {
      toast({ title: "Error Saving Phases", description: error.message || "Could not save phase changes.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const renderPhaseForm = (data: Omit<ProjectPhase, 'id' | 'order'> | ProjectPhase, isEditing: boolean) => {
     const currentData = data as ProjectPhase; 
     return (
        <div className="p-4 border rounded-md bg-card shadow-sm space-y-3 my-4">
            <h3 className="text-lg font-semibold">{isEditing ? `Editing: ${originalPhaseBeforeEdit?.name || 'Phase'}` : "Add New Phase"}</h3>
             <div className="space-y-1.5">
                <Label htmlFor={isEditing ? `editPhaseName-${currentData.id}`: "newPhaseName"}>Phase Name *</Label>
                <Input
                    id={isEditing ? `editPhaseName-${currentData.id}`: "newPhaseName"}
                    value={currentData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="e.g., Design, Development"
                />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor={isEditing ? `editPhaseDesc-${currentData.id}`: "newPhaseDesc"}>Description (Optional)</Label>
                <Textarea
                    id={isEditing ? `editPhaseDesc-${currentData.id}`: "newPhaseDesc"}
                    value={currentData.description || ""}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    placeholder="Briefly describe this phase"
                    rows={2}
                />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                    <Label htmlFor={isEditing ? `editPhaseStart-${currentData.id}`: "newPhaseStart"}>Start Date</Label>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !currentData.startDate && "text-muted-foreground")}>
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {currentData.startDate && isValid(parseISO(currentData.startDate)) ? format(parseISO(currentData.startDate), "PPP") : <span>Pick a date</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                            <Calendar mode="single" selected={currentData.startDate ? parseISO(currentData.startDate) : undefined} onSelect={(date) => handleInputChange('startDate', date ? date.toISOString() : null)} initialFocus />
                        </PopoverContent>
                    </Popover>
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor={isEditing ? `editPhaseEnd-${currentData.id}`: "newPhaseEnd"}>End Date</Label>
                     <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !currentData.endDate && "text-muted-foreground")}>
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {currentData.endDate && isValid(parseISO(currentData.endDate)) ? format(parseISO(currentData.endDate), "PPP") : <span>Pick a date</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                            <Calendar mode="single" selected={currentData.endDate ? parseISO(currentData.endDate) : undefined} onSelect={(date) => handleInputChange('endDate', date ? date.toISOString() : null)} initialFocus />
                        </PopoverContent>
                    </Popover>
                </div>
            </div>
            <div className="space-y-1.5">
                <Label htmlFor={isEditing ? `editPhaseStatus-${currentData.id}`: "newPhaseStatus"}>Status</Label>
                <Select value={currentData.status} onValueChange={(value) => handleInputChange('status', value as ProjectPhaseStatus)}>
                    <SelectTrigger id={isEditing ? `editPhaseStatus-${currentData.id}`: "newPhaseStatus"}>
                        <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                        {PROJECT_PHASE_STATUSES.map(status => (
                            <SelectItem key={status} value={status}>{status}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <div className="flex justify-end gap-2 mt-2">
                <Button variant="outline" onClick={handleCancelInlineForm}>Cancel</Button>
                <Button onClick={handleAddOrUpdatePhase} disabled={!isInlineFormDirty && isEditing}>
                    {isEditing ? "Update Phase" : "Add Phase"}
                </Button>
            </div>
        </div>
    );
  };

  const handleDialogCloseAttempt = () => {
    if (isOverallDirty) {
        // Let onInteractOutside handle it if it's an outside click
        // For 'X' or Escape, the user might expect it to close, so we allow it but they'd lose changes.
        // Or, we could add a specific confirmation here. For now, aligning with onInteractOutside logic for consistency.
        // If onOpenChange itself is preventing closure, then we need to ensure onClose is called to reset states.
        // The current onOpenChange only calls onClose if not dirty.
    } else {
        onClose(); // This resets states as intended
    }
  };


  return (
    <>
    <Dialog 
        open={isOpen} 
        onOpenChange={(open) => {
            if (!open) { // If attempting to close
                if (isOverallDirty) {
                    // If onInteractOutside didn't prevent it (e.g., user pressed Esc or 'X'),
                    // we still need to decide if we should truly close and reset.
                    // For now, the toast from onInteractOutside is the main guard for outside clicks.
                    // The 'Cancel All' button or saving successfully handles resetting.
                    // 'X' or Esc will currently close it even if dirty, which might be acceptable for those explicit actions.
                    // To prevent 'X'/Esc closure if dirty, more complex logic on `onOpenChange` would be needed,
                    // possibly involving a separate confirmation.
                    // For now, let's assume onClose is fine to be called if the dialog is actually closing.
                     onClose(); // Call the original onClose to reset states
                } else {
                    onClose(); // If not dirty, standard close procedure
                }
            }
        }}
    >
      <DialogContent 
        className="flex flex-col max-h-[90vh] p-0 sm:max-w-2xl"
        onInteractOutside={(event) => {
          if (isOverallDirty) {
            event.preventDefault();
            toast({
              title: "Unsaved Changes",
              description: "You have unsaved changes. Please save or cancel the active form, or save all changes.",
            });
          }
        }}
      >
        <DialogHeader className="shrink-0 p-6 pb-4 border-b">
          <DialogTitle>Manage Phases for: {project.name}</DialogTitle>
          <DialogDescription>
            Define, edit, and reorder the phases for this project.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0">
          <div className="p-6 space-y-4">
            {currentPhases.length === 0 && !showAddForm && !phaseToEdit && (
              <p className="text-sm text-muted-foreground text-center py-4">No phases defined yet. Click "Add New Phase" to start.</p>
            )}

            {currentPhases.map((phase, index) => (
                phaseToEdit && phaseToEdit.id === phase.id
                ? React.cloneElement(renderPhaseForm(phaseToEdit, true) as React.ReactElement, { key: phaseToEdit.id })
                : (
                <Card key={phase.id} className="p-3 space-y-1.5 bg-background">
                  <div className="flex justify-between items-start">
                    <h4 className="font-semibold text-md pt-0.5">{phase.name}</h4>
                    <div className="flex items-center gap-0.5">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleMovePhase(phase.id, 'up')} disabled={index === 0 || !!phaseToEdit || showAddForm}><ArrowUp className="h-4 w-4"/></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleMovePhase(phase.id, 'down')} disabled={index === currentPhases.length - 1 || !!phaseToEdit || showAddForm}><ArrowDown className="h-4 w-4"/></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEditPhase(phase)} disabled={!!phaseToEdit || showAddForm}><Edit3 className="h-4 w-4"/></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleOpenDeleteDialog(phase)} disabled={!!phaseToEdit || showAddForm}><Trash2 className="h-4 w-4"/></Button>
                    </div>
                  </div>
                  {phase.description && <p className="text-sm text-muted-foreground">{phase.description}</p>}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>Status: <span className="font-medium text-foreground">{phase.status}</span></span>
                    {phase.startDate && isValid(parseISO(phase.startDate)) && <span>Start: {format(parseISO(phase.startDate), "PP")}</span>}
                    {phase.endDate && isValid(parseISO(phase.endDate)) && <span>End: {format(parseISO(phase.endDate), "PP")}</span>}
                  </div>
                </Card>
                )
            ))}

            {showAddForm && !phaseToEdit && renderPhaseForm(newPhaseData, false)}
            
            {!showAddForm && !phaseToEdit && (
                <Button variant="outline" className="w-full mt-4" onClick={() => { setShowAddForm(true); setNewPhaseData(newPhaseInitialState); setPhaseToEdit(null); setIsInlineFormDirty(false); }}>
                    <PlusCircle className="mr-2 h-4 w-4" /> Add New Phase
                </Button>
            )}

          </div>
        </ScrollArea>

        <DialogFooter className="shrink-0 p-6 pt-4 border-t">
          <Button type="button" variant="outline" onClick={() => {
            if (isOverallDirty) {
                // Consider a confirmation dialog here if you want to be very safe
                toast({
                    title: "Unsaved Changes",
                    description: "You have unsaved changes. Closing will discard them.",
                    variant: "default"
                });
                // For now, we will proceed to call onClose which resets state based on isOpen & project effect.
            }
            onClose(); // Calls the original onClose to reset.
          }} disabled={isSubmitting}>
            Cancel All
          </Button>
          <Button 
            type="button" 
            onClick={handleSaveChangesToDb} 
            disabled={isSubmitting || (phaseToEdit !== null || showAddForm) || !isPhaseListDirty }
          >
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save All Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {phaseToDelete && (
      <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project Phase?</AlertDialogTitle>
            <AlertDialogDescInternal>
              Are you sure you want to delete the phase: <span className="font-semibold">{phaseToDelete.name}</span>? This action cannot be undone and will remove the phase from the list. Tasks within this phase will become general project tasks.
            </AlertDialogDescInternal>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPhaseToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDeletePhase} className="bg-destructive hover:bg-destructive/90">
              Delete Phase
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    )}
    </>
  );
}
