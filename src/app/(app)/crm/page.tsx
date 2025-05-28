
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Briefcase, PlusCircle, Edit, Trash2, Loader2, ChevronDown, ArrowUp, ArrowDown, ListFilter, CheckSquare, MessageSquare } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation"; // Added useRouter
import { getLeads, deleteLead, updateLead, deleteMultipleLeadsFromDB, getUsers, updateMultipleLeadsStatus } from "@/lib/mock-data";
import type { Lead, LeadStatus, User } from "@/types";
import { LEAD_STATUSES } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { AddLeadDialog } from "@/components/crm/AddLeadDialog";
import { EditLeadDialog } from "@/components/crm/EditLeadDialog";
import { LeadCommentsDialog } from "@/components/crm/LeadCommentsDialog";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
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
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuPortal,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

const CEO_EMAIL = "ceo@saraswate.com";

interface ColumnConfig {
  key: keyof Lead | 'leadIndex' | 'select' | 'comments';
  label: string;
  defaultVisible: boolean;
  alwaysVisible?: boolean;
  isAction?: boolean;
}

const DEFAULT_COLUMN_CONFIGS: ColumnConfig[] = [
  { key: 'select', label: '', defaultVisible: true, alwaysVisible: true },
  { key: 'leadIndex', label: 'Lead ID', defaultVisible: true },
  { key: 'clientName', label: 'Client Name', defaultVisible: true },
  { key: 'companyName', label: 'Company', defaultVisible: true },
  { key: 'roleDesignation', label: 'Role/Designation', defaultVisible: true },
  { key: 'email', label: 'Email', defaultVisible: true },
  { key: 'phone', label: 'Phone', defaultVisible: false },
  { key: 'country', label: 'Country', defaultVisible: true },
  { key: 'comments', label: 'Follow-ups', defaultVisible: true },
  { key: 'status', label: 'Status', defaultVisible: true },
  { key: 'lastContactDate', label: 'Last Contact', defaultVisible: true },
  { key: 'createdAt', label: 'Created At', defaultVisible: true },
  { key: 'address', label: 'Address', defaultVisible: false },
  { key: 'notes', label: 'Notes', defaultVisible: false },
];

type TabValue = "activeLeads" | "customers" | "dropped";

