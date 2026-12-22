import "./soundToggle.css";
import { sounds } from "./engine";
import { updateSoundSettings, useSoundSettings } from "./settings";

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor" />
      {on ? (
        <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
      ) : (
        <path d="M16 9l5 6M21 9l-5 6" />
      )}
    </svg>
  );
}

function MusicIcon({ on }: { on: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" fill="currentColor" />
      <circle cx="17" cy="16" r="3" fill="currentColor" />
      {!on && <path d="M3 3l18 18" />}
    </svg>
  );
}

export function SoundToggle() {
  const { effects, music } = useSoundSettings();
  const effectsLabel = effects
    ? "Turn sound effects off"
    : "Turn sound effects on";
  const musicLabel = music ? "Turn music off" : "Turn music on";

  return (
    <>
      <button
        type="button"
        className={`icon-button sound-toggle${effects ? "" : " is-off"}`}
        aria-pressed={effects}
        aria-label={effectsLabel}
        title={effectsLabel}
        onClick={() => {
          updateSoundSettings({ effects: !effects });
          if (!effects) sounds.toggleOn();
        }}
      >
        <SpeakerIcon on={effects} />
      </button>
      <button
        type="button"
        className={`icon-button sound-toggle${music ? "" : " is-off"}`}
        aria-pressed={music}
        aria-label={musicLabel}
        title={musicLabel}
        onClick={() => updateSoundSettings({ music: !music })}
      >
        <MusicIcon on={music} />
      </button>
    </>
  );
}
