
'use client';

import { useState, useTransition, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format, parseISO } from 'date-fns';
import { Cake, Loader2, Bell, AlarmClock, Tags, Check, Search, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectSeparator } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from "@/components/ui/switch";
import type { Event, ReminderUnit, Label } from '@/lib/types';
import TimePicker from '@/components/time-picker';
import DatePicker from '@/components/date-picker';
import { useLabels } from '@/hooks/use-labels';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';

const reminderUnits: ReminderUnit[] = ['minutes', 'hours', 'days', 'weeks', 'months'];

const formSchema = z.object({
  title: z.string().min(1, 'Title is required.'),
  description: z.string().optional(),
  labelIds: z.array(z.string()).optional(),
  date: z.date({ required_error: 'A date is required.' }),
  time: z.string({ required_error: 'A time is required.' }).regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format.'),
  repeat: z.enum(['none', 'daily', 'weekly', 'monthly', 'yearly', 'about']),
  repeatAbout: z.string().optional(),
  reminderEnabled: z.boolean().default(false),
  reminderValue: z.number().min(1).optional(),
  reminderUnit: z.enum(reminderUnits).optional(),
  alarm: z.boolean().default(false),
  isBirthday: z.boolean().default(false),
  remindBefore: z.boolean().default(false),
  alarmTone: z.enum(['default', 'custom']).optional(),
});


type AddEventFormProps = {
  onEventSubmit: (event: Omit<Event, 'id'>) => void;
  eventToEdit: Event | null;
};

