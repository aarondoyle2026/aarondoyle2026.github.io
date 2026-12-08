# Dessie's Game Night

Open `/games/` for the shared menu. Every selection has its own game setup and room; players and teams do not carry between games. Saved preferences are retained. The existing game engines still handle scoring, turns, marking and judging.

## Playing on a TV

The Android/Google TV app opens `/games/?app=1` and uses the remote's arrows, OK and Back. Browser users can select **Dessie on TV** in the menu.

Hit the Buzzer has its original TV display and phone buzzers. For another game:

1. Scan the TV's QR code on the first phone.
2. Select online play and create a room on that phone.
3. Enter its five-letter room code on the TV. A remote letter keypad is provided.
4. Other players scan the connected TV's QR code and join on their phones. The first phone controls the game.

The TV companion subscribes to an existing `hb_rooms` row without adding a player or changing state. Realtime updates are backed by five-second polling. Public projectors explicitly select scores, player names, phase and timer metadata. Secret words, private roles, hands, questions and answer sheets never enter the rendered view. Phones opened from the TV link use `quiet=1` to avoid duplicate commentary.

## Dessie's voice

`host.js` provides captions, the voice switch, game rules and menu navigation on the six other game pages. Narration uses phase cues from `lines.json`; it does not read arbitrary game data. Timed guessing cancels speech and hides the panel immediately. In online play the designated game host is the speaker. Browsers require a tap or keypress before playing sound.

All games use the recorded voice manifest in `/quizshow/voice/`. Ed's catalog contains the original 117 Hit the Buzzer lines plus 64 shared-menu/game cues. Run `node quizshow/voice/build.js` to publish a complete imported cache; future new recordings require the existing ElevenLabs API secret. The Actions job uses `quizshow/voice/config.json` for its voice/model so an older repository variable cannot switch the published voice back. Existing recordings are reused by their content/voice/model hash. Unavailable clips fall back to device speech.

## Checks

```sh
node --test quizshow/voice/*.test.js games/dessie/*.test.js
```

The tests cover private-data projection, phase hooks, fresh room entry, voice cancellation/fallback, room subscription cleanup and version ordering, routes and remote navigation.
