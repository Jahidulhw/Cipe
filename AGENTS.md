# Cipe's Room: project brief

A first-person 3D browser prank game. The player sneaks around a streamer's bedroom, messing with his setup while he is live, without getting caught.

## Rules for the agent

- Build one phase at a time, in the order below. After each phase, stop, say how to test it, and wait for approval.
- Do not add features outside this brief. Suggest them instead.
- Do not publish, deploy, or push to a remote unless asked.
- Before using any downloaded model, list its source and license, and ask. CC0 preferred. Record it in `CREDITS.md`.
- All posters, figures, plushies, and shirt graphics must be original designs. No real characters, brands, or logos.
- Cipe is a stylized character. Do not use photos of him as textures.

## Goal and success criteria

Finish 5 pranks before the stream ends, with fewer than 3 strikes.

v1 is done when:
- Cipe recognizes his own room within 5 seconds
- A round lasts 3 to 5 minutes
- It holds 60 FPS at 1080p on a gaming PC
- A round can be won, lost, and restarted without reloading the page

Not in v1: multiplayer, phone controls, other rooms, accounts.

## Tech

- Vite, Three.js, plain JavaScript modules
- No backend. Everything runs locally.
- Units are meters.

Suggested layout:

```
src/main.js        startup and game loop
src/config.js      every tunable number
src/room.js        walls, floor, lights, placement
src/models/        one file per model, each exports createX()
src/player.js      movement, crouch, collision
src/cipe.js        character and look-around behavior
src/pranks.js      prank definitions and progress
src/chat.js        fake live chat
src/ui.js          HUD, menus, win and lose screens
```

## Reference images

Look at every image in `reference/` before modeling.

- `new_*` show the room as it is now. If images conflict, these win.
- `old_*` are from about a year earlier. Use them for the desk, clutter, wall color, trim, and floor, which the new shots barely show.
- They are for layout, color, and proportion only. Never load them in the game or use them as textures. Do not copy the characters, brands, or logos in them.
- Keep `reference/` in `.gitignore`. They show a real person's bedroom.

## Room layout

Origin is the center of the floor. +X is the window and desk wall, -X is the door and shelf wall, -Z is the bed wall. Room is 4.4 wide (X), 3.8 deep (Z), 2.6 high.

Cipe sits at the desk facing +X, with the door and shelves behind him. From the desk looking back: door on the left, shelves in the middle, bed along the right wall.

Positions are estimates from video. Keep them in `config.js`. "Seen" is visible in the new shots. "Guess" is not, so make it easy to move.

| Item | Center (x, z) | Size | Status | Notes |
|---|---|---|---|---|
| Door | -2.2, 0.6 | 0.85 wide, 2.0 high | Seen | White, paneled. Covered in hanging coats: red, white and blue patterned hoodie, bright blue puffer, long black puffer |
| Light switch | -2.2, 1.15 | small | Guess | Beside the door |
| Wall shelves | -2.05, -1.05 | 1.5 along Z, 0.3 deep, bottom at 1.35 high | Seen | White cubbies above the head of the bed. Row of figures, small black figures, a set of white and black book spines |
| Bed | -1.15, -1.35 | 2.0 along X, 1.0 deep | Seen | Along the -Z wall, head under the shelves, foot toward the desk. Dark wood frame with a tall curved footboard. White bedding with black doodles, long illustrated pillow, black clothes piled on it |
| Rug | -1.4, 0.6 | 1.2 x 0.8 | Seen | Red Persian-style rug by the door |
| Chair and Cipe | 0.95, -0.1 | about 0.7 x 0.7 x 1.3 | Seen | Facing +X |
| Desk | 1.85, -0.1 | 1.5 along Z, 0.7 deep, 0.75 high | Position guess | Look comes from the old shots |
| Window and curtain | 2.2, -0.1 | 1.4 wide | Guess | Behind the desk, dark gray-brown curtain |
| Main dresser | 0.6, 1.62 | 1.1 x 0.5 x 1.1 | Guess | Orange-brown wood, curved metal handles, figures and plushies on top |
| Second dresser | 1.7, 1.62 | 0.9 x 0.5 x 0.9 | Guess | Same wood, mirror above, hats and small boxes |
| Posters | +Z wall | three | Guess | See below |

