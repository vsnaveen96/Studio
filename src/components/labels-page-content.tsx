
'use client';

import { useState, useMemo, Fragment } from 'react';
import Link from 'next/link';
import { useEvents } from '@/hooks/use-events';
import { useLabels } from '@/hooks/use-labels';
import type { Event, Label } from '@/lib/types';
import Pivot from '@/components/pivot';
import EventList from '@/components/event-list';
import { Button } from '@/components/ui/button';
import { Tags } from 'lucide-react';

type LabelsPageContentProps = {
    onEditEvent: (event: Event) => void;
    onDeleteEvent: (eventId: string) => void;
    onViewEvent: (event: Event) => void;
}

export default function LabelsPageContent({ onEditEvent, onDeleteEvent, onViewEvent }: LabelsPageContentProps) {
    const { events, loading: eventsLoading } = useEvents();
    const { labels, loading: labelsLoading } = useLabels();
    const [isNavigating, setIsNavigating] = useState(false);
    
    const pivotTitles = useMemo(() => ['All', ...labels.map(l => l.name)], [labels]);

    const eventsByLabel = useMemo(() => {
        const byLabel: { [labelId: string]: Event[] } = {};
        labels.forEach(label => {
            byLabel[label.id] = events.filter(event => event.labelIds?.includes(label.id))
                                      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        });
        return byLabel;
    }, [events, labels]);

    const allLabelledEvents = useMemo(() => {
        return events
            .filter(event => event.labelIds && event.labelIds.length > 0)
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }, [events]);

    const loading = eventsLoading || labelsLoading || isNavigating;

    if (loading) {
        return (
          <div className="flex items-center justify-center h-full">
            <div className="windows-loader">
              <div className="wrapper"><span /><span /><span /><span /><span /></div>
            </div>
          </div>
        );
    }
    
    if (labels.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center p-8">
                <p className="text-lg text-muted-foreground mb-4">You don't have any labels yet.</p>
                <Link href="/labels" onClick={() => setIsNavigating(true)}>
                    <Button>
                        <Tags className="mr-2 h-4 w-4" />
                        Manage Labels
                    </Button>
                </Link>
            </div>
        )
    }

    return (
       <div className="flex flex-col h-full bg-background text-foreground overflow-hidden">
            <header className="flex items-center justify-between p-4 pt-8 animate-content-slide-in opacity-0" style={{ animationFillMode: 'forwards', animationDelay: '0.1s' }}>
                <h1 className="text-4xl md:text-5xl font-normal lowercase text-foreground/80 pl-2">labels</h1>
                <Link href="/labels" onClick={() => setIsNavigating(true)}>
                    <Button variant="outline">
                        <Tags className="mr-2 h-4 w-4" />
                        Manage Labels
                    </Button>
                </Link>
            </header>
            <div className="flex-1 min-h-0 animate-content-slide-in opacity-0" style={{ animationFillMode: 'forwards', animationDelay: '0.2s' }}>
                <Pivot titles={pivotTitles}>
                    <div className="pb-24">
                        <EventList 
                            events={allLabelledEvents} 
                            labels={labels} 
                            onDelete={onDeleteEvent} 
                            onEdit={onEditEvent} 
                            onView={onViewEvent} 
                        />
                    </div>
                    {labels.map(label => (
                        <div key={label.id} className="pb-24">
                           <EventList 
                                events={eventsByLabel[label.id]} 
                                labels={labels} 
                                onDelete={onDeleteEvent} 
                                onEdit={onEditEvent} 
                                onView={onViewEvent} 
                            />
                        </div>
                    ))}
                </Pivot>
            </div>
        </div>
    );
}