import { useCallback, useEffect, useReducer, useState } from "react";
import { z } from "zod";
import {
  DEFAULT_VOICES,
  type Episode,
  episodeSchema,
  type Item,
  itemSchema,
} from "./episode";
import { read, write } from "./storage";

const EPISODE_KEY = "pirate-radio:episode";
const TEMPLATES_KEY = "pirate-radio:templates";
const MAX_UNDO = 100;

const EMPTY_EPISODE: Episode = {
  title: "Untitled episode",
  voices: DEFAULT_VOICES,
  items: [],
  linkedOrder: null,
};

type State = {
  episode: Episode;
  selectedId: string | null;
  past: Pick<State, "episode" | "selectedId">[];
  /** Consecutive changes with the same key undo as one, e.g. typing in a field. */
  lastKey: string | null;
};

type Change = {
  update: (episode: Episode) => Episode;
  /** Item to select afterwards. Omit to keep the selection. */
  select?: string | null;
  key?: string;
};

type Action =
  | { type: "load"; episode: Episode }
  | ({ type: "change" } & Change)
  /** An automatic change, undone together with the one that caused it. */
  | { type: "amend"; update: Change["update"] }
  | { type: "select"; id: string }
  | { type: "undo" };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "load":
      return {
        episode: action.episode,
        selectedId: action.episode.items[0]?.id ?? null,
        past: [],
        lastKey: null,
      };
    case "select":
      return action.id === state.selectedId
        ? state
        : { ...state, selectedId: action.id };
    case "amend":
      return { ...state, episode: action.update(state.episode) };
    case "undo": {
      const previous = state.past.at(-1);
      if (!previous) return state;
      return { ...previous, past: state.past.slice(0, -1), lastKey: null };
    }
    case "change": {
      const { episode, selectedId, past } = state;
      const merges = action.key !== undefined && action.key === state.lastKey;
      return {
        episode: action.update(episode),
        selectedId: action.select === undefined ? selectedId : action.select,
        past: merges
          ? past
          : [...past, { episode, selectedId }].slice(-MAX_UNDO),
        lastKey: action.key ?? null,
      };
    }
  }
}

/** Editor state with undo, saved in this browser. */
export function useEpisodeEditor() {
  const [state, dispatch] = useReducer(reducer, {
    episode: EMPTY_EPISODE,
    selectedId: null,
    past: [],
    lastKey: null,
  });
  const [templates, setTemplates] = useState<Item[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState(true);

  useEffect(() => {
    const episode = read(EPISODE_KEY, episodeSchema);
    if (episode) dispatch({ type: "load", episode });
    setTemplates(read(TEMPLATES_KEY, z.array(itemSchema)) ?? []);
    setLoaded(true);
  }, []);

  const { episode } = state;
  useEffect(() => {
    if (!loaded) return;
    const episodeSaved = write(EPISODE_KEY, episode);
    const templatesSaved = write(TEMPLATES_KEY, templates);
    setSaved(episodeSaved && templatesSaved);
  }, [loaded, episode, templates]);

  const change = useCallback(
    (options: Change) => dispatch({ type: "change", ...options }),
    [],
  );
  const amend = useCallback(
    (update: Change["update"]) => dispatch({ type: "amend", update }),
    [],
  );
  const select = useCallback(
    (id: string) => dispatch({ type: "select", id }),
    [],
  );
  const undo = useCallback(() => dispatch({ type: "undo" }), []);

  return {
    episode,
    selectedId: state.selectedId,
    canUndo: state.past.length > 0,
    templates,
    setTemplates,
    loaded,
    saved,
    change,
    amend,
    select,
    undo,
  };
}
