import { Fragment, type ReactNode, type RefObject } from "react";
import styles from "./builder.module.css";
import {
  type Block,
  formatTime,
  getSeconds,
  getTimes,
  type Item,
  type Measure,
} from "./episode";
import { getTone } from "./tone";
import { type DragView, ROOT_LIST, type StartDrag } from "./use-block-drag";
import { useReveal } from "./use-reveal";

const getHeight = (seconds: number) =>
  Math.round(Math.min(190, 52 + seconds * 0.9));

const WAVE_WIDTH = 76;
const WAVE_STEP = 4.5;

/** The block's own audio once there is some, until then a stand-in pattern. */
function Wave({
  id,
  height,
  getBars,
}: {
  id: string;
  height: number;
  getBars: Props["getBars"];
}) {
  const count = Math.floor((height - 12) / WAVE_STEP);
  const bars = getBars(id, count);
  let seed = 0;
  for (const char of id) seed = (seed * 31 + char.charCodeAt(0)) % 997;
  let path = "";
  for (let i = 0; i < count; i++) {
    const swing = Math.sin(i * 1.7 + seed) * Math.cos(i * 0.31 + seed * 2);
    const level = bars?.[i] ?? Math.abs(swing * 0.7 + 0.2 * Math.sin(i * 5.3));
    const width = 4 + (WAVE_WIDTH - 8) * Math.min(1, level);
    path += `M${((WAVE_WIDTH - width) / 2).toFixed(1)} ${8 + i * WAVE_STEP}h${width.toFixed(1)}`;
  }
  return (
    <svg
      className={styles.wave}
      viewBox={`0 0 ${WAVE_WIDTH} ${height}`}
      aria-hidden="true"
      data-handle
    >
      <path d={path} stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

type Props = {
  containerRef: RefObject<HTMLElement | null>;
  items: Item[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  measure: Measure;
  /** The loudness of a block's audio in so many bars, if it is known. */
  getBars: (id: string, count: number) => number[] | null;
  /** Blocks whose audio is being made right now. */
  busyIds: Set<string>;
  drag: DragView | null;
  startDrag: StartDrag;
  children?: ReactNode;
};

export function Timeline({
  containerRef,
  items,
  selectedId,
  onSelect,
  measure,
  getBars,
  busyIds,
  drag,
  startDrag,
  children,
}: Props) {
  useReveal(containerRef, selectedId && `[data-item="${selectedId}"]`, items);
  const { starts } = getTimes(items, measure);
  const draggedId = drag && !drag.isNew ? drag.item.id : null;

  /** Entries plus the drop slot, whose index ignores the dragged entry. */
  const renderList = (
    groupId: string | null,
    list: Item[],
    render: (item: Item) => ReactNode,
  ) => {
    const slotIndex =
      drag?.target?.groupId === groupId ? drag.target.index : null;
    const slot = <li className={styles.slot}>Drop here</li>;
    let index = 0;
    return (
      <>
        {list.map((item) => {
          const showSlot = item.id !== draggedId && index++ === slotIndex;
          return (
            <Fragment key={item.id}>
              {showSlot && slot}
              {render(item)}
            </Fragment>
          );
        })}
        {slotIndex !== null && slotIndex >= index && slot}
      </>
    );
  };

  const renderBlock = (block: Block) => {
    const seconds = getSeconds(block, measure);
    const height = getHeight(seconds);
    return (
      <li
        className={styles.clip}
        data-item={block.id}
        data-tone={getTone(block)}
        data-selected={block.id === selectedId}
        data-dragged={block.id === draggedId}
        data-busy={busyIds.has(block.id)}
        style={{ height }}
        onPointerDown={(event) => startDrag(event, block, false)}
      >
        <span className={styles.startTime}>
          {formatTime(starts.get(block.id) ?? 0)}
        </span>
        <button
          type="button"
          className={styles.clipLabel}
          aria-current={block.id === selectedId}
          onClick={() => onSelect(block.id)}
        >
          <b>{block.name || "Untitled"}</b>
          <span>{formatTime(seconds)}</span>
        </button>
        <Wave id={block.id} height={height} getBars={getBars} />
      </li>
    );
  };

  return (
    <section
      ref={containerRef}
      className={styles.timeline}
      aria-label="Timeline"
    >
      {children}
      <ol data-list={ROOT_LIST} className={styles.rootList}>
        {renderList(null, items, (item) =>
          item.type === "group" ? (
            <li
              className={styles.group}
              data-item={item.id}
              data-tone={getTone(item)}
              data-dragged={item.id === draggedId}
            >
              <button
                type="button"
                className={styles.groupLabel}
                aria-current={item.id === selectedId}
                onClick={() => onSelect(item.id)}
                onPointerDown={(event) => startDrag(event, item, false)}
              >
                <b>{item.name || "Untitled"}</b>
                <span>{formatTime(getSeconds(item, measure))}</span>
              </button>
              <ol data-list={item.id}>
                {renderList(item.id, item.blocks, (block) =>
                  renderBlock(block as Block),
                )}
              </ol>
            </li>
          ) : (
            renderBlock(item)
          ),
        )}
      </ol>
    </section>
  );
}
