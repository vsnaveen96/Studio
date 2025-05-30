
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Briefcase, PlusCircle, Edit, Trash2, Loader2, ChevronDown, ArrowUp, ArrowDown, ListFilter, CheckSquare, MessageSquare, Link2, FolderPlus, LayoutGrid, List } from "lucide-react";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { getLeads, deleteLead, updateLead, deleteMultipleLeadsFromDB, getUsers, updateMultipleLeadsStatus, getAllProjects, getGroups } from "@/lib/mock-data";
import type { Lead, LeadStatus, User, Project, Group } from "@/types";
import { LEAD_STATUSES } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";
import { AddLeadDialog } from "@/components/crm/AddLeadDialog";
import { EditLeadDialog } from "@/components/crm/EditLeadDialog";
import { LeadCommentsDialog } from "@/components/crm/LeadCommentsDialog";
import { CreateProjectForLeadDialog } from "@/components/crm/CreateProjectForLeadDialog";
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
import Link from "next/link";
import { cn } from "@/lib/utils";
import { LeadCard } from "@/components/crm/LeadCard";


const CEO_EMAIL = "ceo@saraswate.com";
const SARASWATE_PROJECTS_GROUP_NAME = "Saraswate Projects";


interface ColumnConfig {
  key: keyof Lead | 'leadIndex' | 'select' | 'comments' | 'linkedProjects';
  label: string;
  defaultVisible: boolean;
  alwaysVisible?: boolean;
  isAction?: boolean;
  className?: string; 
  cellClassName?: string; 
}

const DEFAULT_COLUMN_CONFIGS: ColumnConfig[] = [
  { key: 'select', label: '', defaultVisible: true, alwaysVisible: true, className: "w-[50px] sticky left-0 bg-card z-10", cellClassName: "sticky left-0 bg-card z-10 whitespace-nowrap" },
  { key: 'leadIndex', label: 'Lead ID', defaultVisible: true, className: "w-[100px]", cellClassName: "whitespace-nowrap" },
  { key: 'clientName', label: 'Client Name', defaultVisible: true, className: "min-w-[150px]", cellClassName: "whitespace-nowrap font-medium" },
  { key: 'companyName', label: 'Company', defaultVisible: true, className: "min-w-[150px]", cellClassName: "whitespace-nowrap" },
  { key: 'roleDesignation', label: 'Role/Designation', defaultVisible: true, className: "min-w-[150px]", cellClassName: "whitespace-nowrap" },
  { key: 'email', label: 'Email', defaultVisible: true, className: "min-w-[200px]", cellClassName: "whitespace-nowrap" },
  { key: 'phone', label: 'Phone', defaultVisible: false, className: "min-w-[120px]", cellClassName: "whitespace-nowrap" },
  { key: 'country', label: 'Country', defaultVisible: true, className: "min-w-[100px]", cellClassName: "whitespace-nowrap" },
  { key: 'comments', label: 'Follow-ups', defaultVisible: true, className: "w-[120px] text-center", cellClassName: "whitespace-nowrap text-center" },
  { key: 'linkedProjects', label: 'Linked Projects', defaultVisible: true, className: "min-w-[200px]" }, 
  { key: 'status', label: 'Status', defaultVisible: true, className: "w-[180px]", cellClassName: "whitespace-nowrap" },
  { key: 'lastContactDate', label: 'Last Contact', defaultVisible: true, className: "min-w-[200px]", cellClassName: "whitespace-nowrap" },
  { key: 'createdAt', label: 'Created At', defaultVisible: true, className: "min-w-[180px]", cellClassName: "whitespace-nowrap" },
  { key: 'address', label: 'Address', defaultVisible: false, className: "min-w-[200px]", cellClassName: "max-w-[200px] truncate" }, 
  { key: 'notes', label: 'Notes', defaultVisible: false, className: "min-w-[200px]", cellClassName: "max-w-[200px] truncate" }, 
];

type TabValue = "activeLeads" | "customers" | "dropped";
type ViewMode = "table" | "card";

