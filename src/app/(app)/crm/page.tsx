
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Briefcase, PlusCircle, MoreHorizontal, Edit, Trash2, Loader2 } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { getLeads } from "@/lib/mock-data";
import type { Lead } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { AddLeadDialog } from "@/components/crm/AddLeadDialog";
// Placeholder for EditLeadDialog and deleteLead function
// import { EditLeadDialog } from "@/components/crm/EditLeadDialog";
// import { deleteLead } from "@/lib/mock-data";

export default function CrmPage() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddLeadDialogOpen, setIsAddLeadDialogOpen] = useState(false);
  // const [leadToEdit, setLeadToEdit] = useState<Lead | null>(null);
  // const [leadToDelete, setLeadToDelete] = useState<Lead | null>(null);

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

  const handleLeadAdded = () => {
    fetchLeads(); // Refetch leads after a new one is added
  };

  // Placeholder functions for edit and delete
  // const handleOpenEditDialog = (lead: Lead) => setLeadToEdit(lead);
  // const handleOpenDeleteDialog = (lead: Lead) => setLeadToDelete(lead);
  // const handleConfirmDelete = async () => { /* ... */ };

  const getStatusBadgeVariant = (status: Lead['status']) => {
    switch (status) {
      case 'Lead': return 'outline';
      case 'Contacted': return 'default'; // Using primary color
      case 'In Discussion': return 'secondary';
      case 'Negotiation': return 'default'; // Using primary color, more intense
      case 'Deal Closed': return 'default'; // Solid green if we had one, or primary
      case 'Customer': return 'default'; // Solid green or primary
      case 'Dropped': return 'destructive';
      default: return 'outline';
    }
  };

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
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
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
                      <TableCell>{lead.email || '-'}</TableCell>
                      <TableCell>{lead.phone || '-'}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(lead.status)} className={lead.status === 'Deal Closed' || lead.status === 'Customer' ? 'bg-green-600 hover:bg-green-600/90 text-white border-transparent' : ''}>
                            {lead.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {lead.lastContactDate ? format(new Date(lead.lastContactDate), "PP") : '-'}
                        {lead.lastContactBy && currentUser?.id === lead.lastContactBy ? ' (You)' : ''}
                      </TableCell>
                      <TableCell className="text-right">
                        {/* Placeholder for actions */}
                        <Button variant="ghost" size="icon" disabled>
                          <MoreHorizontal className="h-4 w-4" />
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
          onLeadAdded={handleLeadAdded}
          currentUser={currentUser}
        />
      )}

      {/* Placeholder for EditLeadDialog */}
      {/* {leadToEdit && currentUser && (
        <EditLeadDialog
          isOpen={!!leadToEdit}
          onClose={() => setLeadToEdit(null)}
          onLeadUpdated={handleLeadUpdated}
          lead={leadToEdit}
          currentUser={currentUser}
        />
      )} */}

      {/* Placeholder for Delete Confirmation Dialog */}
      {/* {leadToDelete && ( ... AlertDialog ... )} */}
    </>
  );
}