export default function CrmPage() {
  const { currentUser, loading: authLoading } = useAuth(); // Added authLoading
  const router = useRouter();
  const { toast } = useToast();
  const [allLeads, setAllLeads] = useState<Lead[]>([]);
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]);
  const [isLoadingLeads, setIsLoadingLeads] = useState(true);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [isAddLeadDialogOpen, setIsAddLeadDialogOpen] = useState(false);
  const [leadToEdit, setLeadToEdit] = useState<Lead | null>(null);
  const [isEditLeadDialogOpen, setIsEditLeadDialogOpen] = useState(false);
  const [leadToDelete, setLeadToDelete] = useState<Lead | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [updatingStatusLeadId, setUpdatingStatusLeadId] = useState<string | null>(null);
  const [orderedColumns, setOrderedColumns] = useState<ColumnConfig[]>(DEFAULT_COLUMN_CONFIGS);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    const initialVisibility: Record<string, boolean> = {};
    DEFAULT_COLUMN_CONFIGS.forEach(col => {
      initialVisibility[col.key] = col.defaultVisible || col.alwaysVisible || false;
    });
    return initialVisibility;
  });
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkDeleteConfirmOpen, setIsBulkDeleteConfirmOpen] = useState(false);
  const [isBulkUpdatingStatus, setIsBulkUpdatingStatus] = useState(false);
  const [activeTab, setActiveTab] = useState<TabValue>("activeLeads");

  const [leadForComments, setLeadForComments] = useState<Lead | null>(null);
  const [isLeadCommentsDialogOpen, setIsLeadCommentsDialogOpen] = useState(false);

  // Access Control Effect
  useEffect(() => {
    if (!authLoading && currentUser) {
      const canAccess = currentUser.email === CEO_EMAIL || currentUser.role === 'CRM Manager';
      if (!canAccess) {
        toast({
          title: "Access Denied",
          description: "You do not have permission to view the CRM page.",
          variant: "destructive",
        });
        router.replace("/my-tasks");
      }
    } else if (!authLoading && !currentUser) {
      router.replace("/login"); // Should be handled by withAuth, but good to be safe
    }
  }, [currentUser, authLoading, router, toast]);


  const fetchData = useCallback(async () => {
    setIsLoadingLeads(true);
    setIsLoadingUsers(true);
    try {
      const fetchedLeads = await getLeads();
      setAllLeads(fetchedLeads);
    } catch (error: any) {
      console.error("Failed to fetch leads:", error);
      toast({ title: "Error", description: "Could not load leads.", variant: "destructive" });
    } finally {
      setIsLoadingLeads(false);
    }

    try {
      const users = await getUsers();
      setAllSystemUsers(users);
    } catch (error: any) {
      console.error("Failed to fetch users:", error);
      toast({ title: "Error", description: "Could not load users for display.", variant: "destructive" });
    } finally {
      setIsLoadingUsers(false);
    }
  }, [toast]);

  useEffect(() => {
    // Only fetch data if user has access
    if (currentUser && (currentUser.email === CEO_EMAIL || currentUser.role === 'CRM Manager')) {
      fetchData();
    }
  }, [fetchData, currentUser]);

  const handleLeadAddedOrUpdated = () => {
    fetchData();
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
      await deleteLead(leadToDelete.id);
      toast({ title: "Lead Deleted", description: `${leadToDelete.clientName} has been removed.` });
      setAllLeads(prevLeads => prevLeads.filter(l => l.id !== leadToDelete.id));
      setSelectedLeadIds(prevIds => prevIds.filter(id => id !== leadToDelete.id));
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete lead.", variant: "destructive" });
      fetchData();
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
      setAllLeads(prevLeads =>
        prevLeads.map(l =>
          l.id === leadId
            ? { ...l, status: newStatus }
            : l
        )
      );
      toast({ title: "Status Updated", description: `Lead status changed to ${newStatus}.` });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update status.", variant: "destructive" });
      fetchData(); // Re-fetch on error to ensure consistency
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
      const isFixed = (colKey: string) => colKey === 'select' || colKey === 'actions';
      
      const actualIndex = orderedColumns.findIndex(c => c.key === currentColumns[index].key);
      if (isFixed(orderedColumns[actualIndex].key)) return newOrderedColumns;

      let targetIndex = direction === 'up' ? actualIndex - 1 : actualIndex + 1;
      
      while(targetIndex >= 0 && targetIndex < newOrderedColumns.length && isFixed(newOrderedColumns[targetIndex].key)) {
        targetIndex = direction === 'up' ? targetIndex - 1 : targetIndex + 1;
      }

      if (targetIndex < 0 || targetIndex >= newOrderedColumns.length || isFixed(newOrderedColumns[targetIndex].key)) {
        return newOrderedColumns;
      }
      
      const temp = newOrderedColumns[actualIndex];
      newOrderedColumns[actualIndex] = newOrderedColumns[targetIndex];
      newOrderedColumns[targetIndex] = temp;
      return newOrderedColumns;
    });
  };

  const handleSelectLead = (leadId: string, checked: boolean) => {
    setSelectedLeadIds(prev =>
      checked ? [...prev, leadId] : prev.filter(id => id !== leadId)
    );
  };

  const handleSelectAllLeadsForTab = (checked: boolean, leadsInTab: Lead[]) => {
    if (checked) {
      const newSelectedIds = Array.from(new Set([...selectedLeadIds, ...leadsInTab.map(lead => lead.id)]));
      setSelectedLeadIds(newSelectedIds);
    } else {
      const idsInTabSet = new Set(leadsInTab.map(lead => lead.id));
      setSelectedLeadIds(selectedLeadIds.filter(id => !idsInTabSet.has(id)));
    }
  };

  const handleOpenBulkDeleteDialog = () => {
    if (selectedLeadIds.length === 0) {
      toast({ title: "No Leads Selected", description: "Please select leads to delete.", variant: "destructive"});
      return;
    }
    setIsBulkDeleteConfirmOpen(true);
  };

  const handleConfirmBulkDelete = async () => {
    setIsBulkDeleting(true);
    try {
      await deleteMultipleLeadsFromDB(selectedLeadIds);
      toast({ title: "Leads Deleted", description: `${selectedLeadIds.length} lead(s) have been removed.`});
      setAllLeads(prevLeads => prevLeads.filter(l => !selectedLeadIds.includes(l.id)));
      setSelectedLeadIds([]);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete selected leads.", variant: "destructive"});
      fetchData();
    } finally {
      setIsBulkDeleting(false);
      setIsBulkDeleteConfirmOpen(false);
    }
  };

  const handleBulkStatusUpdate = async (newStatus: LeadStatus) => {
    if (selectedLeadIds.length === 0) {
      toast({ title: "No Leads Selected", description: "Please select leads to update status.", variant: "destructive"});
      return;
    }
    if (!currentUser) return;

    setIsBulkUpdatingStatus(true);
    try {
      await updateMultipleLeadsStatus(selectedLeadIds, newStatus, currentUser.id);
      toast({ title: "Status Updated", description: `${selectedLeadIds.length} lead(s) status updated to ${newStatus}.`});
      setAllLeads(prevLeads =>
        prevLeads.map(lead =>
          selectedLeadIds.includes(lead.id) ? { ...lead, status: newStatus } : lead
        )
      );
      setSelectedLeadIds([]);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update status for selected leads.", variant: "destructive"});
      fetchData();
    } finally {
      setIsBulkUpdatingStatus(false);
    }
  };

  const handleViewLeadComments = (lead: Lead) => {
    setLeadForComments(lead);
    setIsLeadCommentsDialogOpen(true);
  };

  const activeLeadStatuses: LeadStatus[] = ['Lead', 'Contacted', 'In Discussion', 'Negotiation', 'Deal Closed'];
  const customerStatuses: LeadStatus[] = ['Customer'];
  const droppedStatuses: LeadStatus[] = ['Dropped'];

  const filteredLeadsForTabs = {
    activeLeads: allLeads.filter(lead => activeLeadStatuses.includes(lead.status)),
    customers: allLeads.filter(lead => customerStatuses.includes(lead.status)),
    dropped: allLeads.filter(lead => droppedStatuses.includes(lead.status)),
  };

  const renderCellContent = (lead: Lead, columnKey: ColumnConfig['key'], leadIndex: number, currentTabKey: TabValue) => {
    switch (columnKey) {
      case 'select':
        return (
          <Checkbox
            checked={selectedLeadIds.includes(lead.id)}
            onCheckedChange={(checked) => handleSelectLead(lead.id, !!checked)}
            aria-label={`Select lead ${lead.clientName}`}
          />
        );
      case 'leadIndex':
        let prefix = 'L-';
        if (currentTabKey === 'customers') prefix = 'C-';
        else if (currentTabKey === 'dropped') prefix = 'D-';
        return <span className="font-mono text-xs truncate" title={lead.id}>{prefix}{leadIndex + 1}</span>;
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
      case 'comments':
        return (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleViewLeadComments(lead)}
            className="text-xs px-2 py-1 h-auto"
            title={`View comments for ${lead.clientName}`}
          >
            <MessageSquare className="h-3.5 w-3.5 mr-1" />
            {lead.commentCount || 0}
          </Button>
        );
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
        const contactUser = lead.lastContactBy ? allSystemUsers.find(u => u.id === lead.lastContactBy) : null;
        return (
          <div className="flex items-center space-x-2">
            {contactUser && (
              <Avatar className="h-6 w-6">
                <AvatarImage src={contactUser.avatarUrl || undefined} alt={contactUser.name || 'User'} data-ai-hint={contactUser.dataAiHint || 'person'} />
                <AvatarFallback>{contactUser.name ? contactUser.name.charAt(0).toUpperCase() : 'U'}</AvatarFallback>
              </Avatar>
            )}
            <div className="flex flex-col">
                <span>
                    {lead.lastContactDate ? format(new Date(lead.lastContactDate), "PP") : '-'}
                </span>
                {contactUser && (
                    <span className="text-xs text-muted-foreground">
                        by {currentUser?.id === contactUser.id ? 'You' : contactUser.name}
                    </span>
                )}
            </div>
          </div>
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

  const displayedColumns = orderedColumns.filter(col => visibleColumns[col.key] || col.alwaysVisible);

  const renderTableForTab = (leadsForTab: Lead[], tabKey: TabValue) => {
    const isAllSelectedForTab = leadsForTab.length > 0 && leadsForTab.every(lead => selectedLeadIds.includes(lead.id));
    const isSomeSelectedForTab = leadsForTab.length > 0 && leadsForTab.some(lead => selectedLeadIds.includes(lead.id)) && !isAllSelectedForTab;

    return (
      <Card>
        <CardContent className="pt-6">
          {leadsForTab.length === 0 && !isLoadingLeads && !isLoadingUsers ? (
            <div className="text-center py-10 text-muted-foreground">
              <p>No leads found in this category.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {displayedColumns.map(colConfig => (
                      <TableHead key={colConfig.key} className="whitespace-nowrap">
                        {colConfig.key === 'select' ? (
                          <Checkbox
                            checked={isAllSelectedForTab}
                            onCheckedChange={(checked) => handleSelectAllLeadsForTab(!!checked, leadsForTab)}
                            aria-label={`Select all ${tabKey}`}
                            indeterminate={isSomeSelectedForTab ? true : undefined}
                          />
                        ) : colConfig.label}
                      </TableHead>
                    ))}
                    <TableHead className="text-right whitespace-nowrap">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leadsForTab.map((lead, leadIndex) => (
                    <TableRow key={lead.id} data-state={selectedLeadIds.includes(lead.id) ? "selected" : ""}>
                      {displayedColumns.map(colConfig => (
                        <TableCell key={`${lead.id}-${colConfig.key}`}>
                          {renderCellContent(lead, colConfig.key, leadIndex, tabKey)}
                        </TableCell>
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
    );
  };

  const isLoading = authLoading || isLoadingLeads || isLoadingUsers;

  // Conditional rendering for access denied or loading
  if (isLoading || !currentUser || !(currentUser.email === CEO_EMAIL || currentUser.role === 'CRM Manager')) {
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
            {selectedLeadIds.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline">
                    Actions ({selectedLeadIds.length}) <ChevronDown className="ml-2 h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleOpenBulkDeleteDialog} className="text-destructive focus:text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" /> Delete Selected
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <CheckSquare className="mr-2 h-4 w-4" /> Change Status
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                       <DropdownMenuSubContent>
                          <DropdownMenuLabel>Set new status</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          {LEAD_STATUSES.map((status) => (
                            <DropdownMenuItem key={status} onSelect={() => handleBulkStatusUpdate(status)} disabled={isBulkUpdatingStatus}>
                              {isBulkUpdatingStatus && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
                              {status}
                            </DropdownMenuItem>
                          ))}
                       </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                  </DropdownMenuSub>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <ListFilter className="mr-2 h-4 w-4" /> Columns <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Toggle & Order Columns</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {orderedColumns.filter(col => !col.alwaysVisible && !col.isAction).map((column, index) => (
                  <DropdownMenuItem key={column.key} onSelect={(e) => e.preventDefault()} className="focus:bg-transparent p-1">
                    <div className="flex items-center justify-between w-full gap-1">
                      <div className="flex items-center flex-grow">
                        <Checkbox
                          id={`col-toggle-${column.key}`}
                          checked={visibleColumns[column.key]}
                          onCheckedChange={(checked) =>
                            setVisibleColumns((prev) => ({ ...prev, [column.key]: !!checked }))
                          }
                          className="mr-2 ml-1"
                        />
                        <Label htmlFor={`col-toggle-${column.key}`} className="text-sm font-normal cursor-pointer flex-grow truncate" title={column.label}>
                          {column.label}
                        </Label>
                      </div>
                      <div className="flex items-center space-x-0.5 shrink-0">
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleMoveColumn(orderedColumns.findIndex(c => c.key === column.key), 'up')} disabled={index === 0 || orderedColumns.filter(c => !c.alwaysVisible && !c.isAction)[0].key === column.key} title="Move up">
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleMoveColumn(orderedColumns.findIndex(c => c.key === column.key), 'down')} disabled={index === orderedColumns.filter(c => !c.alwaysVisible && !c.isAction).length - 1 || orderedColumns.filter(c => !c.alwaysVisible && !c.isAction)[orderedColumns.filter(c => !c.alwaysVisible && !c.isAction).length - 1].key === column.key} title="Move down">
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

        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as TabValue)} className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-4">
            <TabsTrigger value="activeLeads">Leads ({filteredLeadsForTabs.activeLeads.length})</TabsTrigger>
            <TabsTrigger value="customers">Customers ({filteredLeadsForTabs.customers.length})</TabsTrigger>
            <TabsTrigger value="dropped">Dropped ({filteredLeadsForTabs.dropped.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="activeLeads">
            {renderTableForTab(filteredLeadsForTabs.activeLeads, "activeLeads")}
          </TabsContent>
          <TabsContent value="customers">
            {renderTableForTab(filteredLeadsForTabs.customers, "customers")}
          </TabsContent>
          <TabsContent value="dropped">
            {renderTableForTab(filteredLeadsForTabs.dropped, "dropped")}
          </TabsContent>
        </Tabs>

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
                This action will permanently delete the lead <span className="font-semibold">{leadToDelete.clientName}</span>. This will also remove all associated comments and follow-ups.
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

      <AlertDialog open={isBulkDeleteConfirmOpen} onOpenChange={setIsBulkDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Selected Leads?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {selectedLeadIds.length} selected lead(s)? This action cannot be undone and will also remove all associated comments and follow-ups.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setIsBulkDeleteConfirmOpen(false)} disabled={isBulkDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmBulkDelete} disabled={isBulkDeleting} className="bg-destructive hover:bg-destructive/90">
              {isBulkDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete Selected Leads
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {leadForComments && currentUser && (
        <LeadCommentsDialog
          isOpen={isLeadCommentsDialogOpen}
          onClose={() => {
            setIsLeadCommentsDialogOpen(false);
            setLeadForComments(null);
            fetchData(); 
          }}
          lead={leadForComments}
          currentUser={currentUser}
        />
      )}
    </>
  );
}
