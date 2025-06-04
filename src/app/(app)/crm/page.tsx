
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Briefcase, PlusCircle, Edit, Trash2, Loader2, ChevronDown, ArrowUp, ArrowDown, ListFilter, CheckSquare, MessageSquare, Link2, FolderPlus, LayoutGrid, List, Eye } from "lucide-react";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { deleteLead, updateLead, deleteMultipleLeadsFromDB, getUsers, getAllProjects, updateMultipleLeadsStatus } from "@/lib/mock-data"; // getLeads removed
import type { Lead, LeadStatus, User, Project } from "@/types";
import { LEAD_STATUSES } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";
import { AddLeadDialog } from "@/components/crm/AddLeadDialog";
import { EditLeadDialog } from "@/components/crm/EditLeadDialog";
import { LeadCommentsDialog } from "@/components/crm/LeadCommentsDialog";
import { CreateProjectForLeadDialog } from "@/components/crm/CreateProjectForLeadDialog";
import { LeadDetailsDialog } from "@/components/crm/LeadDetailsDialog";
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
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/firebase"; // Firebase db import
import { ref as dbRef, onValue, off } from "firebase/database"; // Firebase Realtime Database functions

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
  { key: 'linkedProjects', label: 'Linked Projects', defaultVisible: true, className: "min-w-[200px]", cellClassName: "max-w-[200px] truncate" },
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
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [allLeads, setAllLeads] = useState<Lead[]>([]);
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]);
  const [allSystemProjects, setAllSystemProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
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

  const [leadForDetails, setLeadForDetails] = useState<Lead | null>(null);
  const [isLeadDetailsDialogOpen, setIsLeadDetailsDialogOpen] = useState(false);


  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    allSystemProjects.forEach(p => map.set(p.id, p.name));
    return map;
  }, [allSystemProjects]);

  const canAccessCrm = useMemo(() => {
    if (!currentUser) return false;
    return currentUser.email === CEO_EMAIL || currentUser.roles?.includes('CRM Manager');
  }, [currentUser]);

  // Fetch users and projects once
  useEffect(() => {
    if (!authLoading && currentUser && canAccessCrm) {
      const fetchStaticData = async () => {
        try {
          const [users, projects] = await Promise.all([
            getUsers(),
            getAllProjects()
          ]);
          setAllSystemUsers(users);
          setAllSystemProjects(projects);
        } catch (error: any) {
          console.error("Failed to fetch users/projects:", error);
          toast({ title: "Error", description: "Could not load auxiliary CRM data.", variant: "destructive" });
        }
      };
      fetchStaticData();
    }
  }, [currentUser, authLoading, canAccessCrm, toast]);


  // Real-time listener for leads
  useEffect(() => {
    if (!authLoading && !currentUser) {
      router.replace("/login");
      return;
    }
    if (!authLoading && currentUser && !canAccessCrm) {
      toast({
        title: "Access Denied",
        description: "You do not have permission to view the CRM page.",
        variant: "destructive",
      });
      router.replace("/my-tasks");
      return;
    }

    if (canAccessCrm) {
      setIsLoading(true);
      const leadsDbRef = dbRef(db, 'crm/leads');
      const listener = onValue(leadsDbRef, (snapshot) => {
        if (snapshot.exists()) {
          const leadsData = snapshot.val();
          const fetchedLeads: Lead[] = Object.keys(leadsData)
            .map(key => ({
              id: key,
              ...leadsData[key],
              projectIds: leadsData[key].projectIds || [],
              createdAt: leadsData[key].createdAt || 0,
            } as Lead))
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          setAllLeads(fetchedLeads);
        } else {
          setAllLeads([]);
        }
        setIsLoading(false);
      }, (error) => {
        console.error("Firebase Realtime Database error fetching leads:", error);
        toast({ title: "Error", description: "Could not load leads in real-time.", variant: "destructive" });
        setIsLoading(false);
      });

      return () => off(leadsDbRef, 'value', listener); // Cleanup listener
    } else if (!authLoading && !canAccessCrm) {
      setIsLoading(false);
    }
  }, [currentUser, authLoading, router, toast, canAccessCrm]);


  const handleLeadAddedOrUpdated = useCallback(() => {
    // With real-time listener, explicit fetch is no longer primary way to update.
    // This can be used for toast messages or optimistic updates if needed, but listener handles data.
  }, []);

  useEffect(() => {
    const leadIdToOpenComments = searchParams.get('openCommentsForLead');
    if (leadIdToOpenComments && allLeads.length > 0) {
      const leadToView = allLeads.find(l => l.id === leadIdToOpenComments);
      if (leadToView) {
        setLeadForComments(leadToView);
        setIsLeadCommentsDialogOpen(true);
        router.replace('/crm', { scroll: false });
      }
    }
  }, [searchParams, allLeads, router]);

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
      setSelectedLeadIds(prevIds => prevIds.filter(id => id !== leadToDelete.id));
      // Data will refresh via listener
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete lead.", variant: "destructive" });
      // Data will refresh via listener if error was transient or backend corrected
    } finally {
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
      setLeadToDelete(null);
    }
  }, [leadToDelete, toast]);

 const handleStatusChange = useCallback(async (leadId: string, newStatus: LeadStatus) => {
    if (!currentUser) return;
    setUpdatingStatusLeadId(leadId);
    try {
      await updateLead(leadId, { status: newStatus, lastContactDate: new Date().toISOString(), lastContactBy: currentUser.id }, currentUser.id);
      toast({ title: "Status Updated", description: `Lead status changed to ${newStatus}.` });
      // Data will refresh via listener
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update status.", variant: "destructive" });
      // Data will refresh via listener
    } finally {
      setUpdatingStatusLeadId(null);
    }
  }, [currentUser, toast]);

  const handleMoveColumn = useCallback((colKeyToMove: string, direction: 'up' | 'down') => {
    setOrderedColumns(currentColumns => {
      const newOrderedColumns = [...currentColumns];
      const actualIndex = newOrderedColumns.findIndex(c => c.key === colKeyToMove);

      if (actualIndex === -1) return newOrderedColumns;

      const nonFixedCols = newOrderedColumns.filter(c => c.key !== 'select');
      const currentIndexInNonFixed = nonFixedCols.findIndex(c => c.key === colKeyToMove);

      if (currentIndexInNonFixed === -1) return newOrderedColumns;

      let targetIndexInNonFixed;
      if (direction === 'up') {
        if (currentIndexInNonFixed === 0) return newOrderedColumns;
        targetIndexInNonFixed = currentIndexInNonFixed - 1;
      } else {
        if (currentIndexInNonFixed === nonFixedCols.length - 1) return newOrderedColumns;
        targetIndexInNonFixed = currentIndexInNonFixed + 1;
      }

      const colToMoveOriginalConfig = nonFixedCols[currentIndexInNonFixed];
      const colToSwapWithOriginalConfig = nonFixedCols[targetIndexInNonFixed];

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
    const hasCustomerLeadSelectedByNonCeo = selectedLeadIds.some(id => {
        const lead = allLeads.find(l => l.id === id);
        return lead && lead.status === "Customer" && currentUser?.email !== CEO_EMAIL;
    });

    if (hasCustomerLeadSelectedByNonCeo) {
        toast({ title: "Deletion Restricted", description: "You cannot bulk delete leads that are in 'Customer' status.", variant: "destructive"});
        return;
    }

    setIsBulkDeleteConfirmOpen(true);
  }, [selectedLeadIds, toast, allLeads, currentUser]);

  const handleConfirmBulkDelete = useCallback(async () => {
    setIsBulkDeleting(true);
    try {
      await deleteMultipleLeadsFromDB(selectedLeadIds);
      toast({ title: "Leads Deleted", description: `${selectedLeadIds.length} lead(s) have been removed. This also removes associated comments/follow-ups.`});
      setSelectedLeadIds([]);
      // Data will refresh via listener
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete selected leads.", variant: "destructive"});
      // Data will refresh via listener
    } finally {
      setIsBulkDeleting(false);
      setIsBulkDeleteConfirmOpen(false);
    }
  }, [selectedLeadIds, toast]);

  const handleBulkStatusUpdate = useCallback(async (newStatus: LeadStatus) => {
    if (selectedLeadIds.length === 0) {
      toast({ title: "No Leads Selected", description: "Please select leads to update status.", variant: "destructive"});
      return;
    }
    if (!currentUser) return;

    setIsBulkUpdatingStatus(true);
    try {
      await updateMultipleLeadsStatus(selectedLeadIds, newStatus, currentUser.id);
      toast({ title: "Status Updated", description: `${selectedLeadIds.length} lead(s) status updated to ${newStatus}.`});
      setSelectedLeadIds([]);
      // Data will refresh via listener
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update status for selected leads.", variant: "destructive"});
      setSelectedLeadIds([]);
      // Data will refresh via listener
    } finally {
      setIsBulkUpdatingStatus(false);
    }
  }, [selectedLeadIds, currentUser, toast]);

  const handleViewLeadComments = useCallback((lead: Lead) => {
    setLeadForComments(lead);
    setIsLeadCommentsDialogOpen(true);
  }, []);

  const handleOpenCreateProjectForLeadDialog = useCallback((lead: Lead) => {
    setLeadToCreateProjectFor(lead);
    setIsCreateProjectForLeadDialogOpen(true);
  }, []);

  const handleOpenLeadDetailsDialog = useCallback((lead: Lead) => {
    setLeadForDetails(lead);
    setIsLeadDetailsDialogOpen(true);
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
          }

          if (isoDateString) {
            try {
              formattedDateDisplay = format(parseISO(isoDateString), "PP");
            } catch (e) {
              console.error("Error parsing lastContactDate:", lead.lastContactDate, e);
              formattedDateDisplay = 'Invalid Date';
            }
          } else {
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
                  by {currentUser?.id === contactUser.id ? 'You' : (contactUser.name || 'Unknown')}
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

  const renderTableSkeleton = () => (
    <TableBody>
      {[...Array(5)].map((_, i) => (
        <TableRow key={`skeleton-row-${i}`}>
          {displayedColumns.map(colConfig => (
            <TableCell key={`skeleton-cell-${i}-${colConfig.key}`} className={cn(colConfig.cellClassName, colConfig.key === 'select' && "sticky left-0 bg-card z-10")}>
              {colConfig.key === 'select' ? <Skeleton className="h-4 w-4" /> : <Skeleton className="h-4 w-full" />}
            </TableCell>
          ))}
          <TableCell className="text-right sticky right-0 bg-card z-10">
            <div className="flex items-center justify-end gap-0.5">
              <Skeleton className="h-8 w-8" />
              <Skeleton className="h-8 w-8" />
            </div>
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  );

  const renderTableForTab = (leadsForTab: Lead[], tabKey: TabValue) => {
    const isAllSelectedForTab = leadsForTab.length > 0 && leadsForTab.every(lead => selectedLeadIds.includes(lead.id));
    const isSomeSelectedForTab = leadsForTab.length > 0 && leadsForTab.some(lead => selectedLeadIds.includes(lead.id)) && !isAllSelectedForTab;

    return (
      <Card>
        <CardContent className="pt-6">
          {isLoading && leadsForTab.length === 0 ? (
             <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {displayedColumns.map(colConfig => (
                      <TableHead key={colConfig.key} className={cn("whitespace-nowrap", colConfig.className, colConfig.key === 'select' && "sticky left-0 bg-card z-10")}>
                        {colConfig.key === 'select' ? (
                          <Skeleton className="h-4 w-4" />
                        ) : colConfig.label}
                      </TableHead>
                    ))}
                    <TableHead className="text-right whitespace-nowrap w-[150px] sticky right-0 bg-card z-10">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                {renderTableSkeleton()}
              </Table>
            </div>
          ) : leadsForTab.length === 0 ? (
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
                            indeterminate={isSomeSelectedForTab || undefined}
                          />
                        ) : colConfig.label}
                      </TableHead>
                    ))}
                    <TableHead className="text-right whitespace-nowrap w-[150px] sticky right-0 bg-card z-10">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leadsForTab.map((lead, leadIndex) => {
                    const canDeleteCurrentLeadInTable = tabKey !== "customers" || (tabKey === "customers" && currentUser?.email === CEO_EMAIL);
                    return (
                      <TableRow key={lead.id} data-state={selectedLeadIds.includes(lead.id) ? "selected" : ""}>
                        {displayedColumns.map(colConfig => (
                          <TableCell key={`${lead.id}-${colConfig.key}`} className={cn(colConfig.cellClassName, colConfig.key === 'select' && "sticky left-0 bg-card z-10")}>
                            {renderCellContent(lead, colConfig.key, leadIndex, tabKey)}
                          </TableCell>
                        ))}
                        <TableCell className="text-right sticky right-0 bg-card z-10">
                          <div className="flex items-center justify-end gap-0.5">
                            <Button variant="ghost" size="icon" onClick={() => handleOpenLeadDetailsDialog(lead)} title="View Lead Details">
                              <Eye className="h-4 w-4" />
                            </Button>
                            {canCurrentUserCreateProject && (lead.status === "Customer" || lead.status === "Deal Closed") && (
                                <Button variant="ghost" size="icon" onClick={() => handleOpenCreateProjectForLeadDialog(lead)} title={`Create Project for ${lead.clientName}`}>
                                  <FolderPlus className="h-4 w-4 text-primary" />
                                </Button>
                            )}
                            <Button variant="ghost" size="icon" onClick={() => handleOpenEditDialog(lead)} title="Edit Lead">
                              <Edit className="h-4 w-4" />
                            </Button>
                            {canDeleteCurrentLeadInTable && (
                              <Button variant="ghost" size="icon" onClick={() => handleOpenDeleteDialog(lead)} title="Delete Lead" className="text-destructive hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  const renderCardSkeleton = () => (
    [...Array(3)].map((_, i) => (
      <Card key={`skeleton-card-${i}`}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 flex-grow min-w-0">
              <Skeleton className="h-5 w-5 mt-1 shrink-0" />
              <div className="flex-grow min-w-0 space-y-1">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
            <Skeleton className="h-8 w-8 shrink-0" />
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-sm flex-grow">
          <Skeleton className="h-3 w-1/4" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
          <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-6 w-10" />
          </div>
        </CardContent>
        <CardFooter className="text-xs text-muted-foreground pt-2 pb-3 border-t">
          <Skeleton className="h-3 w-1/2" />
        </CardFooter>
      </Card>
    ))
  );

  const renderCardsForTab = (leadsForTab: Lead[], tabKey: TabValue) => {
    return (
      <Card>
        <CardContent className="pt-6">
          {isLoading && leadsForTab.length === 0 ? (
             <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {renderCardSkeleton()}
            </div>
          ) : leadsForTab.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <p>No leads found in this category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {leadsForTab.map((lead, leadIndex) => {
                const canDeleteThisLeadInCard = tabKey !== "customers" || (tabKey === "customers" && currentUser?.email === CEO_EMAIL);
                return (
                  <LeadCard
                    key={lead.id}
                    lead={lead}
                    leadIndex={leadIndex}
                    currentTabKey={tabKey}
                    onEditLead={handleOpenEditDialog}
                    onDeleteLead={handleOpenDeleteDialog}
                    onViewComments={handleViewLeadComments}
                    onCreateProjectForLead={handleOpenCreateProjectForLeadDialog}
                    onViewDetails={handleOpenLeadDetailsDialog}
                    onStatusChange={handleStatusChange}
                    isSelected={selectedLeadIds.includes(lead.id)}
                    onSelectLead={handleSelectLead}
                    currentUser={currentUser}
                    allSystemUsers={allSystemUsers}
                    projectMap={projectMap}
                    updatingStatusLeadId={updatingStatusLeadId}
                    canCreateProject={!!canCurrentUserCreateProject}
                    canDeleteThisLead={canDeleteThisLeadInCard}
                  />
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  if (authLoading || (!canAccessCrm && !isLoading) ) {
      return (
        <div className="container mx-auto py-8">
            <div className="flex items-center justify-center min-h-[calc(100vh-12rem)]">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            </div>
        </div>
        );
  }
  if (!canAccessCrm) return null;


  return (
    <>
      <div className="container mx-auto py-8">
        <div className="flex items-center space-x-3 mb-4">
            <Briefcase className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">CRM - Leads & Customers</h1>
        </div>

        <div className="flex items-start gap-2 overflow-x-auto py-1 whitespace-nowrap mb-6">
             <div className="flex items-center border rounded-md shrink-0">
                <Button
                  variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('table')}
                  className="rounded-r-none"
                  title="Table View"
                >
                  <List className="mr-1 sm:mr-2 h-4 w-4" /> <span className="hidden sm:inline">Table</span>
                </Button>
                <Button
                  variant={viewMode === 'card' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('card')}
                  className="rounded-l-none border-l"
                  title="Card View"
                >
                  <LayoutGrid className="mr-1 sm:mr-2 h-4 w-4" /> <span className="hidden sm:inline">Card</span>
                </Button>
            </div>
            {selectedLeadIds.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="shrink-0">
                    Actions ({selectedLeadIds.length}) <ChevronDown className="ml-1 sm:ml-2 h-4 w-4" />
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
            {viewMode === 'table' && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="shrink-0">
                    <ListFilter className="mr-1 sm:mr-2 h-4 w-4" /> <span className="hidden sm:inline">Columns</span> <ChevronDown className="ml-1 sm:ml-2 h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel>Toggle & Order Columns</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {orderedColumns
                    .filter(col => col.key !== 'select')
                    .map((column) => {
                      const nonFixedCols = orderedColumns.filter(c => c.key !== 'select');
                      const currentIndexInNonFixed = nonFixedCols.findIndex(c => c.key === column.key);
                      const isFirstNonFixed = currentIndexInNonFixed === 0;
                      const isLastNonFixed = currentIndexInNonFixed === nonFixedCols.length - 1;

                      return (
                        <DropdownMenuItem key={column.key} onSelect={(e) => e.preventDefault()} className="focus:bg-transparent p-1">
                          <div className="flex items-center justify-between w-full gap-1">
                            <div className="flex items-center flex-grow">
                              <Checkbox
                                id={`col-toggle-${column.key}`}
                                checked={!!visibleColumns[column.key]}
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
              <PlusCircle className="mr-1 sm:mr-2 h-4 w-4" /> <span className="hidden sm:inline">Add New</span> Lead
            </Button>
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

      {leadForDetails && currentUser && (
        <LeadDetailsDialog
          isOpen={isLeadDetailsDialogOpen}
          onClose={() => {
            setIsLeadDetailsDialogOpen(false);
            setLeadForDetails(null);
          }}
          lead={leadForDetails}
          projectMap={projectMap}
          allSystemUsers={allSystemUsers}
          currentUser={currentUser}
          onOpenComments={handleViewLeadComments}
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
            // Data refreshes via listener
          }}
          lead={leadForComments}
          currentUser={currentUser}
        />
      )}
    </>
  );
}
    
