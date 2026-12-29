"use client";

import { useCallback, useEffect, useState } from "react";
import styles from "./builder.module.css";
import {
  cloneItem,
  findItem,
  formatTime,
  getInsertTarget,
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
import { RenderBar } from "./render-bar";
import { ResearchDesk } from "./research-desk";
import { ScriptView } from "./script-view";
import { ScriptWriter } from "./script-writer";
import { TemplateList } from "./template-list";
import { STARTERS } from "./templates";
import { Timeline } from "./timeline";
import { useBlockDrag } from "./use-block-drag";
import { useEpisodeEditor } from "./use-episode-editor";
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
    changeItems((current) => removeItem(current, id), {
      select: next && next.id !== id ? next.id : null,
    });
  };

  const { total } = getTimes(items, measure);
  const estimated = items.some((item) => isEstimate(item, measure));

  return (
    <main className={styles.app} data-dragging={drag !== null}>
      <header className={styles.header}>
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
          {estimated && "about "}
          {formatTime(total)}
        </span>
        <span role="status" className={styles.total}>
          {links.updating && "Updating links…"}
        </span>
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
        <ResearchDesk {...desk} />
        <ScriptWriter
          topic={desk.research.topic}
          onTopicChange={(topic) => desk.update({ topic })}
          findings={desk.kept}
          replacesEpisode={items.length > 0}
          onWritten={(script) =>
            change({
              update: (current) => ({ ...current, ...script }),
              select: script.items[0].id,
            })
          }
        />
        <button type="button" disabled={!editor.canUndo} onClick={editor.undo}>
          Undo
        </button>
        <button
          type="button"
          disabled={items.length === 0}
          onClick={() =>
            change({
              update: (current) => ({
                ...current,
                title: "Untitled episode",
                items: [],
                linkedOrder: null,
              }),
              select: null,
            })
          }
        >
          New episode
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
      </header>
      <RenderBar render={render} onShowBlock={select} />
      {links.error && (
        <div className={styles.renderBar} data-status="failed">
          <span role="alert">
            Some links between blocks may not match the new order. {links.error}
          </span>
          <button type="button" onClick={links.retry}>
            Try again
          </button>
          <button type="button" onClick={links.accept}>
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
      {editor.loaded && (
        <div className={styles.panels} data-panel={panel}>
          <TemplateList
            saved={templates}
            onAdd={place}
            onForget={(id) =>
              setTemplates((all) => all.filter((item) => item.id !== id))
            }
            startDrag={start}
          />
          <Timeline
            containerRef={containerRef}
            items={items}
            selectedId={selectedId}
            onSelect={select}
            measure={measure}
            busyIds={render.busyIds}
            drag={drag}
            startDrag={start}
          >
            {items.length === 0 && !drag && (
              <div className={styles.empty}>
                <p>Add a block from the list, or start from a full episode.</p>
                {STARTERS.map(({ name, create }) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      const starter = create();
                      change({
                        update: (current) => ({
                          ...current,
                          ...starter,
                          linkedOrder: null,
                        }),
                        select: starter.items[0].id,
                      });
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </Timeline>
          <ScriptView
            title={episode.title}
            items={items}
            measure={measure}
            selectedId={selectedId}
            onSelect={select}
            onUpdate={(id, update, key) =>
              changeItems((current) => updateItem(current, id, update), { key })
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
      )}
      {drag && (
        <div className={styles.ghost} style={{ left: drag.x, top: drag.y }}>
          {drag.item.name || "Untitled"}
        </div>
      )}
    </main>
  );
}
