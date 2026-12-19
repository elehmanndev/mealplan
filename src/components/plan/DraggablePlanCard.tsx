'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { EATING_OUT_CATEGORY, type PlanEntry } from '@/types';

interface DraggablePlanCardProps {
  entry: PlanEntry;
  onTap: () => void;
}

export function DraggablePlanCard({ entry, onTap }: DraggablePlanCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: entry.id,
    data: { entry },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    touchAction: 'manipulation' as const,
  };

  // "No comemos en casa" looks like an empty slot (placeholder), not a dish.
  const eatingOut = entry.recipe?.category === EATING_OUT_CATEGORY;

  return (
    <button
      ref={setNodeRef}
      style={style}
      onClick={onTap}
      type="button"
      aria-label={entry.recipe?.name ?? 'Receta'}
      className={[
        'w-full h-full rounded-[14px] px-2 py-1.5 flex items-center gap-2 active:scale-[0.97] transition-transform text-left',
        eatingOut ? 'bg-surface/60 text-text-muted' : 'bg-surface',
      ].join(' ')}
      {...attributes}
      {...listeners}
    >
      <span
        className={['text-2xl shrink-0 leading-none', eatingOut ? 'opacity-40 grayscale' : ''].join(' ')}
        aria-hidden
      >
        {entry.recipe?.emoji ?? '🍽️'}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-footnote font-medium line-clamp-2">
          {entry.recipe?.name ?? 'Receta'}
        </div>
      </div>
    </button>
  );
}
