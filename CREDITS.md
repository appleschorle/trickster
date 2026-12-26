# Credits

## Music

The background music in `frontend/public/music/` is by Kevin MacLeod
([incompetech.com](https://incompetech.com)), licensed under
[Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/)
(CC BY 4.0). It is not covered by the AGPL.

Modifications: re-encoded to MP3 at 64 kbps, loudness normalised to -18 LUFS.

| Title            | Playlist | File                   | Source                                                                                |
| ---------------- | -------- | ---------------------- | ------------------------------------------------------------------------------------- |
| Lobby Time       | Lobby    | `lobby-time.mp3`       | <https://incompetech.com/music/royalty-free/mp3-royaltyfree/Lobby%20Time.mp3>         |
| Airport Lounge   | Lobby    | `airport-lounge.mp3`   | <https://incompetech.com/music/royalty-free/mp3-royaltyfree/Airport%20Lounge.mp3>     |
| Samba Isobel     | Lobby    | `samba-isobel.mp3`     | <https://incompetech.com/music/royalty-free/mp3-royaltyfree/Samba%20Isobel.mp3>       |
| Bossa Antigua    | Game     | `bossa-antigua.mp3`    | <https://incompetech.com/music/royalty-free/mp3-royaltyfree/Bossa%20Antigua.mp3>      |
| Past Sadness     | Game     | `past-sadness.mp3`     | <https://incompetech.com/music/royalty-free/mp3-royaltyfree/Past%20Sadness.mp3>       |
| Late Night Radio | Game     | `late-night-radio.mp3` | <https://incompetech.com/music/royalty-free/mp3-royaltyfree/Late%20Night%20Radio.mp3> |
| Cool Vibes       | Game     | `cool-vibes.mp3`       | <https://incompetech.com/music/royalty-free/mp3-royaltyfree/Cool%20Vibes.mp3>         |

Each track's credit, as shown in the app's imprint:

> "Title" Kevin MacLeod (incompetech.com)
> Licensed under Creative Commons: By Attribution 4.0 License
> http://creativecommons.org/licenses/by/4.0/

The app's playlists and its credits are both generated from
`frontend/src/ui/pages/GamePage/sound/tracks.ts`; keep this file in step with it.

## Sound effects

The sound effects in `frontend/public/sfx/` are by Kenney
([kenney.nl](https://kenney.nl)), released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Attribution is
not required but given here anyway. The zips were taken from Kenney's
OpenGameArt uploads (kenney.nl blocks scripted downloads); each contains a CC0
license file.

- [Casino Audio](https://kenney.nl/assets/casino-audio)
- [Interface Sounds](https://opengameart.org/content/interface-sounds)
- [Music Jingles](https://opengameart.org/content/85-short-music-jingles)
  (published there as "85 Short music jingles")

Modifications: silence trimmed, short fades added, loudness normalised (about
-20 LUFS for cues, about 3 dB quieter for jingles), mono MP3 at 48 kbps.

| Cue                 | Files                  | Source files                                     |
| ------------------- | ---------------------- | ------------------------------------------------ |
| Card played         | `place-1` to `place-4` | Casino `card-place-1` to `-4`                    |
| Card dealt          | `slide-1` to `slide-4` | Casino `card-slide-1` to `-4`                    |
| Trick won by others | `shove-1` to `shove-3` | Casino `card-shove-1` to `-3`                    |
| Trick won by me     | `stack-1` to `stack-3` | Casino `chips-stack-1` to `-3`                   |
| Reaction            | `pop-1` to `pop-3`     | Interface `drop_001` to `drop_003`               |
| Sound switched on   | `handle-1`             | Casino `chips-handle-1`                          |
| Your turn           | `turn-1` to `turn-3`   | Interface `glass_001`, `select_005`, `glass_006` |
| Lead taken by me    | `leadMine-1`, `-2`     | Interface `confirmation_001`, `confirmation_004` |
| Lead taken by other | `leadOther-1`, `-2`    | Interface `bong_001`, `pluck_002`                |
| Round over          | `round-1`              | Jingles `PIZZA10`                                |
| Game won            | `won-1`                | Jingles `STEEL02`                                |
| Game lost           | `lost-1`               | Jingles `STEEL01`                                |
