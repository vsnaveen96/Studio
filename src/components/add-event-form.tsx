
'use client';

import { useState, useTransition, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format, parseISO } from 'date-fns';
import { Cake, Loader2, Bell, AlarmClock, Tags, Check } from 'lucide-react';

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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';

const reminderUnits: ReminderUnit[] = ['minutes', 'hours', 'days', 'weeks', 'months'];

const formSchema = z.object({
  title: z.string().min(1, 'Title is required.'),
  description: z.string().optional(),
  labelIds: z.array(z.string()).default([]),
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
});

type AddEventFormProps = {
  onEventSubmit: (event: Omit<Event, 'id'>) => void;
  eventToEdit: Event | null;
};

export default function AddEventForm({ onEventSubmit, eventToEdit }: AddEventFormProps) {
  const [isPending, startTransition] = useTransition();
  const { labels, getLabelById } = useLabels();
  const [isLabelPopoverOpen, setLabelPopoverOpen] = useState(false);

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
  
  const reminderValue_watched = form.watch('reminderValue');
  const reminderUnit_watched = form.watch('reminderUnit');

  useEffect(() => {
      if (remindBeforeValue) {
        if (!reminderValue_watched) {
          form.setError('reminderValue', { type: 'manual', message: 'Value is required.' });
        } else {
          form.clearErrors('reminderValue');
        }
        if (!reminderUnit_watched) {
          form.setError('reminderUnit', { type: 'manual', message: 'Unit is required.' });
        } else {
          form.clearErrors('reminderUnit');
        }
      } else {
        form.clearErrors('reminderValue');
        form.clearErrors('reminderUnit');
      }
  }, [remindBeforeValue, reminderValue_watched, reminderUnit_watched, form]);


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
        labelIds: values.labelIds || [],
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
              <Popover open={isLabelPopoverOpen} onOpenChange={setLabelPopoverOpen}>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      role="combobox"
                      className={cn(
                        "w-full justify-start h-auto min-h-10",
                        !field.value?.length && "text-muted-foreground"
                      )}
                    >
                      <div className="flex gap-1 flex-wrap items-center">
                        <Tags className="h-4 w-4 shrink-0 opacity-50 mr-2" />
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
                          <span>Assign Labels</span>
                        )}
                      </div>
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                   <Command>
                     <CommandInput placeholder="Search labels..." />
                     <CommandList>
                        <CommandEmpty>No labels found.</CommandEmpty>
                        <CommandGroup>
                        {labels.map((label) => {
                            const isSelected = selectedLabelIds.includes(label.id);
                            return (
                            <CommandItem
                                key={label.id}
                                value={label.name}
                                onSelect={(currentValue) => {
                                  // This is needed for search to work, but we handle selection in onClick
                                }}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const newSelectedIds = isSelected
                                    ? selectedLabelIds.filter((id) => id !== label.id)
                                    : [...selectedLabelIds, label.id];
                                  form.setValue('labelIds', newSelectedIds, { shouldDirty: true, shouldValidate: true });
                                }}
                              >
                                <div
                                  className={cn(
                                    "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                                    isSelected
                                      ? "bg-primary text-primary-foreground"
                                      : "opacity-50 [&_svg]:invisible"
                                  )}
                                >
                                <Check className={cn("h-4 w-4")} />
                                </div>
                                <div
                                    className="w-4 h-4 rounded-full mr-2"
                                    style={{ backgroundColor: label.color }}
                                />
                                <span className="flex-1">{label.name}</span>
                            </CommandItem>
                            );
                        })}
                        </CommandGroup>
                    </CommandList>
                   </Command>
                </PopoverContent>
              </Popover>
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
                          if (form.getValues('time')) {
                            const [h, m] = form.getValues('time').split(':').map(Number);
                            newDate.setHours(h,m, 0, 0);
                          }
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
                          onChange={e => field.onChange(parseInt(e.target.value, 10) || undefined)}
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
  );
}

    