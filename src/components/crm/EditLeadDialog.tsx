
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
import { updateLead, getGroups, getAllProjects } from "@/lib/mock-data";
import type { Lead, User, LeadStatus, Project, Group } from "@/types";
import { LEAD_STATUSES } from "@/types";
import { SARASWATE_PROJECTS_GROUP_NAME } from "@/lib/mock-data";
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
  projectIds: z.array(z.string()).optional(),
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
    if (lead) {
      let processedLastContactDate: Date | null = null;
      if (lead.lastContactDate) {
        if (typeof lead.lastContactDate === 'string') {
          try {
            processedLastContactDate = parseISO(lead.lastContactDate);
          } catch (e) {
            console.error("Error parsing lastContactDate string in EditLeadDialog:", lead.lastContactDate, e);
            processedLastContactDate = null;
          }
        } else if (typeof lead.lastContactDate === 'number') {
          processedLastContactDate = new Date(lead.lastContactDate);
        } else if (lead.lastContactDate instanceof Date) {
          processedLastContactDate = lead.lastContactDate;
        }
      }

      reset({
        clientName: lead.clientName,
        companyName: lead.companyName || "",
        roleDesignation: lead.roleDesignation || "",
        email: lead.email || "",
        phone: lead.phone || "",
        address: lead.address || "",
        projectIds: lead.projectIds || [],
        country: lead.country || "",
        notes: lead.notes || "",
        status: lead.status,
        lastContactDate: processedLastContactDate,
      });
    }
  }, [lead, reset]);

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
          console.warn(`Group "${SARASWATE_PROJECTS_GROUP_NAME}" not found.`);
        }
      } catch (error) {
        console.error("Failed to fetch Saraswate projects:", error);
        toast({ title: "Error", description: "Could not load projects for assignment.", variant: "destructive" });
        setSaraswateProjects([]);
      } finally {
        setIsLoadingProjects(false);
      }
    };

    fetchSaraswateProjects();
  }, [isOpen, toast]);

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
        projectIds: data.projectIds || [],
        lastContactDate: data.lastContactDate ? data.lastContactDate.toISOString() : null,
      };

      // Only include lastContactBy if lastContactDate is being set or changed
      if (data.lastContactDate) {
        leadUpdates.lastContactBy = currentUser.id;
      } else if (data.lastContactDate === null) { // If date is cleared
        leadUpdates.lastContactBy = null;
      }
      // If lastContactDate is not in `data` (i.e., not changed by user), lastContactBy is not touched

      await updateLead(lead.id, leadUpdates, currentUser.id);
      toast({ title: "Lead Updated", description: `${data.clientName}'s details have been updated.` });
      onLeadUpdated();
      setSaraswateProjects([]);
      handleClose(); // Use consistent close logic
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update lead.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    if (lead) {
         let processedLastContactDate: Date | null = null;
          if (lead.lastContactDate) {
            if (typeof lead.lastContactDate === 'string') {
              try {
                processedLastContactDate = parseISO(lead.lastContactDate);
              } catch (e) {
                processedLastContactDate = null;
              }
            } else if (typeof lead.lastContactDate === 'number') {
              processedLastContactDate = new Date(lead.lastContactDate);
            } else if (lead.lastContactDate instanceof Date) {
              processedLastContactDate = lead.lastContactDate;
            }
          }
         reset({
            clientName: lead.clientName,
            companyName: lead.companyName || "",
            roleDesignation: lead.roleDesignation || "",
            email: lead.email || "",
            phone: lead.phone || "",
            address: lead.address || "",
            projectIds: lead.projectIds || [],
            country: lead.country || "",
            notes: lead.notes || "",
            status: lead.status,
            lastContactDate: processedLastContactDate,
        });
    } else {
        reset();
    }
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


  if (!lead) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="flex flex-col max-h-[85vh] p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 p-6 pb-4 border-b">
          <DialogTitle>Edit Lead: {lead.clientName}</DialogTitle>
          <DialogDescription>
            Update the details for this lead or customer.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-scroll">
          <div className="p-6">
            <form onSubmit={handleSubmit(onSubmit)} id="edit-lead-form" className="space-y-4">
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
                            id={`edit-project-link-${project.id}`}
                            checked={selectedProjectIds.includes(project.id)}
                            onCheckedChange={() => handleProjectSelection(project.id)}
                            disabled={isSubmitting}
                          />
                          <Label htmlFor={`edit-project-link-${project.id}`} className="font-normal cursor-pointer">
                            {project.name}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
                {errors.projectIds && <p className="text-xs text-destructive">{errors.projectIds.message}</p>}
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
                      <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            variant={"outline"}
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                            disabled={isSubmitting}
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

              <div className="space-y-1.5">
                <Label htmlFor="editNotes">Notes</Label>
                <Controller
                  name="notes"
                  control={control}
                  render={({ field }) => <Textarea id="editNotes" rows={4} {...field} />}
                />
              </div>
            </form>
          </div>
        </div>
        <DialogFooter className="shrink-0 p-6 pt-4 border-t">
          <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="edit-lead-form" disabled={isSubmitting || !isDirty}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

