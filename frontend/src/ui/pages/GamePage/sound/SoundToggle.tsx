import { StrokeIcon } from "../../../components/Icons";
import "./soundToggle.css";
import { skipTrack, sounds } from "./engine";
import { updateSoundSettings, useSoundSettings } from "./settings";
import { t } from "../../../../i18n";

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <StrokeIcon>
      <path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor" />
      {on ? (
        <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
      ) : (
        <path d="M16 9l5 6M21 9l-5 6" />
      )}
    </StrokeIcon>
  );
}

function MusicIcon({ on }: { on: boolean }) {
  return (
    <StrokeIcon>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" fill="currentColor" />
      <circle cx="17" cy="16" r="3" fill="currentColor" />
      {!on && <path d="M3 3l18 18" />}
    </StrokeIcon>
  );
}

function SkipIcon() {
  return (
    <StrokeIcon>
      <path d="M6 5l10 7-10 7z" fill="currentColor" />
      <path d="M19 5v14" />
    </StrokeIcon>
  );
}

export function MusicToggle() {
  const { music } = useSoundSettings();
  const label = music ? t("music.off") : t("music.on");
  return (
    <>
      {/* Before the toggle, so the toggle stays put in right-aligned rows. */}
      {music && (
        <button
          type="button"
          className="icon-button"
          aria-label={t("music.next")}
          title={t("music.next")}
          onClick={skipTrack}
        >
          <SkipIcon />
        </button>
      )}
      <button
        type="button"
        className={`icon-button sound-toggle${music ? "" : " is-off"}`}
        aria-pressed={music}
        aria-label={label}
        title={label}
        onClick={() => updateSoundSettings({ music: !music })}
      >
        <MusicIcon on={music} />
      </button>
    </>
  );
}

export function SoundToggle() {
  const { effects } = useSoundSettings();
  const effectsLabel = effects ? t("sound.off") : t("sound.on");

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
      <MusicToggle />
    </>
  );
}
