
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Briefcase, PlusCircle, MoreHorizontal, Edit, Trash2, Loader2 } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { getLeads, deleteLead as deleteLeadFromDB } from "@/lib/mock-data";
import type { Lead } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { AddLeadDialog } from "@/components/crm/AddLeadDialog";
import { EditLeadDialog } from "@/components/crm/EditLeadDialog";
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

export default function CrmPage() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddLeadDialogOpen, setIsAddLeadDialogOpen] = useState(false);
  
  const [leadToEdit, setLeadToEdit] = useState<Lead | null>(null);
  const [isEditLeadDialogOpen, setIsEditLeadDialogOpen] = useState(false);

  const [leadToDelete, setLeadToDelete] = useState<Lead | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchLeads = useCallback(async () => {
    setIsLoading(true);
    try {
      const fetchedLeads = await getLeads();
      setLeads(fetchedLeads);
    } catch (error: any) {
      console.error("Failed to fetch leads:", error);
      toast({ title: "Error", description: "Could not load leads.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleLeadAddedOrUpdated = () => {
    fetchLeads(); 
  };

  const handleOpenEditDialog = (lead: Lead) => {
    setLeadToEdit(lead);
    setIsEditLeadDialogOpen(true);
  };

  const handleOpenDeleteDialog = (lead: Lead) => {
    setLeadToDelete(lead);
    setIsDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!leadToDelete) return;
    setIsDeleting(true);
    try {
      await deleteLeadFromDB(leadToDelete.id);
      toast({ title: "Lead Deleted", description: `${leadToDelete.clientName} has been removed.` });
      fetchLeads(); // Refetch leads
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete lead.", variant: "destructive" });
    } finally {
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
      setLeadToDelete(null);
    }
  };

  const getStatusBadgeVariant = (status: Lead['status']) => {
    switch (status) {
      case 'Lead': return 'outline';
      case 'Contacted': return 'default'; 
      case 'In Discussion': return 'secondary';
      case 'Negotiation': return 'default'; 
      case 'Deal Closed': return 'default'; 
      case 'Customer': return 'default';
      case 'Dropped': return 'destructive';
      default: return 'outline';
    }
  };
  
  const getStatusBadgeColorClass = (status: Lead['status']) => {
    if (status === 'Deal Closed' || status === 'Customer') {
        return 'bg-green-600 hover:bg-green-600/90 text-white border-transparent';
    }
    if (status === 'Negotiation' || status === 'Contacted') {
        return 'bg-primary hover:bg-primary/90 text-primary-foreground border-transparent';
    }
    return '';
  }


  if (isLoading) {
    return (
      <div className="container mx-auto py-8">
        <div className="flex items-center justify-center min-h-[calc(100vh-12rem)]">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="container mx-auto py-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <Briefcase className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">CRM - Leads & Customers</h1>
          </div>
          <Button variant="default" onClick={() => setIsAddLeadDialogOpen(true)}>
            <PlusCircle className="mr-2 h-4 w-4" /> Add New Lead
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Leads Overview</CardTitle>
            <CardDescription>
              Manage your leads and customer relationships.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {leads.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">
                <p>No leads found. Click "Add New Lead" to get started.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client Name</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Role/Designation</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Country</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Contact</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leads.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell className="font-medium">{lead.clientName}</TableCell>
                      <TableCell>{lead.companyName || '-'}</TableCell>
                      <TableCell>{lead.roleDesignation || '-'}</TableCell>
                      <TableCell>{lead.email || '-'}</TableCell>
                      <TableCell>{lead.phone || '-'}</TableCell>
                      <TableCell>{lead.country || '-'}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(lead.status)} className={getStatusBadgeColorClass(lead.status)}>
                            {lead.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {lead.lastContactDate ? format(new Date(lead.lastContactDate), "PP") : '-'}
                        {lead.lastContactBy && currentUser?.id === lead.lastContactBy ? ' (You)' : ''}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => handleOpenEditDialog(lead)} title="Edit Lead">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleOpenDeleteDialog(lead)} title="Delete Lead" className="text-destructive hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {currentUser && (
        <AddLeadDialog
          isOpen={isAddLeadDialogOpen}
          onClose={() => setIsAddLeadDialogOpen(false)}
          onLeadAdded={handleLeadAddedOrUpdated}
          currentUser={currentUser}
        />
      )}

      {leadToEdit && currentUser && (
        <EditLeadDialog
          isOpen={isEditLeadDialogOpen}
          onClose={() => { setIsEditLeadDialogOpen(false); setLeadToEdit(null); }}
          onLeadUpdated={handleLeadAddedOrUpdated}
          lead={leadToEdit}
          currentUser={currentUser}
        />
      )}

      {leadToDelete && (
        <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This action will permanently delete the lead <span className="font-semibold">{leadToDelete.clientName}</span>.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setLeadToDelete(null)} disabled={isDeleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete Lead
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}