// New Component for Label Selection Sheet
const LabelSelectionSheet = ({
    isOpen,
    onOpenChange,
    allLabels,
    selectedLabelIds,
    onSelectedLabelIdsChange,
}: {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    allLabels: Label[];
    selectedLabelIds: string[];
    onSelectedLabelIdsChange: (ids: string[]) => void;
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [localSelectedIds, setLocalSelectedIds] = useState(selectedLabelIds);

    useEffect(() => {
        setLocalSelectedIds(selectedLabelIds);
    }, [selectedLabelIds, isOpen]);

    const filteredLabels = useMemo(() => {
        return allLabels.filter(label =>
            label.name.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [allLabels, searchTerm]);

    const handleToggle = (labelId: string) => {
        setLocalSelectedIds(prev =>
            prev.includes(labelId) ? prev.filter(id => id !== labelId) : [...prev, labelId]
        );
    };

    const handleDone = () => {
        onSelectedLabelIdsChange(localSelectedIds);
        onOpenChange(false);
    };
    
    const handleSheetOpenChange = (open: boolean) => {
        if (!open) {
          // Reset local state if sheet is closed without saving
          setLocalSelectedIds(selectedLabelIds);
        }
        onOpenChange(open);
    }

    return (
        <Sheet open={isOpen} onOpenChange={handleSheetOpenChange}>
            <SheetContent side="bottom" className="h-4/5 flex flex-col">
                <SheetHeader className="p-4">
                    <SheetTitle>Assign Labels</SheetTitle>
                </SheetHeader>
                <div className="px-4 pb-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                        <Input
                            placeholder="Search labels..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="pl-10"
                        />
                         {searchTerm && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                            onClick={() => setSearchTerm('')}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                    </div>
                </div>
                <ScrollArea className="flex-1">
                    <div className="px-4 space-y-1">
                        {filteredLabels.length > 0 ? (
                            filteredLabels.map(label => (
                                <div
                                    key={label.id}
                                    onClick={() => handleToggle(label.id)}
                                    className="flex items-center space-x-3 p-3 rounded-md hover:bg-accent cursor-pointer"
                                >
                                    <Checkbox
                                        id={`label-${label.id}`}
                                        checked={localSelectedIds.includes(label.id)}
                                        onCheckedChange={() => handleToggle(label.id)}
                                    />
                                    <span
                                        className="w-4 h-4 rounded-full"
                                        style={{ backgroundColor: label.color }}
                                    />
                                    <label
                                        htmlFor={`label-${label.id}`}
                                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 flex-1"
                                    >
                                        {label.name}
                                    </label>
                                </div>
                            ))
                        ) : (
                            <p className="text-center text-muted-foreground py-8">No labels found.</p>
                        )}
                    </div>
                </ScrollArea>
                <SheetFooter className="p-4 border-t">
                    <Button onClick={handleDone} className="w-full">
                        Done
                    </Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
};


export default function AddEventForm({ onEventSubmit, eventToEdit }: AddEventFormProps) {
  const [isPending, startTransition] = useTransition();
  const { labels, getLabelById } = useLabels();
  const [isLabelSheetOpen, setLabelSheetOpen] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      description: '',
      labelIds: [],
      repeat: 'none',
      repeatAbout: '',
      date: new Date(),
      time: format(new Date(), 'HH:mm'),
      reminderEnabled: false,
      remindBefore: false,
      reminderValue: 15,
      reminderUnit: 'minutes',
      alarm: false,
      isBirthday: false,
      alarmTone: 'default',
    },
  });

  useEffect(() => {
    if (eventToEdit) {
      const eventDate = parseISO(eventToEdit.date);
      form.reset({
        title: eventToEdit.title,
        description: eventToEdit.description,
        date: eventDate,
        time: format(eventDate, 'HH:mm'),
        repeat: eventToEdit.repeat,
        repeatAbout: eventToEdit.repeatAbout ?? '',
        reminderEnabled: eventToEdit.reminderEnabled,
        remindBefore: !!eventToEdit.reminderValue,
        reminderValue: eventToEdit.reminderValue,
        reminderUnit: eventToEdit.reminderUnit,
        alarm: eventToEdit.alarm,
        isBirthday: eventToEdit.isBirthday,
        alarmTone: eventToEdit.alarmTone || 'default',
        labelIds: eventToEdit.labelIds || [],
      });
    } else {
      const now = new Date();
      form.reset({
        title: '',
        description: '',
        repeat: 'none',
        repeatAbout: '',
        date: now,
        time: format(now, 'HH:mm'),
        reminderEnabled: false,
        remindBefore: false,
        reminderValue: 15,
        reminderUnit: 'minutes',
        alarm: false,
        isBirthday: false,
        alarmTone: 'default',
        labelIds: [],
      });
    }
  }, [eventToEdit, form]);
  
  const repeatValue = form.watch('repeat');
  const isBirthdayValue = form.watch('isBirthday');
  const reminderEnabledValue = form.watch('reminderEnabled');
  const alarmValue = form.watch('alarm');
  const remindBeforeValue = form.watch('remindBefore');
  const selectedLabelIds = form.watch('labelIds') || [];
  
  useEffect(() => {
    if (remindBeforeValue) {
        if (!form.getValues('reminderValue')) {
            form.setError('reminderValue', { type: 'manual', message: 'Value is required.' });
        } else {
            form.clearErrors('reminderValue');
        }
        if (!form.getValues('reminderUnit')) {
            form.setError('reminderUnit', { type: 'manual', message: 'Unit is required.' });
        } else {
            form.clearErrors('reminderUnit');
        }
    } else {
        form.clearErrors('reminderValue');
        form.clearErrors('reminderUnit');
    }
  }, [remindBeforeValue, form]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    if (remindBeforeValue) {
      if (!values.reminderValue) {
        form.setError('reminderValue', { type: 'custom', message: 'Value is required.' });
        return;
      }
      if (!values.reminderUnit) {
        form.setError('reminderUnit', { type: 'custom', message: 'Unit is required.' });
        return;
      }
    }
    
    startTransition(() => {
      const [hours, minutes] = values.time.split(':').map(Number);
      const combinedDateTime = new Date(values.date);
      combinedDateTime.setHours(hours, minutes, 0, 0);

      onEventSubmit({
        ...values,
        date: combinedDateTime.toISOString(),
        reminderValue: remindBeforeValue ? (values.reminderValue || 15) : undefined,
        reminderUnit: remindBeforeValue ? (values.reminderUnit || 'minutes') : undefined,
      });
      const now = new Date();
      form.reset({
        title: '',
        description: '',
        repeat: 'none',
        repeatAbout: '',
        date: now,
        time: format(now, 'HH:mm'),
        reminderEnabled: false,
        remindBefore: false,
        reminderValue: 15,
        reminderUnit: 'minutes',
        alarm: false,
        isBirthday: false,
        alarmTone: 'default',
        labelIds: [],
      });
    });
  };

  const handleBirthdayToggle = () => {
    form.setValue('isBirthday', !form.getValues('isBirthday'));
  };
  
  const timeValue = form.watch('time');
  const dateValue = form.watch('date');

  useEffect(() => {
    if (timeValue && dateValue) {
        const [h, m] = timeValue.split(':').map(Number);
        const newDate = new Date(dateValue);
        
        if (newDate.getHours() !== h || newDate.getMinutes() !== m) {
          newDate.setHours(h, m, 0, 0);
          form.setValue('date', newDate, { shouldValidate: true, shouldDirty: true });
        }
    }
  }, [timeValue, dateValue, form]);

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Title</FormLabel>
                <FormControl>
                  <div className="flex items-center gap-2">
                    <Input placeholder="Event title" {...field} />
                     <Button 
                      type="button" 
                      size="icon" 
                      variant={isBirthdayValue ? 'secondary' : 'outline'}
                      onClick={handleBirthdayToggle}
                    >
                      <Cake className="h-4 w-4" />
                    </Button>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Textarea placeholder="Describe the event..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="labelIds"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Labels</FormLabel>
                <FormControl>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-start h-auto min-h-10 text-left"
                    onClick={() => setLabelSheetOpen(true)}
                  >
                    <div className="flex gap-2 flex-wrap items-center">
                      <Tags className="h-4 w-4 shrink-0 opacity-50" />
                      {selectedLabelIds.length > 0 ? (
                        selectedLabelIds.map(id => {
                          const label = getLabelById(id);
                          return label ? (
                            <Badge
                              key={label.id}
                              style={{ backgroundColor: label.color, color: '#fff' }}
                              variant="secondary"
                              className="text-xs font-medium"
                            >
                              {label.name}
                            </Badge>
                          ) : null;
                        })
                      ) : (
                        <span className="text-muted-foreground">Assign Labels</span>
                      )}
                    </div>
                  </Button>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Date</FormLabel>
                   <FormControl>
                     <DatePicker 
                        value={field.value} 
                        onChange={(newDate) => {
                            const [h, m] = form.getValues('time').split(':').map(Number);
                            newDate.setHours(h,m, 0, 0);
                            field.onChange(newDate);
                        }}
                        fromYear={new Date().getFullYear() - 70}
                        toYear={new Date().getFullYear() + 10}
                      />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="time"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Time</FormLabel>
                  <FormControl>
                     <TimePicker 
                        value={field.value} 
                        onChange={field.onChange} 
                        date={form.getValues('date')}
                      />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <FormField
              control={form.control}
              name="repeat"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Repeat</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select repeat frequency" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="yearly">Yearly</SelectItem>
                      <SelectSeparator />
                      <SelectItem value="about">repeat about...</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
             {repeatValue === 'about' && (
              <FormField
                control={form.control}
                name="repeatAbout"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Repeat every (minutes)</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="e.g., 30" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </div>
          
          <div className="flex rounded-lg border">
               <FormField
                  control={form.control}
                  name="reminderEnabled"
                  render={({ field }) => (
                  <FormItem className="flex flex-1 flex-row items-center justify-between p-4">
                      <FormLabel htmlFor="reminder-switch">
                      <Bell className="h-5 w-5" />
                      <span className="sr-only">Reminder</span>
                      </FormLabel>
                      <FormControl>
                      <Switch
                          id="reminder-switch"
                          checked={field.value}
                          onCheckedChange={field.onChange}
                      />
                      </FormControl>
                  </FormItem>
                  )}
              />
              <div className="w-px bg-border h-auto" />
              <FormField
                  control={form.control}
                  name="alarm"
                  render={({ field }) => (
                  <FormItem className="flex flex-1 flex-row items-center justify-between p-4">
                      <FormLabel htmlFor="alarm-switch">
                      <AlarmClock className="h-5 w-5" />
                      <span className="sr-only">Alarm</span>
                      </FormLabel>
                      <FormControl>
                      <Switch
                          id="alarm-switch"
                          checked={field.value}
                          onCheckedChange={field.onChange}
                      />
                      </FormControl>
                  </FormItem>
                  )}
              />
          </div>
          
          {(reminderEnabledValue || alarmValue) && (
            <div className="space-y-4">
               {alarmValue && (
                 <FormField
                    control={form.control}
                    name="alarmTone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Alarm Tone</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a tone" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="default">Default Tone</SelectItem>
                            <SelectItem value="custom">Custom Tone</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
              )}

              <FormField
                control={form.control}
                name="remindBefore"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">
                        Remind Before
                      </FormLabel>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {remindBeforeValue && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-4 border rounded-lg">
                  <FormField
                    control={form.control}
                    name="reminderValue"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Value</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            placeholder="e.g., 15"
                            {...field}
                            value={field.value || ''}
                            onChange={e => field.onChange(parseInt(e.target.value, 10))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="reminderUnit"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Unit</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select unit" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {reminderUnits.map(unit => (
                                <SelectItem key={unit} value={unit} className="capitalize">{unit}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </div>
          )}
          
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {eventToEdit ? 'Update Event' : 'Add Event'}
          </Button>
        </form>
      </Form>
      
      <LabelSelectionSheet
        isOpen={isLabelSheetOpen}
        onOpenChange={setLabelSheetOpen}
        allLabels={labels}
        selectedLabelIds={selectedLabelIds}
        onSelectedLabelIdsChange={(newIds) => {
          form.setValue('labelIds', newIds, { shouldDirty: true, shouldValidate: true });
        }}
      />
    </>
  );
}

    