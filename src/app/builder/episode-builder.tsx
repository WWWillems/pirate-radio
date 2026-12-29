"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ScriptRequest } from "@/lib/script/draft";
import styles from "./builder.module.css";
import {
  cloneItem,
  findItem,
  formatTime,
  getInsertTarget,
  getSegments,
  getStepTarget,
  getTimes,
  type Item,
  insertItem,
  isEstimate,
  moveItem,
  removeItem,
  type Target,
  updateItem,
} from "./episode";
import { Icon } from "./icons";
import { Player } from "./player";
import { ResearchDesk } from "./research-desk";
import { ScriptView } from "./script-view";
import { ScriptWriter } from "./script-writer";
import { StartScreen } from "./start-screen";
import { TemplateList } from "./template-list";
import { Timeline } from "./timeline";
import { useBlockDrag } from "./use-block-drag";
import { useEpisodeEditor } from "./use-episode-editor";
import { getBars, useLevels } from "./use-levels";
import { useLinks } from "./use-links";
import { useRender } from "./use-render";
import { useResearch } from "./use-research";
import { VoicePicker } from "./voice-picker";

export function EpisodeBuilder() {
  const editor = useEpisodeEditor();
  const { episode, selectedId, templates, setTemplates, change, select } =
    editor;
  const { items } = episode;
  const render = useRender(episode);
  const desk = useResearch();
  const links = useLinks(episode, editor.amend);
  const [renderQueued, setRenderQueued] = useState(false);
  useEffect(() => {
    if (!renderQueued || !links.settled) return;
    setRenderQueued(false);
    render.start();
  }, [renderQueued, links.settled, render]);
  const researchRef = useRef<HTMLDialogElement>(null);
  const writerRef = useRef<HTMLDialogElement>(null);
  const [minutes, setMinutes] = useState<ScriptRequest["minutes"]>(3);
  // An episode without blocks shows the start screen, unless building by hand.
  const [startedEmpty, setStartedEmpty] = useState(false);
  const { measure } = render;
  // Small screens show one panel at a time.
  const [panel, setPanel] = useState<"timeline" | "script">("timeline");

  const changeItems = useCallback(
    (
      update: (items: Item[]) => Item[],
      options: { select?: string | null; key?: string } = {},
    ) =>
      change({
        update: (current) => ({ ...current, items: update(current.items) }),
        ...options,
      }),
    [change],
  );

  const place = useCallback(
    (template: Item, target?: Target) => {
      const item = cloneItem(template);
      changeItems(
        (current) =>
          insertItem(
            current,
            item,
            target ?? getInsertTarget(current, item, selectedId),
          ),
        { select: item.id },
      );
    },
    [changeItems, selectedId],
  );

  const drop = useCallback(
    (item: Item, isNew: boolean, target: Target) => {
      if (isNew) place(item, target);
      else {
        changeItems((current) => moveItem(current, item.id, target), {
          select: item.id,
        });
      }
    },
    [changeItems, place],
  );
  const { containerRef, drag, start } = useBlockDrag(drop);

  const remove = (id: string) => {
    const found = findItem(items, id);
    if (!found) return;
    const siblings: Item[] = found.group ? found.group.blocks : items;
    const next =
      siblings[found.index + 1] ??
      siblings[found.index - 1] ??
      items[found.groupIndex + 1] ??
      items[found.groupIndex - 1];
    if (!next) setStartedEmpty(true);
    changeItems((current) => removeItem(current, id), {
      select: next && next.id !== id ? next.id : null,
    });
  };

  const { total } = getTimes(items, measure);
  const estimated = items.some((item) => isEstimate(item, measure));

  const levels = useLevels(
    render.status.type === "done" ? render.status.url : null,
  );
  const getBlockBars = (id: string, count: number) => {
    // After an edit the audio may no longer be what the block says.
    if (render.status.type !== "done" || render.isOutdated || !levels) {
      return null;
    }
    const segment = render.status.segments.find(({ block }) => block.id === id);
    return segment
      ? getBars(levels, segment.start, segment.seconds, count)
      : null;
  };

  const open = (dialogRef: RefObject<HTMLDialogElement | null>) =>
    dialogRef.current?.showModal();
  /** Open a dialog and press its main button right away. */
  const run = (dialogRef: RefObject<HTMLDialogElement | null>) => {
    open(dialogRef);
    dialogRef.current?.querySelector("form")?.requestSubmit();
  };
  const setTopic = (topic: string) => desk.update({ topic });
  const starting = !editor.loaded || (items.length === 0 && !startedEmpty);

  return (
    <main className={styles.app} data-dragging={drag !== null}>
      <header className={styles.header}>
        {starting ? (
          <h1>Glenelg Pirate Radio</h1>
        ) : (
          <>
            <h1>
              <input
                value={episode.title}
                aria-label="Episode title"
                placeholder="Untitled episode"
                onChange={(event) => {
                  const title = event.target.value;
                  change({
                    update: (current) => ({ ...current, title }),
                    key: "title",
                  });
                }}
              />
            </h1>
            <span className={styles.total}>
              {estimated && "About "}
              {formatTime(total)}
            </span>
          </>
        )}
        <span role="status" className={styles.total}>
          {links.updating && "Updating links…"}
        </span>
        <div className={styles.actions}>
          {(!starting || editor.canUndo) && (
            <button
              type="button"
              className={styles.iconButton}
              title="Undo"
              aria-label="Undo"
              disabled={!editor.canUndo}
              onClick={editor.undo}
            >
              <Icon name="undo" />
            </button>
          )}
          {!starting && (
            <>
              <button
                type="button"
                className={styles.iconButton}
                title="New episode"
                aria-label="New episode"
                onClick={() => {
                  setStartedEmpty(false);
                  if (items.length === 0) return;
                  change({
                    update: (current) => ({
                      ...current,
                      title: "Untitled episode",
                      items: [],
                      linkedOrder: null,
                    }),
                    select: null,
                  });
                }}
              >
                <Icon name="newEpisode" />
              </button>
              <button
                type="button"
                className={styles.button}
                aria-haspopup="dialog"
                onClick={() => open(researchRef)}
              >
                <Icon name="search" />
                Research
                {desk.kept.length > 0 && (
                  <span className={styles.count}>{desk.kept.length}</span>
                )}
              </button>
              <button
                type="button"
                className={styles.button}
                aria-haspopup="dialog"
                onClick={() => open(writerRef)}
              >
                <Icon name="pen" />
                Write script
              </button>
              <button
                type="button"
                className={styles.primary}
                disabled={!render.canRender || renderQueued}
                // Links are finished first, so they are right in the audio.
                onClick={() => {
                  links.hurry();
                  setRenderQueued(true);
                }}
              >
                Render episode
              </button>
            </>
          )}
        </div>
      </header>
      <ResearchDesk
        {...desk}
        dialogRef={researchRef}
        onWrite={() => open(writerRef)}
      />
      <ScriptWriter
        dialogRef={writerRef}
        topic={desk.research.topic}
        onTopicChange={setTopic}
        minutes={minutes}
        onMinutesChange={setMinutes}
        findings={desk.kept}
        replacesEpisode={items.length > 0}
        onWritten={(script) =>
          change({
            update: (current) => ({ ...current, ...script }),
            select: script.items[0].id,
          })
        }
      />
      {links.error && (
        <div className={styles.warning}>
          <span role="alert">
            Some links between blocks may not match the new order. {links.error}
          </span>
          <button type="button" className={styles.button} onClick={links.retry}>
            Try again
          </button>
          <button
            type="button"
            className={styles.button}
            onClick={links.accept}
          >
            Leave them
          </button>
        </div>
      )}
      {!editor.saved && (
        <p className={styles.warning} role="alert">
          This browser isn't saving your changes. Free up storage or leave
          private browsing before you close this page.
        </p>
      )}
      {editor.loaded && starting && (
        <StartScreen
          topic={desk.research.topic}
          onTopicChange={setTopic}
          minutes={minutes}
          onMinutesChange={setMinutes}
          findings={desk.kept.length}
          // With findings in, there is something to look at before digging on.
          onResearch={() =>
            desk.kept.length > 0 ? open(researchRef) : run(researchRef)
          }
          onWrite={() => run(writerRef)}
          onStart={(starter) =>
            change({
              update: (current) => ({
                ...current,
                ...starter,
                linkedOrder: null,
              }),
              select: starter.items[0].id,
            })
          }
          onStartEmpty={() => setStartedEmpty(true)}
        />
      )}
      {!starting && (
        <>
          <nav className={styles.tabs} aria-label="Panels">
            <button
              type="button"
              aria-pressed={panel === "timeline"}
              onClick={() => setPanel("timeline")}
            >
              Timeline
            </button>
            <button
              type="button"
              aria-pressed={panel === "script"}
              onClick={() => setPanel("script")}
            >
              Script
            </button>
          </nav>
          <div className={styles.panels} data-panel={panel}>
            <aside className={styles.side} aria-label="Voices and blocks">
              <div className={styles.voices}>
                {(["host", "guest"] as const).map((speaker) => (
                  <VoicePicker
                    key={speaker}
                    speaker={speaker}
                    voice={episode.voices[speaker]}
                    onChange={(voice) =>
                      change({
                        update: (current) => ({
                          ...current,
                          voices: { ...current.voices, [speaker]: voice },
                        }),
                      })
                    }
                  />
                ))}
              </div>
              <TemplateList
                saved={templates}
                onAdd={place}
                onForget={(id) =>
                  setTemplates((all) => all.filter((item) => item.id !== id))
                }
                startDrag={start}
              />
            </aside>
            <Timeline
              containerRef={containerRef}
              items={items}
              selectedId={selectedId}
              onSelect={select}
              measure={measure}
              getBars={getBlockBars}
              busyIds={render.busyIds}
              drag={drag}
              startDrag={start}
            >
              {items.length === 0 && !drag && (
                <p className={styles.empty}>
                  Add a block from the list to begin.
                </p>
              )}
            </Timeline>
            <ScriptView
              title={episode.title}
              items={items}
              measure={measure}
              selectedId={selectedId}
              onSelect={select}
              onUpdate={(id, update, key) =>
                changeItems((current) => updateItem(current, id, update), {
                  key,
                })
              }
              onRewritten={(id, changes) =>
                change({
                  update: (current) => ({
                    ...current,
                    items: updateItem(
                      current.items,
                      id,
                      (item) => ({ ...item, ...changes }) as Item,
                    ),
                    // Links elsewhere may point at what was just rewritten.
                    linkedOrder: current.linkedOrder === null ? null : "",
                  }),
                })
              }
              canMove={(id, direction) =>
                getStepTarget(items, id, direction) !== null
              }
              onMove={(id, direction) => {
                const target = getStepTarget(items, id, direction);
                if (target) {
                  changeItems((current) => moveItem(current, id, target));
                }
              }}
              onSaveTemplate={(item) =>
                setTemplates((all) => [...all, cloneItem(item)])
              }
              onRemove={remove}
            />
          </div>
          <Player
            render={render}
            segments={getSegments(items, measure)}
            total={total}
            levels={levels}
            onShowBlock={select}
          />
        </>
      )}
      {drag && (
        <div className={styles.ghost} style={{ left: drag.x, top: drag.y }}>
          {drag.item.name || "Untitled"}
        </div>
      )}
    </main>
  );
}
