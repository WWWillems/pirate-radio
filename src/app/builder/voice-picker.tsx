import { useId, useRef, useState } from "react";
import { VOICE_NAMES, VOICES, type Voice } from "@/lib/audio/voices";
import styles from "./builder.module.css";
import type { Speaker } from "./episode";
import { Icon } from "./icons";
import { requestClip } from "./use-render";

const PREVIEW_TEXT = {
  host: "Good morning, and welcome to the show. We've got a lot to get through today.",
  guest:
    "Thanks for having me. It's a longer story than you'd think, actually.",
};

type Preview = { voice: Voice; status: "loading" | "playing" };

type Props = {
  speaker: Speaker;
  voice: Voice;
  onChange: (voice: Voice) => void;
};

export function VoicePicker({ speaker, voice, onChange }: Props) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const label = speaker === "host" ? "Host" : "Guest";

  const stop = () => {
    controllerRef.current?.abort();
    audioRef.current?.pause();
    setPreview(null);
  };

  const listen = async (name: Voice) => {
    stop();
    setError(null);
    setPreview({ voice: name, status: "loading" });
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const { id: clipId } = await requestClip(
        { type: "speech", voice: name, text: PREVIEW_TEXT[speaker] },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      const audio = new Audio(`/api/render/clip/${clipId}`);
      audioRef.current = audio;
      audio.onended = () => setPreview(null);
      await audio.play();
      if (!controller.signal.aborted) {
        setPreview({ voice: name, status: "playing" });
      }
    } catch (cause) {
      if (controller.signal.aborted) return;
      setPreview(null);
      // Browsers can refuse to play when the preview took a while to make.
      const blocked =
        cause instanceof DOMException && cause.name === "NotAllowedError";
      setError(
        blocked
          ? "The preview is ready. Press Listen again to hear it."
          : `Could not play ${name}: ${cause instanceof Error ? cause.message : "unknown error"}`,
      );
    }
  };

  const current = preview?.voice === voice ? preview.status : null;

  return (
    <>
      <div className={styles.voice} data-speaker={speaker}>
        <button
          type="button"
          className={styles.voicePlay}
          aria-label={`${current ? "Stop" : "Listen to"} the ${speaker}`}
          onClick={() => (current ? stop() : listen(voice))}
        >
          <Icon
            name={current === "loading" ? "loading" : current ? "stop" : "play"}
            size={15}
          />
        </button>
        <button
          type="button"
          className={styles.voiceName}
          aria-haspopup="dialog"
          aria-label={`${label} voice: ${voice}. Change`}
          onClick={() => {
            stop();
            setError(null);
            dialogRef.current?.showModal();
          }}
        >
          <b>{voice}</b>
          <span>{label}</span>
          <span>Change</span>
        </button>
      </div>
      {error && (
        <p className={styles.voiceError} role="alert">
          {error}
        </p>
      )}
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={`${id}-title`}
        onClose={() => {
          stop();
          setError(null);
        }}
      >
        <header>
          <h2 id={`${id}-title`}>{label} voice</h2>
          <button
            type="button"
            className={styles.button}
            onClick={() => dialogRef.current?.close()}
          >
            Done
          </button>
        </header>
        {error && (
          <p className={styles.dialogError} role="alert">
            {error}
          </p>
        )}
        <ul className={styles.voiceList}>
          {VOICE_NAMES.map((name) => {
            const status = preview?.voice === name ? preview.status : null;
            return (
              <li key={name}>
                <label>
                  <input
                    type="radio"
                    name={id}
                    checked={name === voice}
                    onChange={() => onChange(name)}
                  />
                  <span>
                    <b>{name}</b>
                    <span>{VOICES[name]}</span>
                  </span>
                </label>
                <button
                  type="button"
                  aria-label={`${status ? "Stop" : "Listen to"} ${name}`}
                  onClick={() => (status ? stop() : listen(name))}
                >
                  {status === "loading"
                    ? "Loading"
                    : status === "playing"
                      ? "Stop"
                      : "Listen"}
                </button>
              </li>
            );
          })}
        </ul>
      </dialog>
    </>
  );
}
