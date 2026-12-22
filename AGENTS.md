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

Origin is the center of the floor. +X is the window and desk wall, -X is the door and shelf wall, -Z is the bed wall. Room is 4.2 wide (X), 2.8 deep (Z), 2.7 high. The layout was first refitted to a straight-on stream frame of the current room (camera at 0.65, 1.1, 0.05 looking toward -X, vertical FOV 43), then enlarged to these dimensions with the same arrangement. The extra width is open floor between the bed and the desk.

Cipe sits at the desk facing +X, with the door and shelves behind him. From the desk looking back: a narrow strip of wall in the +Z corner, then the door, then a short strip of wall with the light switch and outlet, then the bed in the -X/-Z corner with the shelves above it.

Positions are estimates from video. Keep them in `config.js`, where most are derived from the room and door. "Seen" is visible in the stream frame. "Guess" is not, so make it easy to move.

| Item | Center (x, z) | Size | Status | Notes |
|---|---|---|---|---|
| Door | -2.1, 0.69 | 0.9 wide, 2.0 high, 0.09 trim | Seen | White, paneled, with a 0.17 strip of wall between the trim and the +Z corner. One messy, mostly charcoal pile of coats with a sliver of blue, hems about 0.55 to 0.7 off the floor, about 0.3 out from the door |
| Light switch and outlet | -2.1, 0.13 | small | Seen | On the 0.3 strip of wall between the door trim and the bed, just under the door end of the shelves. Outlet below with a cable to the floor |
| Wall shelves | -1.96, -0.63 | 1.55 along Z (trim to corner), 0.28 deep, bottom at 1.2, top 2.17 | Seen | White cubbies above the head of the bed, ending a little under the rail. Figures, white and black book spines, three plushies on top |
| Bed | -1.1, -0.78 | 2.0 along X, 1.25 along Z, mattress top 0.68 | Seen | In the -X/-Z corner, head at the -X wall. Dark wood, arched headboard about 1.0 high, two drawers along the open side, footboard about 1.0 on the open side curving up to 1.15 at the wall |
| Rug | -1.15, 0.29 | 1.7 x 0.85 | Seen | Red Persian-style rug from in front of the door towards the desk, beside the bed |
| Hard case and lockbox | -1.3, 1.31 and -0.9, 1.25 | 0.46 x 0.33 x 0.13, 0.24 x 0.1 x 0.17 | Seen | Silver aluminium case with tissues on top, and a small black lockbox, on the floor by the +Z wall near the door |
| Chair and Cipe | 0.85, 0.15 | about 0.7 x 0.7 x 1.3 | Guess | Facing +X, 0.6 of open floor from the foot of the bed |
| Desk | 1.75, 0.15 | 1.5 along Z, 0.7 deep, 0.75 high | Guess | Against the +X wall. Look comes from the old shots |
| Window and curtain | 2.1, 0.15 | 1.4 wide | Guess | Behind the desk, dark gray-brown curtain |
| Main dresser | 1.19, -1.22 | 1.1 x 0.5 x 1.1 model at 0.68 scale | Guess | On the -Z wall towards the +X corner, out of the stream view. Orange-brown wood, curved metal handles, figures and plushies on top |
| Second dresser | 1.82, -1.25 | 0.9 x 0.5 x 0.9 model at 0.55 scale | Guess | Beside the main dresser, in the +X corner. Same wood, small boxes |
| Posters | +Z wall, x 1.45, 0.6, -0.05 | three | Guess | See below. Out of the stream view |

Keep a walking path at least 0.6 wide from the door to the desk.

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
