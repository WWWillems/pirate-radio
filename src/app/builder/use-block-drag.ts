import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Item, Target } from "./episode";

const DRAG_THRESHOLD = 6;
const SCROLL_EDGE = 36;

type Drag = {
  item: Item;
  /** Templates are copied into the episode; blocks already in it are moved. */
  isNew: boolean;
  startX: number;
  startY: number;
};

export type DragView = Drag & { x: number; y: number; target: Target | null };
export type StartDrag = (
  event: ReactPointerEvent,
  item: Item,
  isNew: boolean,
) => void;

/** Marks a list that accepts blocks, and the draggable entries inside it. */
export const ROOT_LIST = "root";

function getTarget(
  container: HTMLElement,
  { item, isNew }: Drag,
  x: number,
  y: number,
): Target | null {
  const bounds = container.getBoundingClientRect();
  if (
    x < bounds.left ||
    x > bounds.right ||
    y < bounds.top ||
    y > bounds.bottom
  ) {
    return null;
  }
  const lists = [...container.querySelectorAll<HTMLElement>("[data-list]")];
  const root = lists.find((list) => list.dataset.list === ROOT_LIST);
  const inner =
    item.type === "group"
      ? undefined
      : lists.find((list) => {
          const { top, bottom } = list.getBoundingClientRect();
          return list !== root && y > top && y < bottom;
        });
  const list = inner ?? root;
  if (!list) return null;

  const entries = [...list.children].filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement &&
      child.dataset.item !== undefined &&
      (isNew || child.dataset.item !== item.id),
  );
  const next = entries.findIndex((entry) => {
    const { top, height } = entry.getBoundingClientRect();
    return y < top + height / 2;
  });
  return {
    groupId: inner?.dataset.list ?? null,
    index: next < 0 ? entries.length : next,
  };
}

export function useBlockDrag(
  onDrop: (item: Item, isNew: boolean, target: Target) => void,
) {
  const containerRef = useRef<HTMLElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const viewRef = useRef<DragView | null>(null);
  const [view, setView] = useState<DragView | null>(null);

  const start = useCallback<StartDrag>((event, item, isNew) => {
    if (event.button !== 0) return;
    // Touch scrolls the list, so touch drags start from a handle only.
    if (
      event.pointerType === "touch" &&
      !(event.target as Element).closest("[data-handle]")
    ) {
      return;
    }
    dragRef.current = {
      item,
      isNew,
      startX: event.clientX,
      startY: event.clientY,
    };
  }, []);

  useEffect(() => {
    const show = (next: DragView | null) => {
      viewRef.current = next;
      setView(next);
    };

    const move = (event: PointerEvent) => {
      const drag = dragRef.current;
      const container = containerRef.current;
      if (!drag || !container) return;
      const { clientX: x, clientY: y } = event;
      if (
        !viewRef.current &&
        Math.hypot(x - drag.startX, y - drag.startY) < DRAG_THRESHOLD
      ) {
        return;
      }
      const target = getTarget(container, drag, x, y);
      if (target) {
        const { top, bottom } = container.getBoundingClientRect();
        if (y < top + SCROLL_EDGE) container.scrollTop -= 10;
        if (y > bottom - SCROLL_EDGE) container.scrollTop += 10;
      }
      show({ ...drag, x, y, target });
    };

    const finish = (drop: boolean) => {
      const current = viewRef.current;
      dragRef.current = null;
      if (!current) return;
      show(null);
      // The browser fires a click after a drag; it must not also select or add.
      const swallow = (event: MouseEvent) => {
        event.stopPropagation();
        event.preventDefault();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, true));
      if (drop && current.target) {
        onDrop(current.item, current.isNew, current.target);
      }
    };

    const up = () => finish(true);
    const cancel = () => finish(false);
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", keydown);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", keydown);
    };
  }, [onDrop]);

  return { containerRef, drag: view, start };
}
