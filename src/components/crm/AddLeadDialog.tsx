
"use client";

import { useState } from "react";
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
import { addLead } from "@/lib/mock-data";
import type { Lead, User, LeadStatus } from "@/types";
import { LEAD_STATUSES } from "@/types";
import { CalendarIcon, Loader2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

interface AddLeadDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onLeadAdded: () => void;
  currentUser: User;
}

const leadSchema = z.object({
  clientName: z.string().min(1, "Client name is required"),
  companyName: z.string().optional(),
  roleDesignation: z.string().optional(),
  email: z.string().email("Invalid email address").optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  projects: z.string().optional(), // Storing as comma-separated string for simplicity
  country: z.string().optional(),
  notes: z.string().optional(),
  status: z.custom<LeadStatus>((val) => LEAD_STATUSES.includes(val as LeadStatus), {
    message: "Invalid lead status",
  }),
  lastContactDate: z.date().optional().nullable(),
});

type LeadFormData = z.infer<typeof leadSchema>;

export function AddLeadDialog({ isOpen, onClose, onLeadAdded, currentUser }: AddLeadDialogProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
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

  const onSubmit = async (data: LeadFormData) => {
    setIsSubmitting(true);
    try {
      const leadPayload: Omit<Lead, "id" | "createdAt"> = {
        ...data,
        projects: data.projects ? data.projects.split(',').map(p => p.trim()).filter(p => p) : [],
        lastContactDate: data.lastContactDate ? data.lastContactDate.toISOString() : null,
        lastContactBy: data.lastContactDate ? currentUser.id : undefined, // Only set if date is set
      };
      await addLead(leadPayload, currentUser.id);
      toast({ title: "Lead Added", description: `${data.clientName} has been added to your leads.` });
      onLeadAdded();
      reset();
      onClose();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to add lead.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Add New Lead</DialogTitle>
          <DialogDescription>
            Enter the details for the new lead or customer.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)}>
          <ScrollArea className="max-h-[calc(80vh-150px)] p-1 pr-3 -mr-1"> {/* Adjusted for padding */}
            <div className="grid gap-4 py-4 pr-2">
              {/* Basic Info */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="clientName">Client Name *</Label>
                  <Controller
                    name="clientName"
                    control={control}
                    render={({ field }) => <Input id="clientName" placeholder="John Doe" {...field} />}
                  />
                  {errors.clientName && <p className="text-xs text-destructive">{errors.clientName.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="companyName">Company Name</Label>
                  <Controller
                    name="companyName"
                    control={control}
                    render={({ field }) => <Input id="companyName" placeholder="Acme Corp" {...field} />}
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="roleDesignation">Role/Designation</Label>
                  <Controller
                    name="roleDesignation"
                    control={control}
                    render={({ field }) => <Input id="roleDesignation" placeholder="CEO, Project Manager" {...field} />}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Controller
                    name="email"
                    control={control}
                    render={({ field }) => <Input id="email" type="email" placeholder="john.doe@example.com" {...field} />}
                  />
                  {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
                </div>
              </div>
              
              <div className="grid md:grid-cols-2 gap-4">
                 <div className="space-y-1.5">
                  <Label htmlFor="phone">Phone</Label>
                  <Controller
                    name="phone"
                    control={control}
                    render={({ field }) => <Input id="phone" placeholder="+1 234 567 890" {...field} />}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="country">Country</Label>
                  <Controller
                    name="country"
                    control={control}
                    render={({ field }) => <Input id="country" placeholder="e.g., USA, India" {...field} />}
                  />
                </div>
              </div>

              {/* Address */}
              <div className="space-y-1.5">
                <Label htmlFor="address">Address</Label>
                <Controller
                  name="address"
                  control={control}
                  render={({ field }) => <Textarea id="address" placeholder="123 Main St, Anytown" {...field} />}
                />
              </div>

              {/* Projects */}
              <div className="space-y-1.5">
                <Label htmlFor="projects">Projects (comma-separated)</Label>
                <Controller
                  name="projects"
                  control={control}
                  render={({ field }) => <Input id="projects" placeholder="Website Redesign, Mobile App Dev" {...field} />}
                />
              </div>
              
              {/* Status & Contact Date */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="status">Status *</Label>
                  <Controller
                    name="status"
                    control={control}
                    render={({ field }) => (
                      <Select onValueChange={field.onChange} value={field.value}>
                        <SelectTrigger id="status">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          {LEAD_STATUSES.map(status => (
                            <SelectItem key={status} value={status}>{status}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.status && <p className="text-xs text-destructive">{errors.status.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lastContactDate">Last Contact Date</Label>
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
              
              {/* Notes */}
              <div className="space-y-1.5">
                <Label htmlFor="notes">Notes</Label>
                <Controller
                  name="notes"
                  control={control}
                  render={({ field }) => <Textarea id="notes" placeholder="Additional notes about the lead..." rows={4} {...field} />}
                />
              </div>
            </div>
          </ScrollArea>
          <DialogFooter className="pt-4 border-t mt-2">
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add Lead
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