export default function CrmPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [allLeads, setAllLeads] = useState<Lead[]>([]);
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]);
  const [allSystemProjects, setAllSystemProjects] = useState<Project[]>([]);
  const [isLoadingLeads, setIsLoadingLeads] = useState(true);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [isAddLeadDialogOpen, setIsAddLeadDialogOpen] = useState(false);
  const [leadToEdit, setLeadToEdit] = useState<Lead | null>(null);
  const [isEditLeadDialogOpen, setIsEditLeadDialogOpen] = useState(false);
  const [leadToDelete, setLeadToDelete] = useState<Lead | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [updatingStatusLeadId, setUpdatingStatusLeadId] = useState<string | null>(null);
  
  const [orderedColumns, setOrderedColumns] = useState<ColumnConfig[]>(() => {
    const nonFixedColumns = DEFAULT_COLUMN_CONFIGS.filter(c => c.key !== 'select');
    const fixedColumn = DEFAULT_COLUMN_CONFIGS.find(c => c.key === 'select');
    return fixedColumn ? [fixedColumn, ...nonFixedColumns] : nonFixedColumns;
  });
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
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  const [leadForComments, setLeadForComments] = useState<Lead | null>(null);
  const [isLeadCommentsDialogOpen, setIsLeadCommentsDialogOpen] = useState(false);

  const [leadToCreateProjectFor, setLeadToCreateProjectFor] = useState<Lead | null>(null);
  const [isCreateProjectForLeadDialogOpen, setIsCreateProjectForLeadDialogOpen] = useState(false);


  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    allSystemProjects.forEach(p => map.set(p.id, p.name));
    return map;
  }, [allSystemProjects]);


  const fetchData = useCallback(async () => {
    setIsLoadingLeads(true);
    setIsLoadingUsers(true);
    setIsLoadingProjects(true);
    try {
      const [fetchedLeads, users, projects] = await Promise.all([
        getLeads(),
        getUsers(),
        getAllProjects()
      ]);
      setAllLeads(fetchedLeads);
      setAllSystemUsers(users);
      setAllSystemProjects(projects);
    } catch (error: any) {
      console.error("Failed to fetch CRM data:", error);
      toast({ title: "Error", description: "Could not load CRM data.", variant: "destructive" });
    } finally {
      setIsLoadingLeads(false);
      setIsLoadingUsers(false);
      setIsLoadingProjects(false);
    }
  }, [toast]);


  useEffect(() => {
    if (!authLoading && currentUser) {
      const canAccess = currentUser.email === CEO_EMAIL || currentUser.roles?.includes('CRM Manager');
      if (!canAccess) {
        toast({
          title: "Access Denied",
          description: "You do not have permission to view the CRM page.",
          variant: "destructive",
        });
        router.replace("/my-tasks");
      } else {
        fetchData();
      }
    } else if (!authLoading && !currentUser) {
      router.replace("/login");
    }
  }, [currentUser, authLoading, router, toast, fetchData]);

  const handleLeadAddedOrUpdated = useCallback(() => {
    fetchData();
  }, [fetchData]);

  const handleOpenEditDialog = useCallback((lead: Lead) => {
    setLeadToEdit(lead);
    setIsEditLeadDialogOpen(true);
  }, []);

  const handleOpenDeleteDialog = useCallback((lead: Lead) => {
    setLeadToDelete(lead);
    setIsDeleteConfirmOpen(true);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!leadToDelete) return;
    setIsDeleting(true);
    try {
      await deleteLead(leadToDelete.id);
      toast({ title: "Lead Deleted", description: `${leadToDelete.clientName} has been removed. This also removes associated comments/follow-ups.` });
      fetchData(); // Refetch all leads after deletion
      setSelectedLeadIds(prevIds => prevIds.filter(id => id !== leadToDelete.id));
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete lead.", variant: "destructive" });
      fetchData();
    } finally {
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
      setLeadToDelete(null);
    }
  }, [leadToDelete, toast, fetchData]);

  const handleStatusChange = useCallback(async (leadId: string, newStatus: LeadStatus) => {
    if (!currentUser) return;
    setUpdatingStatusLeadId(leadId);
    const originalLeads = [...allLeads];
    const newTimestamp = new Date().toISOString();

    // Optimistic UI update
    setAllLeads(prevLeads =>
      prevLeads.map(l =>
        l.id === leadId
          ? { ...l, status: newStatus, lastContactDate: newTimestamp, lastContactBy: currentUser.id }
          : l
      )
    );

    try {
      await updateLead(leadId, { status: newStatus, lastContactDate: newTimestamp, lastContactBy: currentUser.id }, currentUser.id);
      toast({ title: "Status Updated", description: `Lead status changed to ${newStatus}.` });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update status.", variant: "destructive" });
      setAllLeads(originalLeads); // Revert on error
      setSelectedLeadIds([]); 
    } finally {
      setUpdatingStatusLeadId(null);
    }
  }, [currentUser, toast, allLeads]);
  
  const handleMoveColumn = useCallback((colKeyToMove: string, direction: 'up' | 'down') => {
    setOrderedColumns(currentColumns => {
      const newOrderedColumns = [...currentColumns];
      const actualIndex = newOrderedColumns.findIndex(c => c.key === colKeyToMove);
  
      if (actualIndex === -1) return newOrderedColumns;
      
      const nonFixedColumns = newOrderedColumns.filter(c => c.key !== 'select');
      const currentIndexInNonFixed = nonFixedColumns.findIndex(c => c.key === colKeyToMove);

      if (currentIndexInNonFixed === -1) return newOrderedColumns; 
      
      let targetIndexInNonFixed;
      if (direction === 'up') {
        if (currentIndexInNonFixed === 0) return newOrderedColumns;
        targetIndexInNonFixed = currentIndexInNonFixed - 1;
      } else {
        if (currentIndexInNonFixed === nonFixedColumns.length - 1) return newOrderedColumns;
        targetIndexInNonFixed = currentIndexInNonFixed + 1;
      }
            
      const colToMoveOriginalConfig = nonFixedColumns[currentIndexInNonFixed];
      const colToSwapWithOriginalConfig = nonFixedColumns[targetIndexInNonFixed];

      const originalIndexOfColToMove = newOrderedColumns.findIndex(c => c.key === colToMoveOriginalConfig.key);
      const originalIndexOfColToSwapWith = newOrderedColumns.findIndex(c => c.key === colToSwapWithOriginalConfig.key);

      if (originalIndexOfColToMove === -1 || originalIndexOfColToSwapWith === -1) return newOrderedColumns;

      const temp = newOrderedColumns[originalIndexOfColToMove];
      newOrderedColumns[originalIndexOfColToMove] = newOrderedColumns[originalIndexOfColToSwapWith];
      newOrderedColumns[originalIndexOfColToSwapWith] = temp;
      
      return newOrderedColumns;
    });
  }, []);


  const handleSelectLead = useCallback((leadId: string, checked: boolean) => {
    setSelectedLeadIds(prev =>
      checked ? [...prev, leadId] : prev.filter(id => id !== leadId)
    );
  }, []);

  const handleSelectAllLeadsForTab = useCallback((checked: boolean, leadsInTab: Lead[]) => {
    if (checked) {
      const newSelectedIds = Array.from(new Set([...selectedLeadIds, ...leadsInTab.map(lead => lead.id)]));
      setSelectedLeadIds(newSelectedIds);
    } else {
      const idsInTabSet = new Set(leadsInTab.map(lead => lead.id));
      setSelectedLeadIds(selectedLeadIds.filter(id => !idsInTabSet.has(id)));
    }
  }, [selectedLeadIds]);

  const handleOpenBulkDeleteDialog = useCallback(() => {
    if (selectedLeadIds.length === 0) {
      toast({ title: "No Leads Selected", description: "Please select leads to delete.", variant: "destructive"});
      return;
    }
    setIsBulkDeleteConfirmOpen(true);
  }, [selectedLeadIds, toast]);

  const handleConfirmBulkDelete = useCallback(async () => {
    setIsBulkDeleting(true);
    try {
      await deleteMultipleLeadsFromDB(selectedLeadIds);
      toast({ title: "Leads Deleted", description: `${selectedLeadIds.length} lead(s) have been removed. This also removes associated comments/follow-ups.`});
      fetchData(); // Refetch all leads after deletion
      setSelectedLeadIds([]);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete selected leads.", variant: "destructive"});
      fetchData(); // Refetch on error too
    } finally {
      setIsBulkDeleting(false);
      setIsBulkDeleteConfirmOpen(false);
    }
  }, [selectedLeadIds, toast, fetchData]);

  const handleBulkStatusUpdate = useCallback(async (newStatus: LeadStatus) => {
    if (selectedLeadIds.length === 0) {
      toast({ title: "No Leads Selected", description: "Please select leads to update status.", variant: "destructive"});
      return;
    }
    if (!currentUser) return;

    setIsBulkUpdatingStatus(true);
    const originalLeads = [...allLeads];
    const newTimestamp = new Date().toISOString();

    // Optimistic UI update
    setAllLeads(prevLeads =>
      prevLeads.map(lead =>
        selectedLeadIds.includes(lead.id) ? { ...lead, status: newStatus, lastContactDate: newTimestamp, lastContactBy: currentUser.id } : lead
      )
    );
    const currentSelected = [...selectedLeadIds]; // Keep a copy of selection
    setSelectedLeadIds([]); // Clear selection immediately for UI feedback

    try {
      await updateMultipleLeadsStatus(currentSelected, newStatus, currentUser.id);
      toast({ title: "Status Updated", description: `${currentSelected.length} lead(s) status updated to ${newStatus}.`});
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update status for selected leads.", variant: "destructive"});
      setAllLeads(originalLeads); // Revert on error
      setSelectedLeadIds([]); // Ensure selection is cleared on error
    } finally {
      setIsBulkUpdatingStatus(false);
    }
  }, [selectedLeadIds, currentUser, toast, allLeads]);

  const handleViewLeadComments = useCallback((lead: Lead) => {
    setLeadForComments(lead);
    setIsLeadCommentsDialogOpen(true);
  }, []);

  const handleOpenCreateProjectForLeadDialog = useCallback((lead: Lead) => {
    setLeadToCreateProjectFor(lead);
    setIsCreateProjectForLeadDialogOpen(true);
  }, []);

  const activeLeadStatuses: LeadStatus[] = ['Lead', 'Contacted', 'In Discussion', 'Negotiation', 'Deal Closed'];
  const customerStatuses: LeadStatus[] = ['Customer'];
  const droppedStatuses: LeadStatus[] = ['Dropped'];

  const filteredLeadsForTabs = useMemo(() => ({
    activeLeads: allLeads.filter(lead => activeLeadStatuses.includes(lead.status)),
    customers: allLeads.filter(lead => customerStatuses.includes(lead.status)),
    dropped: allLeads.filter(lead => droppedStatuses.includes(lead.status)),
  }), [allLeads]);

  const canCurrentUserCreateProject = currentUser && (currentUser.email === CEO_EMAIL || currentUser.roles?.includes('CTO'));

  const renderCellContent = useCallback((lead: Lead, columnKey: ColumnConfig['key'], leadIndex: number, currentTabKey: TabValue) => {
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
            className="text-xs px-2 py-1 h-auto w-full justify-center"
            title={`View comments for ${lead.clientName}`}
          >
            <MessageSquare className="h-3.5 w-3.5 mr-1" />
            {lead.commentCount || 0}
          </Button>
        );
       case 'linkedProjects':
        if (!lead.projectIds || lead.projectIds.length === 0) return '-';
        return (
          <div className="flex flex-col space-y-1">
            {[...(lead.projectIds || [])].reverse().map(pid => { 
              const projectName = projectMap.get(pid);
              return projectName ? (
                <Link key={pid} href={`/projects/${pid}`} className="text-xs text-primary hover:underline truncate" title={projectName}>
                  <Link2 className="inline h-3 w-3 mr-1" /> {projectName}
                </Link>
              ) : (
                <span key={pid} className="text-xs text-muted-foreground truncate" title="Project name not found">Unknown Project ({pid.substring(0,6)}...)</span>
              );
            })}
          </div>
        );
      case 'status':
        return (
          <Select
            value={lead.status}
            onValueChange={(newStatus) => handleStatusChange(lead.id, newStatus as LeadStatus)}
            disabled={updatingStatusLeadId === lead.id}
          >
            <SelectTrigger className="w-full h-8 text-xs">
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
      case 'lastContactDate': {
        const contactUser = lead.lastContactBy ? allSystemUsers.find(u => u.id === lead.lastContactBy) : null;
        let formattedDateDisplay: string = '-';

        if (lead.lastContactDate) {
          let isoDateString: string | undefined;
          if (typeof lead.lastContactDate === 'string') {
            isoDateString = lead.lastContactDate;
          } else if (typeof lead.lastContactDate === 'number') { 
            isoDateString = new Date(lead.lastContactDate).toISOString();
          } else if (lead.lastContactDate instanceof Date) { 
            isoDateString = lead.lastContactDate.toISOString();
            console.warn(`[CRM Cell] lastContactDate for lead ${lead.id} was a Date object. Converting.`);
          }

          if (isoDateString) {
            try {
              formattedDateDisplay = format(parseISO(isoDateString), "PP");
            } catch (e) {
              console.error("Error parsing ISO string for lastContactDate in CRM Cell:", isoDateString, "Lead ID:", lead.id, e);
              formattedDateDisplay = 'Invalid Date';
            }
          } else {
            // console.warn("Could not convert lastContactDate to ISO string for lead (CRM Cell):", lead.id, "Value:", lead.lastContactDate);
            formattedDateDisplay = 'Invalid Date';
          }
        }

        return (
          <div className="flex items-center space-x-2">
            {contactUser && (
              <Avatar className="h-6 w-6">
                <AvatarImage src={contactUser.avatarUrl || undefined} alt={contactUser.name || 'User'} data-ai-hint={contactUser.dataAiHint || "person"} />
                <AvatarFallback>{contactUser.name ? contactUser.name.charAt(0).toUpperCase() : 'U'}</AvatarFallback>
              </Avatar>
            )}
            <div className="flex flex-col">
              <span>{formattedDateDisplay}</span>
              {contactUser && (
                <span className="text-xs text-muted-foreground">
                  by {currentUser?.id === contactUser.id ? 'You' : contactUser.name}
                </span>
              )}
            </div>
          </div>
        );
      }
      case 'createdAt':
        return format(new Date(lead.createdAt), "PP pp");
      case 'address':
        return <span className="max-w-[150px] truncate" title={lead.address || undefined}>{lead.address || '-'}</span>;
      case 'notes':
        return <span className="max-w-[150px] truncate" title={lead.notes || undefined}>{lead.notes || '-'}</span>;
      default:
        return '-';
    }
  }, [selectedLeadIds, handleSelectLead, handleViewLeadComments, projectMap, handleStatusChange, updatingStatusLeadId, allSystemUsers, currentUser]);

  const displayedColumns = orderedColumns.filter(col => visibleColumns[col.key] || col.alwaysVisible);

  const renderTableForTab = (leadsForTab: Lead[], tabKey: TabValue) => {
    const isAllSelectedForTab = leadsForTab.length > 0 && leadsForTab.every(lead => selectedLeadIds.includes(lead.id));
    const isSomeSelectedForTab = leadsForTab.length > 0 && leadsForTab.some(lead => selectedLeadIds.includes(lead.id)) && !isAllSelectedForTab;

    return (
      <Card>
        <CardContent className="pt-6">
          {leadsForTab.length === 0 && !isLoadingLeads && !isLoadingUsers && !isLoadingProjects ? (
            <div className="text-center py-10 text-muted-foreground">
              <p>No leads found in this category.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {displayedColumns.map(colConfig => (
                      <TableHead key={colConfig.key} className={cn("whitespace-nowrap", colConfig.className, colConfig.key === 'select' && "sticky left-0 bg-card z-10")}>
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
                    <TableHead className="text-right whitespace-nowrap w-[150px] sticky right-0 bg-card z-10">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leadsForTab.map((lead, leadIndex) => (
                    <TableRow key={lead.id} data-state={selectedLeadIds.includes(lead.id) ? "selected" : ""}>
                      {displayedColumns.map(colConfig => (
                        <TableCell key={`${lead.id}-${colConfig.key}`} className={cn(colConfig.cellClassName, colConfig.key === 'select' && "sticky left-0 bg-card z-10")}>
                          {renderCellContent(lead, colConfig.key, leadIndex, tabKey)}
                        </TableCell>
                      ))}
                      <TableCell className="text-right sticky right-0 bg-card z-10">
                        <div className="flex items-center justify-end gap-0.5">
                          {canCurrentUserCreateProject && (lead.status === "Customer" || lead.status === "Deal Closed") && (
                              <Button variant="ghost" size="icon" onClick={() => handleOpenCreateProjectForLeadDialog(lead)} title={`Create Project for ${lead.clientName}`}>
                                <FolderPlus className="h-4 w-4 text-primary" />
                              </Button>
                          )}
                          <Button variant="ghost" size="icon" onClick={() => handleOpenEditDialog(lead)} title="Edit Lead">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleOpenDeleteDialog(lead)} title="Delete Lead" className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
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

  const renderCardsForTab = (leadsForTab: Lead[], tabKey: TabValue) => {
    return (
      <Card>
        <CardContent className="pt-6">
          {leadsForTab.length === 0 && !isLoadingLeads && !isLoadingUsers && !isLoadingProjects ? (
            <div className="text-center py-10 text-muted-foreground">
              <p>No leads found in this category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {leadsForTab.map((lead, leadIndex) => (
                <LeadCard
                  key={lead.id}
                  lead={lead}
                  leadIndex={leadIndex}
                  currentTabKey={tabKey}
                  onEditLead={handleOpenEditDialog}
                  onDeleteLead={handleOpenDeleteDialog}
                  onViewComments={handleViewLeadComments}
                  onCreateProjectForLead={handleOpenCreateProjectForLeadDialog}
                  onStatusChange={handleStatusChange}
                  isSelected={selectedLeadIds.includes(lead.id)}
                  onSelectLead={handleSelectLead}
                  currentUser={currentUser}
                  allSystemUsers={allSystemUsers}
                  projectMap={projectMap}
                  updatingStatusLeadId={updatingStatusLeadId}
                  canCreateProject={!!canCurrentUserCreateProject}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  const isLoading = authLoading || isLoadingLeads || isLoadingUsers || isLoadingProjects;

  if (isLoading || !currentUser || !(currentUser.email === CEO_EMAIL || currentUser.roles?.includes('CRM Manager'))) {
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
        <div className="mb-4">
          <div className="flex items-center space-x-3 mb-4">
            <Briefcase className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">CRM - Leads & Customers</h1>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto py-1 whitespace-nowrap">
             <div className="flex items-center border rounded-md shrink-0">
                <Button
                  variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('table')}
                  className="rounded-r-none"
                  title="Table View"
                >
                  <List className="mr-1 sm:mr-2" /> <span className="hidden sm:inline">Table</span>
                </Button>
                <Button
                  variant={viewMode === 'card' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('card')}
                  className="rounded-l-none border-l"
                  title="Card View"
                >
                  <LayoutGrid className="mr-1 sm:mr-2" /> <span className="hidden sm:inline">Card</span>
                </Button>
            </div>
            {selectedLeadIds.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="shrink-0">
                    Actions ({selectedLeadIds.length}) <ChevronDown className="ml-1 sm:ml-2" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleOpenBulkDeleteDialog} className="text-destructive focus:text-destructive">
                    <Trash2 className="mr-2" /> Delete Selected
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <CheckSquare className="mr-2" /> Change Status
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
            {viewMode === 'table' && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="shrink-0">
                    <ListFilter className="mr-1 sm:mr-2" /> <span className="hidden sm:inline">Columns</span> <ChevronDown className="ml-1 sm:ml-2" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel>Toggle & Order Columns</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {orderedColumns
                    .filter(col => col.key !== 'select') 
                    .map((column, index) => {
                      const nonFixedCols = orderedColumns.filter(c => c.key !== 'select');
                      const isFirstNonFixed = nonFixedCols.length > 0 && column.key === nonFixedCols[0].key;
                      const isLastNonFixed = nonFixedCols.length > 0 && column.key === nonFixedCols[nonFixedCols.length - 1].key;
                      
                      return (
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
                                disabled={column.alwaysVisible}
                              />
                              <Label htmlFor={`col-toggle-${column.key}`} className="text-sm font-normal cursor-pointer flex-grow truncate" title={column.label}>
                                {column.label}
                              </Label>
                            </div>
                            <div className="flex items-center space-x-0.5 shrink-0">
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleMoveColumn(column.key, 'up')} disabled={isFirstNonFixed || column.alwaysVisible} title="Move up">
                                <ArrowUp className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleMoveColumn(column.key, 'down')} disabled={isLastNonFixed || column.alwaysVisible} title="Move down">
                                <ArrowDown className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        </DropdownMenuItem>
                      );
                    })}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button variant="default" size="sm" onClick={() => setIsAddLeadDialogOpen(true)} className="shrink-0">
              <PlusCircle className="mr-1 sm:mr-2" /> <span className="hidden sm:inline">Add New</span> Lead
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
            {viewMode === 'table' 
              ? renderTableForTab(filteredLeadsForTabs.activeLeads, "activeLeads")
              : renderCardsForTab(filteredLeadsForTabs.activeLeads, "activeLeads")
            }
          </TabsContent>
          <TabsContent value="customers">
            {viewMode === 'table'
              ? renderTableForTab(filteredLeadsForTabs.customers, "customers")
              : renderCardsForTab(filteredLeadsForTabs.customers, "customers")
            }
          </TabsContent>
          <TabsContent value="dropped">
            {viewMode === 'table'
              ? renderTableForTab(filteredLeadsForTabs.dropped, "dropped")
              : renderCardsForTab(filteredLeadsForTabs.dropped, "dropped")
            }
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
      
      {leadToCreateProjectFor && currentUser && (
        <CreateProjectForLeadDialog
          isOpen={isCreateProjectForLeadDialogOpen}
          onClose={() => {
            setIsCreateProjectForLeadDialogOpen(false);
            setLeadToCreateProjectFor(null);
          }}
          onProjectCreatedForLead={handleLeadAddedOrUpdated} 
          lead={leadToCreateProjectFor}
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

    