# Cipe’s Room

## Run locally

With Node.js 24 installed, run these commands from the project folder and open the local URL Vite prints.

```sh
npm ci
npm run dev
```

Choose **Play** for a solo run. Cipe wakes up in the dark. Press **E** at the switch to turn on the light. **Settings** saves mouse sensitivity, alarm volume, field of view and the starting camera view in this browser. Use **Esc** to pause or return to the menu.

## Try a shared bedroom

1. Open the same game address in two browser windows. In one, choose **Multiplayer**, enter an optional nickname and choose **Create room**.
2. Type the six-character code in the other window and choose **Join**. Each player selects **Enter room** when ready. Players can join after others enter.
3. Walk around with **WASD** and use **E** near the switch or door. The bedroom holds four players. Each player sees the others move and can change the shared light and door. **Esc → Main menu** leaves the room.

Each browser keeps its own PC, items, and progress. The alarm sequence and monster worlds are in solo Play. Codes last until the last player leaves or the server restarts.

## Hosting internet rooms

Use one Node.js 24 web service for the game and the room server. The [Render Blueprint](render.yaml) builds with `npm ci --include=dev && npm run build` and runs `npm start`. The production server serves `dist` and accepts WebSocket upgrades at `/rooms` on the same port. It reads `PORT` and defaults to 3000. The Vite development and preview servers also support rooms.

For internet play, everyone opens the same HTTPS address. Forward WebSocket upgrades and preserve the original Host header if using a reverse proxy. All players need to reach the same server process because rooms live in memory. An existing static-only site needs a Node web service for multiplayer. Share codes only with people you want to join.
