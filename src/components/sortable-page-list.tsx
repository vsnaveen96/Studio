
'use client';

import React, { useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';
import { restrictToVerticalAxis, restrictToWindowEdges } from '@dnd-kit/modifiers';

type SortableItemProps = {
  id: string;
};

function SortableItem({ id }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-center justify-between p-4 bg-card border-b last:border-b-0 touch-none',
        isDragging ? 'opacity-50' : 'opacity-100'
      )}
    >
      <span className="text-lg font-medium capitalize">{id}</span>
      <button {...attributes} {...listeners} className="p-2 -m-2 cursor-grab active:cursor-grabbing">
        <GripVertical className="h-5 w-5 text-muted-foreground" />
      </button>
    </li>
  );
}

function DraggableItem({ id }: { id: string }) {
    return (
        <li className="flex items-center justify-between p-4 bg-card border-b last:border-b-0 shadow-lg rounded-lg">
            <span className="text-lg font-medium capitalize">{id}</span>
            <div className="p-2 -m-2">
                <GripVertical className="h-5 w-5 text-muted-foreground" />
            </div>
        </li>
    );
}

type SortablePageListProps = {
  items: string[];
  onReorder: (items: string[]) => void;
};

export default function SortablePageList({ items, onReorder }: SortablePageListProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = items.indexOf(active.id as string);
      const newIndex = items.indexOf(over.id as string);
      onReorder(arrayMove(items, oldIndex, newIndex));
    }
    setActiveId(null);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      modifiers={[restrictToVerticalAxis, restrictToWindowEdges]}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <ul className="rounded-lg border bg-card text-card-foreground overflow-hidden">
          {items.map((id) => (
            <SortableItem key={id} id={id} />
          ))}
        </ul>
      </SortableContext>
      <DragOverlay>
        {activeId ? <DraggableItem id={activeId} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
