
'use client';

import { useState, useTransition, useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format, parseISO } from 'date-fns';
import { Calendar as CalendarIcon, Sparkles, Loader2, Bell, AlarmClock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectSeparator } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from "@/components/ui/switch";
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { suggestTitleAction } from '@/lib/actions';
import type { Event } from '@/lib/types';

const formSchema = z.object({
  title: z.string().min(1, 'Title is required.'),
  description: z.string().optional(),
  date: z.date({ required_error: 'A date is required.' }),
  time: z.string({ required_error: 'A time is required.' }).regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format.'),
  repeat: z.enum(['none', 'daily', 'weekly', 'monthly', 'yearly', 'about']),
  repeatAbout: z.string().optional(),
  notification: z.boolean().default(false),
  alarm: z.boolean().default(false),
});

type AddEventFormProps = {
  onEventSubmit: (event: Omit<Event, 'id'>) => void;
  eventToEdit: Event | null;
};

export default function AddEventForm({ onEventSubmit, eventToEdit }: AddEventFormProps) {
  const [isPending, startTransition] = useTransition();
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [isDatePickerOpen, setDatePickerOpen] = useState(false);
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      description: '',
      repeat: 'none',
      repeatAbout: '',
      date: new Date(),
      time: format(new Date(), 'HH:mm'),
      notification: false,
      alarm: false,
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
        notification: eventToEdit.notification,
        alarm: eventToEdit.alarm,
      });
    } else {
      form.reset({
        title: '',
        description: '',
        repeat: 'none',
        repeatAbout: '',
        date: new Date(),
        time: format(new Date(), 'HH:mm'),
        notification: false,
        alarm: false,
      });
    }
  }, [eventToEdit, form]);

  const repeatValue = useWatch({
    control: form.control,
    name: 'repeat',
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    startTransition(() => {
      const [hours, minutes] = values.time.split(':').map(Number);
      const combinedDateTime = new Date(values.date);
      combinedDateTime.setHours(hours, minutes);

      onEventSubmit({
        ...values,
        date: combinedDateTime.toISOString(),
      });
      form.reset();
    });
  };

  const handleSuggestTitle = async () => {
    const { date, description } = form.getValues();
    if (!date && !description) {
      toast({
        title: 'Suggestion Failed',
        description: 'Please provide a date or description to suggest a title.',
        variant: 'destructive',
      });
      return;
    }

    setIsSuggesting(true);
    const result = await suggestTitleAction({
      eventDate: date ? format(date, 'PPP') : undefined,
      contentDescription: description,
    });
    setIsSuggesting(false);

    if (result.suggestion) {
      form.setValue('title', result.suggestion);
      toast({ title: 'Title suggested successfully!' });
    } else {
      toast({
        title: 'Error',
        description: result.error,
        variant: 'destructive',
      });
    }
  };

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
                  <Button type="button" size="icon" variant="outline" onClick={handleSuggestTitle} disabled={isSuggesting}>
                    {isSuggesting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
           <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Date</FormLabel>
                <Popover open={isDatePickerOpen} onOpenChange={setDatePickerOpen}>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={'outline'}
                        className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}
                      >
                        {field.value ? format(field.value, 'PPP') : <span>Pick a date</span>}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={(date) => {
                        field.onChange(date);
                        setDatePickerOpen(false);
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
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
                  <Input type="time" {...field} />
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
                <Select onValueChange={field.onChange} defaultValue={field.value}>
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <FormField
            control={form.control}
            name="notification"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base flex items-center">
                    <Bell className="mr-2 h-4 w-4" />
                    Notification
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
          <FormField
            control={form.control}
            name="alarm"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base flex items-center">
                    <AlarmClock className="mr-2 h-4 w-4" />
                    Alarm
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
        </div>
        
        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {eventToEdit ? 'Update Event' : 'Add Event'}
        </Button>
      </form>
    </Form>
  );
}
