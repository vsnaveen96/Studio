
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
            className="rounded-lg border bg-card text-card-foreground"
          >
            {items.map((item, index) => (
              <Draggable key={item} draggableId={item} index={index}>
                {(provided, snapshot) => (
                  <li
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    style={provided.draggableProps.style}
                    className={cn(
                      'flex items-center justify-between p-4 bg-card border-b last:border-b-0',
                      snapshot.isDragging && 'shadow-lg rounded-lg'
                    )}
                  >
                    <span className="text-lg font-medium capitalize">{item}</span>
                    <button {...provided.dragHandleProps} className="p-2 -m-2">
                       <GripVertical className="h-5 w-5 text-muted-foreground" />
                    </button>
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
