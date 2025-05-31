
"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { Lead, User, Project } from "@/types";
import { format, parseISO } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Link from "next/link";
import { Briefcase, Building, Mail, Phone, MapPin, Tag, CalendarDays, UserCircle, Info, Link2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface LeadDetailsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  projectMap: Map<string, string>;
  allSystemUsers: User[];
  currentUser: User | null; // For potential future use or consistency
}

const DetailItem: React.FC<{ icon: React.ElementType; label: string; value?: string | null | React.ReactNode; isLink?: boolean; href?: string }> = ({ icon: Icon, label, value, isLink, href }) => {
  if (!value && typeof value !== 'number') return null; // Don't render if value is empty, null, or undefined (unless it's 0)
  return (
    <div className="flex items-start space-x-3">
      <Icon className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
      <div className="flex-1">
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


  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="flex flex-col max-h-[85vh] p-0 sm:max-w-lg">
        <DialogHeader className="shrink-0 p-6 pb-4 border-b">
          <DialogTitle className="flex items-center">
             <Briefcase className="h-6 w-6 mr-2 text-primary" /> Lead Details: {lead.clientName}
          </DialogTitle>
          {lead.companyName && <DialogDescription>{lead.companyName}</DialogDescription>}
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0">
          <div className="p-6 space-y-4">
            <DetailItem icon={Briefcase} label="Client Name" value={lead.clientName} />
            {lead.companyName && <DetailItem icon={Building} label="Company Name" value={lead.companyName} />}
            {lead.roleDesignation && <DetailItem icon={Tag} label="Role/Designation" value={lead.roleDesignation} />}
            
            <div className="pt-2 space-y-4">
                <h4 className="text-sm font-medium text-muted-foreground">Contact Information</h4>
                <DetailItem icon={Mail} label="Email" value={lead.email || "N/A"} />
                <DetailItem icon={Phone} label="Phone" value={lead.phone || "N/A"} />
                <DetailItem icon={MapPin} label="Country" value={lead.country || "N/A"} />
                {lead.address && <DetailItem icon={MapPin} label="Address" value={lead.address} />}
            </div>

            <div className="pt-2 space-y-4">
                <h4 className="text-sm font-medium text-muted-foreground">Status & Timeline</h4>
                <div className="flex items-center space-x-3">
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

            {lead.notes && (
                 <div className="pt-2 space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground flex items-center"><Info className="h-4 w-4 mr-2"/>Notes</h4>
                    <p className="text-sm bg-muted/50 p-3 rounded-md whitespace-pre-wrap">{lead.notes}</p>
                </div>
            )}

            {lead.projectIds && lead.projectIds.length > 0 && (
              <div className="pt-2 space-y-2">
                <h4 className="text-sm font-medium text-muted-foreground flex items-center"><Link2 className="h-4 w-4 mr-2"/>Linked Projects</h4>
                <ul className="list-none pl-0 space-y-1">
                  {[...(lead.projectIds || [])].reverse().map(pid => {
                    const projectName = projectMap.get(pid);
                    return (
                      <li key={pid} className="text-sm">
                        {projectName ? (
                          <Link href={`/projects/${pid}`} className="text-primary hover:underline">
                            {projectName}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">Unknown Project ({pid.substring(0, 8)}...)</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="shrink-0 p-6 pt-4 border-t">
          <Button variant="outline" onClick={onClose} className="w-full">
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
