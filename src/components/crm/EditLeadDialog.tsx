
"use client";

import { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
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
import { updateLead } from "@/lib/mock-data";
import type { Lead, User, LeadStatus } from "@/types";
import { LEAD_STATUSES } from "@/types";
import { CalendarIcon, Loader2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

interface EditLeadDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onLeadUpdated: () => void;
  lead: Lead | null;
  currentUser: User;
}

const leadSchema = z.object({
  clientName: z.string().min(1, "Client name is required"),
  companyName: z.string().optional(),
  roleDesignation: z.string().optional(),
  email: z.string().email("Invalid email address").optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  projects: z.string().optional(),
  country: z.string().optional(),
  notes: z.string().optional(),
  status: z.custom<LeadStatus>((val) => LEAD_STATUSES.includes(val as LeadStatus), {
    message: "Invalid lead status",
  }),
  lastContactDate: z.date().optional().nullable(),
});

type LeadFormData = z.infer<typeof leadSchema>;

export function EditLeadDialog({ isOpen, onClose, onLeadUpdated, lead, currentUser }: EditLeadDialogProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty }, // Added isDirty to track form changes
  } = useForm<LeadFormData>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      clientName: "",
      companyName: "",
      roleDesignation: "",
      email: "",
      phone: "",
      address: "",
      projects: "",
      country: "",
      notes: "",
      status: "Lead",
      lastContactDate: null,
    },
  });

  useEffect(() => {
    if (lead) {
      reset({
        clientName: lead.clientName,
        companyName: lead.companyName || "",
        roleDesignation: lead.roleDesignation || "",
        email: lead.email || "",
        phone: lead.phone || "",
        address: lead.address || "",
        projects: lead.projects?.join(", ") || "",
        country: lead.country || "",
        notes: lead.notes || "",
        status: lead.status,
        lastContactDate: lead.lastContactDate ? parseISO(lead.lastContactDate) : null,
      });
    }
  }, [lead, reset]);

  const onSubmit = async (data: LeadFormData) => {
    if (!lead) return;
    if (!isDirty) {
        toast({ title: "No Changes", description: "No changes were made to the lead details." });
        onClose();
        return;
    }
    setIsSubmitting(true);
    try {
      const leadUpdates: Partial<Omit<Lead, "id" | "createdAt">> = {
        ...data,
        projects: data.projects ? data.projects.split(',').map(p => p.trim()).filter(p => p) : [],
        lastContactDate: data.lastContactDate ? data.lastContactDate.toISOString() : null,
        // lastContactBy will be set by updateLead function if lastContactDate is changed
      };
      
      await updateLead(lead.id, leadUpdates, currentUser.id);
      toast({ title: "Lead Updated", description: `${data.clientName}'s details have been updated.` });
      onLeadUpdated();
      onClose(); // Reset is handled by useEffect when lead changes or dialog closes
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update lead.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    // Reset is handled by useEffect if lead changes, or on successful submit.
    // If closing manually without submit, reset to original lead values.
    if (lead) {
         reset({
            clientName: lead.clientName,
            companyName: lead.companyName || "",
            roleDesignation: lead.roleDesignation || "",
            email: lead.email || "",
            phone: lead.phone || "",
            address: lead.address || "",
            projects: lead.projects?.join(", ") || "",
            country: lead.country || "",
            notes: lead.notes || "",
            status: lead.status,
            lastContactDate: lead.lastContactDate ? parseISO(lead.lastContactDate) : null,
        });
    } else {
        reset(); // Reset to default if no lead (should not happen if dialog opens with a lead)
    }
    onClose();
  };

  if (!lead) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Edit Lead: {lead.clientName}</DialogTitle>
          <DialogDescription>
            Update the details for this lead or customer.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)}>
          <ScrollArea className="max-h-[calc(80vh-150px)] p-1 pr-3 -mr-1">
            <div className="grid gap-4 py-4 pr-2">
              {/* Fields are similar to AddLeadDialog, pre-filled via react-hook-form's reset */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="editClientName">Client Name *</Label>
                  <Controller
                    name="clientName"
                    control={control}
                    render={({ field }) => <Input id="editClientName" {...field} />}
                  />
                  {errors.clientName && <p className="text-xs text-destructive">{errors.clientName.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="editCompanyName">Company Name</Label>
                  <Controller
                    name="companyName"
                    control={control}
                    render={({ field }) => <Input id="editCompanyName" {...field} />}
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="editRoleDesignation">Role/Designation</Label>
                  <Controller
                    name="roleDesignation"
                    control={control}
                    render={({ field }) => <Input id="editRoleDesignation" {...field} />}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="editEmail">Email</Label>
                  <Controller
                    name="email"
                    control={control}
                    render={({ field }) => <Input id="editEmail" type="email" {...field} />}
                  />
                  {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
                </div>
              </div>
              
              <div className="grid md:grid-cols-2 gap-4">
                 <div className="space-y-1.5">
                  <Label htmlFor="editPhone">Phone</Label>
                  <Controller
                    name="phone"
                    control={control}
                    render={({ field }) => <Input id="editPhone" {...field} />}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="editCountry">Country</Label>
                  <Controller
                    name="country"
                    control={control}
                    render={({ field }) => <Input id="editCountry" {...field} />}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editAddress">Address</Label>
                <Controller
                  name="address"
                  control={control}
                  render={({ field }) => <Textarea id="editAddress" {...field} />}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editProjects">Projects (comma-separated)</Label>
                <Controller
                  name="projects"
                  control={control}
                  render={({ field }) => <Input id="editProjects" {...field} />}
                />
              </div>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="editStatus">Status *</Label>
                  <Controller
                    name="status"
                    control={control}
                    render={({ field }) => (
                      <Select onValueChange={field.onChange} value={field.value}>
                        <SelectTrigger id="editStatus">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          {LEAD_STATUSES.map(statusVal => (
                            <SelectItem key={statusVal} value={statusVal}>{statusVal}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.status && <p className="text-xs text-destructive">{errors.status.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="editLastContactDate">Last Contact Date</Label>
                  <Controller
                    name="lastContactDate"
                    control={control}
                    render={({ field }) => (
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant={"outline"}
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={field.value || undefined}
                            onSelect={field.onChange}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    )}
                  />
                </div>
              </div>
              
              <div className="space-y-1.5">
                <Label htmlFor="editNotes">Notes</Label>
                <Controller
                  name="notes"
                  control={control}
                  render={({ field }) => <Textarea id="editNotes" rows={4} {...field} />}
                />
              </div>
            </div>
          </ScrollArea>
          <DialogFooter className="pt-4 border-t mt-2">
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || !isDirty}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
