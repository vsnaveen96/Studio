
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
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { addLead, getGroups, getAllProjects } from "@/lib/mock-data";
import type { Lead, User, LeadStatus, Project, Group } from "@/types";
import { LEAD_STATUSES } from "@/types";
import { SARASWATE_PROJECTS_GROUP_NAME } from "@/lib/mock-data";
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
  projectIds: z.array(z.string()).optional(),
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
  const [saraswateProjects, setSaraswateProjects] = useState<Project[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
    setValue,
    watch
  } = useForm<LeadFormData>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      clientName: "",
      companyName: "",
      roleDesignation: "",
      email: "",
      phone: "",
      address: "",
      projectIds: [],
      country: "",
      notes: "",
      status: "Lead",
      lastContactDate: null,
    },
  });

  const selectedProjectIds = watch("projectIds") || [];

  useEffect(() => {
    const fetchSaraswateProjects = async () => {
      if (!isOpen) return;
      setIsLoadingProjects(true);
      try {
        const groups = await getGroups(null);
        const saraswateGroup = groups.find(g => g.name === SARASWATE_PROJECTS_GROUP_NAME);
        if (saraswateGroup) {
          const allProjects = await getAllProjects();
          const filteredProjects = allProjects.filter(p => p.groupId === saraswateGroup.id);
          setSaraswateProjects(filteredProjects);
        } else {
          setSaraswateProjects([]);
        }
      } catch (error) {
        console.error("Failed to fetch Saraswate projects:", error);
        toast({ title: "Error", description: "Could not load projects for assignment.", variant: "destructive" });
        setSaraswateProjects([]);
      } finally {
        setIsLoadingProjects(false);
      }
    };

    if (isOpen) {
        fetchSaraswateProjects();
    } else {
      // Reset form when dialog is closed, even if not submitted
      reset({
        clientName: "",
        companyName: "",
        roleDesignation: "",
        email: "",
        phone: "",
        address: "",
        projectIds: [],
        country: "",
        notes: "",
        status: "Lead",
        lastContactDate: null,
      });
    }
  }, [isOpen, toast, reset]);

  const onSubmit = async (data: LeadFormData) => {
    setIsSubmitting(true);
    try {
      const leadPayload: Omit<Lead, "id" | "createdAt" | "commentCount"> = {
        clientName: data.clientName,
        companyName: data.companyName || undefined,
        roleDesignation: data.roleDesignation || undefined,
        email: data.email || undefined,
        phone: data.phone || undefined,
        address: data.address || undefined,
        projectIds: data.projectIds || [],
        country: data.country || undefined,
        notes: data.notes || undefined,
        status: data.status,
        lastContactDate: data.lastContactDate ? data.lastContactDate.toISOString() : null,
        lastContactBy: data.lastContactDate ? currentUser.id : null,
      };
      await addLead(leadPayload, currentUser.id);
      toast({ title: "Lead Added", description: `${data.clientName} has been added to your leads.` });
      onLeadAdded();
      resetFormAndClose();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to add lead.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetFormAndClose = () => {
    reset();
    setSaraswateProjects([]);
    setIsDatePickerOpen(false);
    onClose();
  };

  const handleProjectSelection = (projectId: string) => {
    const currentSelected = selectedProjectIds;
    const newSelected = currentSelected.includes(projectId)
      ? currentSelected.filter(id => id !== projectId)
      : [...currentSelected, projectId];
    setValue("projectIds", newSelected, { shouldValidate: true, shouldDirty: true });
  };

  return (
    <Dialog 
      open={isOpen} 
      onOpenChange={(open) => {
        if (!open) { // If attempting to close
          if (isDirty) {
            // If form is dirty, do nothing on onOpenChange for now.
            // onInteractOutside will handle preventing closure.
            // The 'X' button will still call this, so user can still close dirty form with 'X'.
          } else {
            resetFormAndClose(); // If not dirty, standard close procedure
          }
        } else {
           // Dialog is opening
           reset({ // Ensure form is reset when opening
            clientName: "",
            companyName: "",
            roleDesignation: "",
            email: "",
            phone: "",
            address: "",
            projectIds: [],
            country: "",
            notes: "",
            status: "Lead",
            lastContactDate: null,
          });
        }
      }}
    >
      <DialogContent 
        className="flex flex-col max-h-[85vh] p-0 sm:max-w-2xl"
        onInteractOutside={(event) => {
          if (isDirty) {
            event.preventDefault();
            toast({
              title: "Unsaved Changes",
              description: "Please save or cancel your changes.",
              variant: "default",
            });
          }
        }}
      >
        <DialogHeader className="shrink-0 p-6 pb-4 border-b">
          <DialogTitle>Add New Lead</DialogTitle>
          <DialogDescription>
            Enter the details for the new lead or customer.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-scroll">
          <div className="p-6">
            <form onSubmit={handleSubmit(onSubmit)} id="add-lead-form" className="space-y-4">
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

              {/* Link Projects */}
              <div className="space-y-1.5">
                <Label>Link Projects from "{SARASWATE_PROJECTS_GROUP_NAME}"</Label>
                {isLoadingProjects ? (
                  <div className="flex items-center justify-center h-24 border rounded-md">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  </div>
                ) : saraswateProjects.length === 0 ? (
                  <p className="text-sm text-muted-foreground italic p-2 border rounded-md">
                    No projects found in "{SARASWATE_PROJECTS_GROUP_NAME}" or group not found.
                  </p>
                ) : (
                  <ScrollArea className="max-h-32 rounded-md border p-2">
                    <div className="space-y-1">
                      {saraswateProjects.map(project => (
                        <div key={project.id} className="flex items-center space-x-2">
                          <Checkbox
                            id={`project-link-${project.id}`}
                            checked={selectedProjectIds.includes(project.id)}
                            onCheckedChange={() => handleProjectSelection(project.id)}
                            disabled={isSubmitting}
                          />
                          <Label htmlFor={`project-link-${project.id}`} className="font-normal cursor-pointer">
                            {project.name}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
                {errors.projectIds && <p className="text-xs text-destructive">{errors.projectIds.message}</p>}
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
                      <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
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
                            onSelect={(date) => {
                              field.onChange(date);
                              setIsDatePickerOpen(false);
                            }}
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
            </form>
          </div>
        </div>
        <DialogFooter className="shrink-0 p-6 pt-4 border-t">
          <Button type="button" variant="outline" onClick={resetFormAndClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="add-lead-form" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Add Lead
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
