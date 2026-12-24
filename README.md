# Cipe’s Room

## Play on Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Jahidulhw/Cipe)

For the first deployment, sign in to Render, grant access to this repository if requested, and review the `cipes-room` static site. Approve the deployment and open the public URL when the site is live. Save that URL to play from another computer.

The [Blueprint](render.yaml) builds the game from `main` and publishes only `dist`. Pushes to `main` trigger updates on the linked site. Game progress stays in each browser.

## Run locally

With Node.js 24 installed, run these commands from the project folder and open the local URL Vite prints.

```sh
npm ci
npm run dev
```
