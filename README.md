# STRATA: construction & real estate website

A dark, architectural single-page site with a local SQLite database and a team admin.

## Run it

```bash
npm install      # first time only
npm start        # → http://localhost:3000
```

Needs Node.js 22.13 or newer. It uses Node's built-in `node:sqlite`, so there are no native builds.

| URL | What |
| --- | --- |
| `http://localhost:3000` | Website |
| `http://localhost:3000/admin` | Team admin. Password: `strata-admin` (change it with `ADMIN_PASSWORD=... npm start`) |

## Database

The database is created and seeded automatically at `data/strata.db` on first start.

* **properties**: listings shown in *Explore our best listings* (managed in the admin)
* **projects**: the horizontal *Built to last* gallery
* **inquiries**: contact form
* **viewings**: "Book a private viewing" from a property's detail panel
* **quotes**: cost estimator submissions
* **subscribers**: footer newsletter

`npm run reset-db` deletes the database so it re-seeds on the next start.

## Structure

```
server.js            Express server + REST API (/api/*)
db/index.js          schema + helpers      db/seed.js  sample data
public/index.html    the site              public/admin.html  admin
public/css/          main.css, admin.css (flat colour only, no gradients)
public/js/main.js    interactions (GSAP + ScrollTrigger + Lenis)
public/js/build3d.js the Three.js "scroll to build" scene
public/img/          photography (Unsplash)
```

Images are from Unsplash. Names, numbers, addresses and testimonials are sample content; replace them before going live.
