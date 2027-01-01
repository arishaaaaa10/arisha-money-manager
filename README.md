# Arisha's Money Manager

A mobile web app for planning each month's salary, commitments, expenses and savings.

- Plain HTML, CSS and JavaScript. There is no build step.
- Everything you enter stays in the browser on your device (localStorage). Nothing is sent to a server or kept in this repo.
- To move data to another phone or browser, use **Settings > Backup**.

Never commit a backup file here: it contains your real figures.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The whole app |
| `platform.js` | Saving on the device and downloading files |
| `lock.js` | Optional PIN screen (a screen lock, not encryption) |
| `sw.js` | Lets the app open offline |
| `manifest.webmanifest`, `icons/` | Home Screen name and icon |
| `vendor/` | jsPDF, used for PDF reports |
| `netlify.toml` | Netlify settings |

## Deploy

Hosted free on GitHub Pages: **Settings > Pages > Deploy from a branch > main, / (root)**. Every push to `main` updates the site. `netlify.toml` is only used if the repo is connected to Netlify.
