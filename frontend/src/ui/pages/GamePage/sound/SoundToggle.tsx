import { StrokeIcon } from "../../../components/Icons";
import { Toolbar, ToolbarButton } from "../../../components/Toolbar";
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

function MusicButtons() {
  const { music } = useSoundSettings();
  return (
    <>
      {/* Before the toggle, so the toggle stays put in right-aligned rows. */}
      {music && (
        <ToolbarButton label={t("music.next")} onClick={skipTrack}>
          <SkipIcon />
        </ToolbarButton>
      )}
      <ToolbarButton
        label={music ? t("music.off") : t("music.on")}
        pressed={music}
        onClick={() => updateSoundSettings({ music: !music })}
      >
        <MusicIcon on={music} />
      </ToolbarButton>
    </>
  );
}

export function MusicToggle() {
  return (
    <Toolbar label={t("toolbar.audio")}>
      <MusicButtons />
    </Toolbar>
  );
}

export function SoundToggle() {
  const { effects } = useSoundSettings();
  return (
    <Toolbar label={t("toolbar.audio")}>
      <ToolbarButton
        label={effects ? t("sound.off") : t("sound.on")}
        pressed={effects}
        onClick={() => {
          updateSoundSettings({ effects: !effects });
          if (!effects) sounds.toggleOn();
        }}
      >
        <SpeakerIcon on={effects} />
      </ToolbarButton>
      <MusicButtons />
    </Toolbar>
  );
}
