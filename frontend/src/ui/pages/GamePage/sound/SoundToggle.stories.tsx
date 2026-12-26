import { useEffect } from "react";
import { updateSoundSettings } from "./settings";
import { SoundToggle } from "./SoundToggle";

function Controls({ music }: { music: boolean }) {
  useEffect(() => updateSoundSettings({ music }), [music]);
  return (
    <div style={{ display: "flex", gap: 8 }}>
      <SoundToggle />
    </div>
  );
}

export const MusicOn = () => <Controls music />;
export const MusicOff = () => <Controls music={false} />;
