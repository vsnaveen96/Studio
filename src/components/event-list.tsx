import EventItem from './event-item';
import type { Event } from '@/lib/types';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

type EventListProps = {
  events?: Event[];
  groupedEvents?: { title: string; events: Event[] }[];
  onDelete: (id: string) => void;
  onUpdate: (event: Event) => void;
  onEdit: (event: Event) => void;
  isCollapsible?: boolean;
};

export default function EventList({ events, groupedEvents, onDelete, onUpdate, onEdit, isCollapsible }: EventListProps) {
  if (groupedEvents) {
    if (isCollapsible) {
      const defaultOpenValue = groupedEvents.find(group => group.events.length > 0)?.title || "";
      return (
        <Accordion type="single" collapsible className="w-full px-4" defaultValue={defaultOpenValue}>
          {groupedEvents.map((group) => (
            <AccordionItem value={group.title} key={group.title}>
              <AccordionTrigger className="text-xl font-semibold text-muted-foreground mb-2 hover:no-underline" disabled={group.events.length === 0}>
                {group.title}
              </AccordionTrigger>
              <AccordionContent>
                {group.events.length > 0 ? (
                  <div className="divide-y divide-border">
                    {group.events.map((event) => (
                      <EventItem key={event.id} event={event} onDelete={onDelete} onUpdate={onUpdate} onEdit={onEdit} />
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground py-4">No events in this category.</p>
                )}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      );
    }
    
    return (
      <div className="divide-y divide-border px-4">
        {groupedEvents.map((group) =>
          group.events.length > 0 ? (
            <div key={group.title} className="py-4">
              <h2 className="text-xl font-semibold text-muted-foreground mb-2 px-4">{group.title}</h2>
              <div className="divide-y divide-border">
                {group.events.map((event) => (
                  <EventItem key={event.id} event={event} onDelete={onDelete} onUpdate={onUpdate} onEdit={onEdit} />
                ))}
              </div>
            </div>
          ) : null
        )}
      </div>
    );
  }

  if (!events || events.length === 0) {
    return <p className="text-center text-muted-foreground p-8">No events in this category.</p>;
  }

  return (
    <div className="divide-y divide-border px-4">
      {events.map((event) => (
        <EventItem key={event.id} event={event} onDelete={onDelete} onUpdate={onUpdate} onEdit={onEdit} />
      ))}
    </div>
  );
}
