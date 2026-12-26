# Background music

The songs here were made with AI (Mureka) for use in this game.

Each file is mono MP3, 80 kbps. It holds the song with half a second of the song's tail in front and half a second of its head behind, so the
player can loop it without a gap: the loop runs from 0.25 s for the exact length of the song (the lengths are in `src/audio/bgm-core.js`).
The songs themselves are already built to loop (the last 0.2 s fades into the first 0.2 s), so the files are not trimmed or faded again.

| file | place | length |
|---|---|---|
| village.mp3 | the village map | 118.8 s |
| fruit-shop.mp3 | the fruit shop | 80.4 s |
| forest.mp3 | the forest | 67.8 s |
| story-house.mp3 | the story house | 89.3 s |
| gem.mp3 | the gem ceremony (played once, no loop, no padding; the last seconds fade out in the song) | 26.0 s |
| garden.mp3 | the garden | 87.3 s |
| farm.mp3 | the farm (plays when that chapter is live) | 85.8 s |
| home.mp3 | my home: the room and chapter 6's door and living room | 89.6 s |
| cloud-house.mp3 | the cloud house (plays when that chapter is live) | 82.4 s |
| ending.mp3 | the ending (a loop with no natural end; it leaves with a 2 s fade) | 104.4 s |
