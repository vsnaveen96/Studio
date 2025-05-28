
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Briefcase, PlusCircle, Edit, Trash2, Loader2, ChevronDown, ArrowUp, ArrowDown } from "lucide-react"; // Added ArrowUp, ArrowDown
import { useEffect, useState, useCallback } from "react";
import { getLeads, deleteLead as deleteLeadFromDB, updateLead } from "@/lib/mock-data";
import type { Lead, LeadStatus } from "@/types";
import { LEAD_STATUSES } from "@/types";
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
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuItem, // Added DropdownMenuItem
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox"; // Added Checkbox
import { Label } from "@/components/ui/label"; // Added Label

interface ColumnConfig {
  key: keyof Lead | 'leadIndex'; 
  label: string;
  defaultVisible: boolean;
}

// Define all available columns for the table and dropdown
const DEFAULT_COLUMN_CONFIGS: ColumnConfig[] = [
  { key: 'leadIndex', label: 'Lead ID', defaultVisible: true },
  { key: 'clientName', label: 'Client Name', defaultVisible: true },
  { key: 'companyName', label: 'Company', defaultVisible: true },
  { key: 'roleDesignation', label: 'Role/Designation', defaultVisible: false },
  { key: 'email', label: 'Email', defaultVisible: true },
  { key: 'phone', label: 'Phone', defaultVisible: false },
  { key: 'country', label: 'Country', defaultVisible: false },
  { key: 'status', label: 'Status', defaultVisible: true },
  { key: 'lastContactDate', label: 'Last Contact', defaultVisible: true },
  { key: 'createdAt', label: 'Created At', defaultVisible: true },
  { key: 'address', label: 'Address', defaultVisible: false },
  { key: 'notes', label: 'Notes', defaultVisible: false },
];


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

  const [updatingStatusLeadId, setUpdatingStatusLeadId] = useState<string | null>(null);

  // State for column order and visibility
  const [orderedColumns, setOrderedColumns] = useState<ColumnConfig[]>(DEFAULT_COLUMN_CONFIGS);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    const initialVisibility: Record<string, boolean> = {};
    DEFAULT_COLUMN_CONFIGS.forEach(col => {
      initialVisibility[col.key] = col.defaultVisible;
    });
    return initialVisibility;
  });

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
      fetchLeads(); 
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete lead.", variant: "destructive" });
    } finally {
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
      setLeadToDelete(null);
    }
  };

  const handleStatusChange = async (leadId: string, newStatus: LeadStatus) => {
    if (!currentUser) return;
    setUpdatingStatusLeadId(leadId);
    try {
      await updateLead(leadId, { status: newStatus }, currentUser.id);
      toast({ title: "Status Updated", description: `Lead status changed to ${newStatus}.` });
      setLeads(prevLeads => 
        prevLeads.map(lead => 
          lead.id === leadId ? { ...lead, status: newStatus } : lead
        )
      );
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update status.", variant: "destructive" });
      fetchLeads();
    } finally {
      setUpdatingStatusLeadId(null);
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

  const handleMoveColumn = (index: number, direction: 'up' | 'down') => {
    setOrderedColumns(currentColumns => {
      const newOrderedColumns = [...currentColumns];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= newOrderedColumns.length) {
        return newOrderedColumns; 
      }
      const temp = newOrderedColumns[index];
      newOrderedColumns[index] = newOrderedColumns[targetIndex];
      newOrderedColumns[targetIndex] = temp;
      return newOrderedColumns;
    });
  };

  // Helper function to render cell content based on column key
  const renderCellContent = (lead: Lead, columnKey: ColumnConfig['key'], leadIndex: number) => {
    switch (columnKey) {
      case 'leadIndex':
        return <span className="font-mono text-xs truncate" title={lead.id}>L-{leadIndex + 1}</span>;
      case 'clientName':
        return <span className="font-medium">{lead.clientName}</span>;
      case 'companyName':
        return lead.companyName || '-';
      case 'roleDesignation':
        return lead.roleDesignation || '-';
      case 'email':
        return lead.email || '-';
      case 'phone':
        return lead.phone || '-';
      case 'country':
        return lead.country || '-';
      case 'status':
        return (
          <Select
            value={lead.status}
            onValueChange={(newStatus) => handleStatusChange(lead.id, newStatus as LeadStatus)}
            disabled={updatingStatusLeadId === lead.id}
          >
            <SelectTrigger className="w-[160px] h-8 text-xs">
              {updatingStatusLeadId === lead.id && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
              <SelectValue placeholder="Set status" />
            </SelectTrigger>
            <SelectContent>
              {LEAD_STATUSES.map(statusVal => (
                <SelectItem key={statusVal} value={statusVal} className="text-xs">
                  {statusVal}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      case 'lastContactDate':
        return (
          <>
            {lead.lastContactDate ? format(new Date(lead.lastContactDate), "PP") : '-'}
            {lead.lastContactBy && currentUser?.id === lead.lastContactBy ? ' (You)' : ''}
          </>
        );
      case 'createdAt':
        return format(new Date(lead.createdAt), "PP pp");
      case 'address':
        return <span className="max-w-[150px] truncate" title={lead.address || undefined}>{lead.address || '-'}</span>;
      case 'notes':
        return <span className="max-w-[150px] truncate" title={lead.notes || undefined}>{lead.notes || '-'}</span>;
      default:
        return '-';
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
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  Columns <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Toggle & Order Columns</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {orderedColumns.map((column, index) => (
                  <DropdownMenuItem key={column.key} onSelect={(e) => e.preventDefault()} className="focus:bg-transparent p-1">
                    <div className="flex items-center justify-between w-full gap-1">
                      <div className="flex items-center flex-grow">
                        <Checkbox
                          id={`col-toggle-${column.key}`}
                          checked={visibleColumns[column.key]}
                          onCheckedChange={(checked) =>
                            setVisibleColumns((prev) => ({ ...prev, [column.key]: !!checked }))
                          }
                          className="mr-2 ml-1" // Added ml-1 for alignment
                        />
                        <Label htmlFor={`col-toggle-${column.key}`} className="text-sm font-normal cursor-pointer flex-grow truncate" title={column.label}>
                          {column.label}
                        </Label>
                      </div>
                      <div className="flex items-center space-x-0.5 shrink-0">
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleMoveColumn(index, 'up')} disabled={index === 0} title="Move up">
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleMoveColumn(index, 'down')} disabled={index === orderedColumns.length - 1} title="Move down">
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="default" onClick={() => setIsAddLeadDialogOpen(true)}>
              <PlusCircle className="mr-2 h-4 w-4" /> Add New Lead
            </Button>
          </div>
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
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {orderedColumns.map(colConfig => (
                        visibleColumns[colConfig.key] && <TableHead key={colConfig.key} className="whitespace-nowrap">{colConfig.label}</TableHead>
                      ))}
                      <TableHead className="text-right whitespace-nowrap">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leads.map((lead, leadIndex) => (
                      <TableRow key={lead.id}>
                        {orderedColumns.map(colConfig => (
                          visibleColumns[colConfig.key] && (
                            <TableCell key={`${lead.id}-${colConfig.key}`}>
                              {renderCellContent(lead, colConfig.key, leadIndex)}
                            </TableCell>
                          )
                        ))}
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
              </div>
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
