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

The sound effects in `frontend/public/sfx/` come from
[Casino Audio](https://kenney.nl/assets/casino-audio) by Kenney
([kenney.nl](https://kenney.nl)), released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Attribution is
not required but given here anyway.

Modifications: silence trimmed, loudness normalised to -20 LUFS, mono MP3 at
48 kbps.

| Cue                 | Files                                         | Source files                  |
| ------------------- | --------------------------------------------- | ----------------------------- |
| Card played         | `place-1` to `place-4`                        | `card-place-1` to `-4`        |
| Card dealt          | `slide-1` to `slide-4`                        | `card-slide-1` to `-4`        |
| Trick won by others | `shove-1` to `shove-3`                        | `card-shove-1` to `-3`        |
| Trick won by me     | `stack-1` to `stack-3`                        | `chips-stack-1` to `-3`       |
| Reaction            | `chip-1` to `chip-3`                          | `chip-lay-1` to `-3`          |
| Sound switched on   | `handle-1`                                    | `chips-handle-1`              |