### Look

- Walls: lavender, about `#B4B4DC`, with thin raised panel molding in the same color. A few small yellow notes stuck above the bed
- Cream band around the top 0.4 m of the walls, separated by a lavender rail. Off-white ceiling
- Floor: warm brown parquet in a small square pattern
- Lighting: dim warm ceiling light, purple glow from the desk area onto the chair and Cipe, green glow from the keyboard
- Style: stylized low-poly with beveled edges. Cluttered and lived-in, not a clean showroom

### Posters (original art)

One wide purple and pink sunset over water, one tall pastel poster in lime, pink, and blue with two original cartoon characters, and one small dark poster.

### Desk items

Two monitors (one large, one angled), keyboard with green lighting on a pull-out tray, pink novelty mouse pad and black mouse, red game controller, tall red iced tea can, white noodle bowl, white wizard hat, translucent green bottle, small original figures, loose papers. Dark blue-gray desktop with worn, scratched paint.

### Chair

Black ergonomic mesh office chair: curved mesh backrest, separate mesh headrest on an adjustable bracket, armrests, 5-star wheeled base. The purple in the photos is reflected light, not the chair's color.

### Cipe

Young man, longer shaggy black hair with a fringe, light mustache and chin stubble, large black over-ear headset with a mic, black open cardigan over a black tee with an original flame graphic, black pants. Idle animations: typing, leaning in, sipping, talking to chat.

## Gameplay

Controls: WASD to move, mouse to look, E to interact (hold), Ctrl or C to crouch, Esc to pause.

C matters because Ctrl+W closes the browser tab. Show C as the main crouch key.

The player starts at the door. The stream timer is 4 minutes.

### Cipe's awareness

1. Works at the desk for a random 6 to 14 seconds
2. Gives a 1 second warning: he stops typing and the chair creaks
3. Turns and looks around for 1.5 to 3 seconds
4. Turns back

While he is looking, the player gets a strike if they are in his view (about 100 degrees), not hidden behind furniture, and either moving, interacting, or holding an item. Standing still with empty hands is safe. Allow 0.25 seconds of grace, and at most one strike per look.

Loud actions and chat snitching can make him look sooner. Three strikes ends the round.

### Pranks

Each needs E held for 1.5 to 3 seconds. Progress is lost if E is released. All five are needed to win, in any order.

1. **Unplug the keyboard:** cable at the side of the desk, best reached crouching. Its lights go out
2. **Swap his drink:** pick up a decoy can from the main dresser, then swap it with the can on the desk
3. **Flip the figures:** turn three figures on the wall shelves upside down
4. **Hide his controller:** take the red one from the desk and put it under the bed
5. **Kill the lights:** flip the switch by the door. It gets dark for 10 seconds, his view range is halved, then he turns them back on

Cipe reacts to each finished prank with a short animation and text line.

### Chat

A scrolling fake chat on the HUD with invented usernames. It reacts to pranks, jokes with him, and sometimes snitches ("BEHIND YOU"), which triggers an early look. At most one snitch every 30 seconds.

### HUD

Prank checklist, stream timer, strikes, chat, interact prompt, and a clear warning before he turns.

## Build phases

1. **Empty room:** walls, trim, floor, lighting, door, curtain, first-person movement, and collision
2. **Furniture:** desk, shelves, dressers, bed, chair, monitors, posters, then clutter
3. **Cipe:** model, idle animations, turning, and vision check with a debug view of his cone
4. **Pranks:** all five, plus timer, strikes, win, lose, and restart
5. **Chat and polish:** chat, sounds, menus, performance pass
