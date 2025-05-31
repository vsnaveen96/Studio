
"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Lead, User } from "@/types";
import { format, parseISO } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Link from "next/link";
import { Briefcase, Building, Mail, Phone, MapPin, Tag, CalendarDays, UserCircle, Info, Link2, FileText, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface LeadDetailsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  projectMap: Map<string, string>;
  allSystemUsers: User[];
  currentUser: User | null;
  onOpenComments: (lead: Lead) => void; 
}

const DetailItem: React.FC<{ icon: React.ElementType; label: string; value?: string | null | React.ReactNode; isLink?: boolean; href?: string; className?: string }> = ({ icon: Icon, label, value, isLink, href, className }) => {
  if (!value && typeof value !== 'number' && typeof value !== 'boolean') return null;
  return (
    <div className={cn("flex items-start space-x-3", className)}>
      <Icon className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        {isLink && href ? (
          <Link href={href} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline break-words">
            {value}
          </Link>
        ) : (
          <p className="text-sm text-foreground break-words">{value}</p>
        )}
      </div>
    </div>
  );
};


export function LeadDetailsDialog({
  isOpen,
  onClose,
  lead,
  projectMap,
  allSystemUsers,
  currentUser,
  onOpenComments, 
}: LeadDetailsDialogProps) {
  if (!lead) return null;

  const contactUser = lead.lastContactBy ? allSystemUsers.find(u => u.id === lead.lastContactBy) : null;

  const getFormattedDate = (dateInput?: string | null | number | Date) => {
    if (!dateInput) return "N/A";
    let isoDateString: string | undefined;
    if (typeof dateInput === 'string') {
      isoDateString = dateInput;
    } else if (typeof dateInput === 'number') {
      isoDateString = new Date(dateInput).toISOString();
    } else if (dateInput instanceof Date) {
      isoDateString = dateInput.toISOString();
    }

    if (isoDateString) {
      try {
        return format(parseISO(isoDateString), "PP pp");
      } catch (e) {
        return 'Invalid Date';
      }
    }
    return 'Invalid Date';
  };

  const handleViewCommentsClick = () => {
    onClose(); // Close this dialog first
    onOpenComments(lead); // Then open the comments dialog
  };


  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="flex flex-col max-h-[85vh] p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 p-6 pb-4 border-b">
          <DialogTitle className="flex items-center text-xl">
             <Briefcase className="h-5 w-5 mr-2 text-primary" /> Lead Details: {lead.clientName}
          </DialogTitle>
          {lead.companyName && <DialogDescription>{lead.companyName}</DialogDescription>}
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-scroll">
          <div className="p-6 space-y-6">
            {/* Basic Info Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <DetailItem icon={Briefcase} label="Client Name" value={lead.clientName} />
              <DetailItem icon={Building} label="Company Name" value={lead.companyName} />
              <DetailItem icon={Tag} label="Role/Designation" value={lead.roleDesignation} />
            </div>
            
            {/* Contact Information Section */}
            <div className="space-y-3">
                <h4 className="text-base font-semibold text-muted-foreground border-b pb-1 mb-3">Contact Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <DetailItem icon={Mail} label="Email" value={lead.email || "N/A"} />
                    <DetailItem icon={Phone} label="Phone" value={lead.phone || "N/A"} />
                    <DetailItem icon={MapPin} label="Country" value={lead.country || "N/A"} />
                    <DetailItem icon={MapPin} label="Address" value={lead.address || "N/A"} className="md:col-span-2" />
                </div>
            </div>

            {/* Status & Timeline Section */}
            <div className="space-y-3">
                <h4 className="text-base font-semibold text-muted-foreground border-b pb-1 mb-3">Status & Timeline</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <div className="flex items-start space-x-3">
                        <Tag className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
                        <div>
                            <p className="text-xs text-muted-foreground">Status</p>
                            <Badge variant={lead.status === "Customer" || lead.status === "Deal Closed" ? "default" : lead.status === "Dropped" ? "destructive" : "secondary"}>
                                {lead.status}
                            </Badge>
                        </div>
                    </div>
                    <DetailItem icon={CalendarDays} label="Created At" value={getFormattedDate(lead.createdAt)} />
                    <DetailItem icon={CalendarDays} label="Last Contact Date" value={getFormattedDate(lead.lastContactDate)} />
                    {contactUser && (
                        <div className="flex items-start space-x-3">
                            <UserCircle className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                                <p className="text-xs text-muted-foreground">Last Contact By</p>
                                <div className="flex items-center space-x-2 text-sm">
                                    <Avatar className="h-5 w-5">
                                    <AvatarImage src={contactUser.avatarUrl || undefined} alt={contactUser.name || 'User'} data-ai-hint={contactUser.dataAiHint || "person"} />
                                    <AvatarFallback className="text-xs">{contactUser.name ? contactUser.name.charAt(0).toUpperCase() : 'U'}</AvatarFallback>
                                    </Avatar>
                                    <span>{currentUser?.id === contactUser.id ? 'You' : contactUser.name}</span>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Notes Section */}
            {lead.notes && (
                 <div className="space-y-2">
                    <h4 className="text-base font-semibold text-muted-foreground border-b pb-1 mb-3 flex items-center"><FileText className="h-4 w-4 mr-2"/>Notes</h4>
                    <p className="text-sm bg-muted/30 p-3 rounded-md whitespace-pre-wrap break-words">{lead.notes}</p>
                </div>
            )}

            {/* Linked Projects Section */}
            {lead.projectIds && lead.projectIds.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-base font-semibold text-muted-foreground border-b pb-1 mb-3 flex items-center"><Link2 className="h-4 w-4 mr-2"/>Linked Projects</h4>
                <ul className="list-none pl-0 space-y-1.5">
                  {[...(lead.projectIds || [])].reverse().map(pid => {
                    const projectName = projectMap.get(pid);
                    return (
                      <li key={pid} className="text-sm p-2 rounded-md border border-transparent hover:border-border hover:bg-muted/50 transition-colors">
                        {projectName ? (
                          <Link href={`/projects/${pid}`} className="text-primary hover:underline font-medium">
                            {projectName}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground italic">Unknown Project ({pid.substring(0, 8)}...)</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 p-6 pt-4 border-t mt-auto flex flex-col sm:flex-row gap-2 justify-end">
          <Button variant="outline" onClick={onClose} className="w-full sm:w-auto">
            Close
          </Button>
          <Button variant="default" onClick={handleViewCommentsClick} className="w-full sm:w-auto">
            <MessageSquare className="mr-2 h-4 w-4" />
            View Follow-ups ({lead.commentCount || 0})
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
