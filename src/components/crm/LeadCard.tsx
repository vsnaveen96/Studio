
"use client";

import React from "react"; // Import React for React.memo
import type { Lead, LeadStatus, User, Project } from "@/types";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label"; 
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LEAD_STATUSES } from "@/types";
import { format, parseISO } from "date-fns";
import { MoreVertical, Edit, Trash2, FolderPlus, MessageSquare, Loader2, Link2, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";

interface LeadCardProps {
  lead: Lead;
  leadIndex: number;
  currentTabKey: "activeLeads" | "customers" | "dropped";
  onEditLead: (lead: Lead) => void;
  onDeleteLead: (lead: Lead) => void;
  onViewComments: (lead: Lead) => void;
  onCreateProjectForLead: (lead: Lead) => void;
  onViewDetails: (lead: Lead) => void;
  onStatusChange: (leadId: string, newStatus: LeadStatus) => void;
  isSelected: boolean;
  onSelectLead: (leadId: string, checked: boolean) => void;
  currentUser: User | null;
  allSystemUsers: User[];
  projectMap: Map<string, string>;
  updatingStatusLeadId: string | null;
  canCreateProject: boolean;
  canDeleteThisLead: boolean; // New prop
}

const LeadCardComponent: React.FC<LeadCardProps> = ({
  lead,
  leadIndex,
  currentTabKey,
  onEditLead,
  onDeleteLead,
  onViewComments,
  onCreateProjectForLead,
  onViewDetails,
  onStatusChange,
  isSelected,
  onSelectLead,
  currentUser,
  allSystemUsers,
  projectMap,
  updatingStatusLeadId,
  canCreateProject,
  canDeleteThisLead, // Destructure new prop
}) => {
  const contactUser = lead.lastContactBy ? allSystemUsers.find(u => u.id === lead.lastContactBy) : null;

  let prefix = 'L-';
  if (currentTabKey === 'customers') prefix = 'C-';
  else if (currentTabKey === 'dropped') prefix = 'D-';
  const displayLeadId = `${prefix}${leadIndex + 1}`;

  const getFormattedLastContactDate = () => {
    if (!lead.lastContactDate) return 'No last contact';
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
        return format(parseISO(isoDateString), "PP");
      } catch (e) {
        // console.error("Error parsing ISO string for lastContactDate in LeadCard:", isoDateString, "Lead ID:", lead.id, e);
        return 'Invalid Date';
      }
    }
    return 'Invalid Date';
  };


  return (
    <Card className={cn("flex flex-col", isSelected && "ring-2 ring-primary")}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-grow min-w-0">
             <Checkbox
                checked={isSelected}
                onCheckedChange={(checked) => onSelectLead(lead.id, !!checked)}
                aria-label={`Select lead ${lead.clientName}`}
                className="mt-1 shrink-0"
             />
            <div className="flex-grow min-w-0">
                <CardTitle className="text-lg font-semibold truncate" title={lead.clientName}>{lead.clientName}</CardTitle>
                {lead.companyName && <CardDescription className="text-sm truncate" title={lead.companyName}>{lead.companyName}</CardDescription>}
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onViewDetails(lead)}>
                <Eye className="mr-2 h-4 w-4" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onEditLead(lead)}>
                <Edit className="mr-2 h-4 w-4" /> Edit
              </DropdownMenuItem>
              {canCreateProject && (lead.status === "Customer" || lead.status === "Deal Closed") && (
                <DropdownMenuItem onClick={() => onCreateProjectForLead(lead)}>
                  <FolderPlus className="mr-2 h-4 w-4" /> Create Project
                </DropdownMenuItem>
              )}
              {canDeleteThisLead && ( // Conditionally render delete option
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onDeleteLead(lead)} className="text-destructive focus:text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" /> Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm flex-grow">
        <p className="font-mono text-xs text-muted-foreground" title={lead.id}>ID: {displayLeadId}</p>
        
        <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Status</Label>
            <Select
                value={lead.status}
                onValueChange={(newStatus) => onStatusChange(lead.id, newStatus as LeadStatus)}
                disabled={updatingStatusLeadId === lead.id}
            >
                <SelectTrigger className="h-8 text-xs w-full">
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
        </div>

        {lead.email && <p className="text-xs text-muted-foreground truncate" title={lead.email}>Email: <span className="text-foreground">{lead.email}</span></p>}
        {lead.phone && <p className="text-xs text-muted-foreground">Phone: <span className="text-foreground">{lead.phone}</span></p>}
        {lead.country && <p className="text-xs text-muted-foreground">Country: <span className="text-foreground">{lead.country}</span></p>}

        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          <div>
            {lead.lastContactDate ? (
              <div className="flex items-center space-x-1.5">
                {contactUser && (
                  <Avatar className="h-5 w-5">
                    <AvatarImage src={contactUser.avatarUrl || undefined} alt={contactUser.name || 'User'} data-ai-hint={contactUser.dataAiHint || "person"}/>
                    <AvatarFallback>{contactUser.name ? contactUser.name.charAt(0).toUpperCase() : 'U'}</AvatarFallback>
                  </Avatar>
                )}
                <span title={contactUser ? `Last contact by ${currentUser?.id === contactUser.id ? 'You' : contactUser.name}` : ''}>
                  {getFormattedLastContactDate()}
                </span>
              </div>
            ) : (
              <span>No last contact</span>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onViewComments(lead)}
            className="text-xs px-1.5 py-0.5 h-auto text-muted-foreground hover:text-primary"
            title={`View comments for ${lead.clientName}`}
          >
            <MessageSquare className="h-3.5 w-3.5 mr-1" />
            <span>{lead.commentCount || 0}</span>
          </Button>
        </div>
        {lead.projectIds && lead.projectIds.length > 0 && (
          <div className="pt-1">
            <p className="text-xs text-muted-foreground mb-0.5">Linked Projects:</p>
            <div className="flex flex-col space-y-0.5 max-h-16 overflow-y-auto">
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
          </div>
        )}
      </CardContent>
      <CardFooter className="text-xs text-muted-foreground pt-2 pb-3 border-t flex justify-between items-center">
        <span>Created: {format(new Date(lead.createdAt), "PP pp")}</span>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-primary" onClick={() => onViewDetails(lead)} title="View Details">
          <Eye className="h-4 w-4" />
        </Button>
      </CardFooter>
    </Card>
  );
}

export const LeadCard = React.memo(LeadCardComponent);
