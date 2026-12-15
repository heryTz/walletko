import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  restrictToParentElement,
  restrictToVerticalAxis,
} from "@dnd-kit/modifiers";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVerticalIcon } from "lucide-react";
import { cloneElement, type ReactElement, type ReactNode } from "react";
import { cn } from "src/shared/lib/utils";

type SortableListItem = { id: string; label: string };

type SortableListProps = {
  items: SortableListItem[];
  onReorder: (from: number, to: number) => void;
  onDraggingChange?: (dragging: boolean) => void;
  children: ReactNode;
};

export function SortableList({
  items,
  onReorder,
  onDraggingChange,
  children,
}: SortableListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const labelOf = (id: string | number) =>
    items.find((item) => item.id === id)?.label ?? "";
  const positionOf = (id: string | number) =>
    items.findIndex((item) => item.id === id) + 1;

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    onDraggingChange?.(false);
    if (!over || active.id === over.id) return;
    const from = items.findIndex((item) => item.id === active.id);
    const to = items.findIndex((item) => item.id === over.id);
    onReorder(from, to);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      onDragStart={() => onDraggingChange?.(true)}
      onDragEnd={handleDragEnd}
      onDragCancel={() => onDraggingChange?.(false)}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) =>
            `Picked up ${labelOf(active.id)}, position ${positionOf(active.id)} of ${items.length}.`,
          onDragOver: ({ active, over }) =>
            over
              ? `${labelOf(active.id)} moved to position ${positionOf(over.id)} of ${items.length}.`
              : `${labelOf(active.id)} is no longer over the list.`,
          onDragEnd: ({ active, over }) =>
            over
              ? `${labelOf(active.id)} dropped at position ${positionOf(over.id)} of ${items.length}.`
              : `${labelOf(active.id)} dropped.`,
          onDragCancel: ({ active }) =>
            `Reordering cancelled. ${labelOf(active.id)} returned to its position.`,
        },
      }}
    >
      <SortableContext
        items={items.map((item) => item.id)}
        strategy={verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
    </DndContext>
  );
}

type SortableItemProps = {
  id: string;
  label: string;
  render?: ReactElement<{ className?: string }>;
  className?: string;
  children: ReactNode;
};

export function SortableItem({
  id,
  label,
  render = <li />,
  className,
  children,
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  return cloneElement(
    render,
    {
      ref: setNodeRef,
      style: { transform: CSS.Translate.toString(transform), transition },
      className: cn(
        render.props.className,
        "relative flex items-center",
        isDragging && "pointer-events-none z-10 shadow-md",
        className,
      ),
    } as Partial<typeof render.props>,
    <button
      ref={setActivatorNodeRef}
      type="button"
      aria-label={`Reorder ${label}`}
      className="flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
      {...attributes}
      {...listeners}
    >
      <GripVerticalIcon className="size-4" />
    </button>,
    children,
  );
}
