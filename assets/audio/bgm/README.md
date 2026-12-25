# Background music

The songs here were made with AI (Mureka) for use in this game.

Each file is mono MP3, 80 kbps. It holds the song with half a second of the song's tail in front and half a second of its head behind, so the
player can loop it without a gap: the loop runs from 0.25 s for the exact length of the song (the lengths are in `src/audio/bgm-core.js`).
The songs themselves are already built to loop (the last 0.2 s fades into the first 0.2 s), so the files are not trimmed or faded again.

| file | place | length |
|---|---|---|
| village.mp3 | the village map | 118.8 s |
| fruit-shop.mp3 | the fruit shop | 80.4 s |
