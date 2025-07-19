
'use client';

import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

type SortablePageListProps = {
  items: string[];
  onReorder: (items: string[]) => void;
};

export default function SortablePageList({ items, onReorder }: SortablePageListProps) {

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) {
      return;
    }

    const newItems = Array.from(items);
    const [reorderedItem] = newItems.splice(result.source.index, 1);
    newItems.splice(result.destination.index, 0, reorderedItem);

    onReorder(newItems);
  };

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <Droppable droppableId="pages">
        {(provided) => (
          <ul
            {...provided.droppableProps}
            ref={provided.innerRef}
            className="divide-y divide-border rounded-lg border bg-card"
          >
            {items.map((item, index) => (
              <Draggable key={item} draggableId={item} index={index}>
                {(provided, snapshot) => (
                  <li
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    {...provided.dragHandleProps}
                    style={{ ...provided.draggableProps.style }}
                    className={cn(
                      'flex items-center justify-between p-4 bg-card first:rounded-t-lg last:rounded-b-lg',
                      snapshot.isDragging && 'bg-accent shadow-lg rounded-lg'
                    )}
                  >
                    <span className="text-lg font-medium capitalize">{item}</span>
                    <GripVertical className="h-5 w-5 text-muted-foreground" />
                  </li>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </ul>
        )}
      </Droppable>
    </DragDropContext>
  );
}
