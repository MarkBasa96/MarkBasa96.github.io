# Joemark Basa — portfolio

**Live site: https://markbasa96.github.io**

My portfolio, résumé, pricing and contact page in one, set up for hiring me as a **Technical Virtual Assistant** with AI automation (n8n, Power Automate). It is built like a workflow canvas: every part of the page is a node, and a "Run workflow" button walks you through them one by one.

| Home (light) | Home (dark) |
|---|---|
| ![Home, light theme](docs/screenshots/home-desktop-light.png) | ![Home, dark theme](docs/screenshots/home-desktop-dark.png) |

| Pricing | Projects | Team (phone) | Home (phone) |
|---|---|---|---|
| ![Pricing tab: monthly support, automation builds, hourly and care plan](docs/screenshots/pricing-desktop-light.png) | ![Projects tab, dark theme](docs/screenshots/work-desktop-dark.png) | ![Team tab on a phone: the pixel agents sit, read, walk and play under Joe's photo](docs/screenshots/team-phone-light.png) | ![Home on a phone](docs/screenshots/home-phone-light.png) |

## What is on it

- **Home**: my role first, then three numbers you can check against my timeline, Résumé and Book a call. Below that, a case study (the priority email workflow, 20 → 2–3 minutes), a "Work with me" block (hours, time zone, start date), what I can do for you, and my live apps.
- **Pricing**: introductory 2026 rates in three groups (monthly support, fixed-price automation builds, hourly and a care plan), plus payment terms.
- **Projects**: live projects with details, filters, and a private "in the lab" list.
- **How I work**: the five steps every job goes through, drawn as a small workflow.
- **Second brain**: a 3D graph of the note titles in my Obsidian vault (titles only).
- **Experience** (second in the menu), **Toolbox** (every tool as a ball you can throw), and **Contact** with an FAQ.
- **Off the clock** (bottom of the menu): **My AI team**, the second brain and the cat game.
- **The AI office** (My AI team tab, default view): a pixel office generated in Google Flow (server racks, library, night-city window, whiteboard, coffee nook, couch). Every agent has a home desk and spends most of the time there; between stints they get coffee, nap on the couch, read at the library, Kenshin checks the servers and Levi works the whiteboard. Empty desks stay in place while their owner is away. Tap anyone to open their card with a Flow close-up of their own workstation, seen from their chair, and what they are on right now; agents at their desks show small speech bubbles. A small toggle switches back to the open floor. On phones the office scrolls sideways.
- **Enter the office** (button on the My AI team tab): a full-screen, first-person walk-around in retro pixel 3D, drawn entirely in code. You play Joe: a lobby with Raphael at the front desk, a hallway with a door per agent, nine themed rooms (Jarvis's command centre, Kenshin's security den, Senku's lab, Levi's office, Rohan's writer's nook, Kuroko's editing bay, Nami's money desk, Erina's design studio, Raphael's front office), a kitchen with a rec corner (the arcade opens the cat game) and a gym. The team are NPCs with daily routines: they walk between activities with their own poses (Senku works the whiteboard and mixes chemicals, Kenshin drills with his sword, Jarvis runs on the treadmill), open doors, and notice you. Walk up and talk: a greeting, a topic menu, "anything else?", a goodbye. Synthesized chiptune music and sound effects (M to mute). WASD + mouse on desktop, a thumb joystick on phones. Add `?office=real` to the address for a more realistic look (lit rooms, textured surfaces, the same pixel team); `&fps=1` shows the frame rate.
- **My AI team**: my AI agents as living pixel characters. They walk, read, nap, play cards and catch, show off their signature moves, and sometimes walk up to whisper to my photo, which watches them and reacts. Drag one to carry it; let go and it drops with a pixel dust puff. Tap one to see what it does. During a Run they line up as an org chart.
- **MindMiners** and my other live apps, as cards and app icons.
- **Book a call** opens my Google Calendar booking page.
- **Ask Raphael** (the button at the lower right, or `Alt R`): a pretend AI assistant with no API behind it. The page blurs over a drifting node network, Raphael (an original anime portrait inside a glowing core) "thinks", then shows one line at a time what your browser already shares (rough location, IP, provider, local time, device), and finally keeps her tokens and points you to Book a call, Pricing and the FAQ. Skip jumps to the end. Nothing is stored; the only outside call is one IP lookup (ipwho.is, then ipapi.co) after you ask.
- **A living background**: faint nodes and wires drift behind every page. Press **Run this page** and the network lights up blue, packets run along the wires, and the Run button carries a small glowing core.
- **One screen, no scrolling** on Toolbox, My AI team, Second brain, Pricing, Contact and FAQ, on phones and laptops.
- A portrait that follows your cursor, a light switch that puts me to sleep, a pixel cat called Demi, and a small cat game.
- Light and dark theme, phone layout with a menu drawer and pull to refresh, keyboard search (`Ctrl K`), soft click and hover sounds (off until you turn them on). Reduced-motion settings are respected.

## How it is built

Plain HTML, CSS and JavaScript. No framework, no build step, no package manager.

| File | What it does |
|---|---|
| `index.html` | Page shell, tab panels, dialogs, and an inline copy of the data for first paint |
| `style.css` | Theme tokens, layout, node and wire styling |
| `app.js` | Rendering, tabs, workflow runner, face, the living Team tab, cat, sounds, search |
| `brain.js` | The 3D second-brain graph (three.js, loaded from `assets/brain/`) |
| `game.js` | The cat mini game |
| `bgnet.js` | The drifting node-network background, brighter while Run this page plays |
| `assets/office/` | Office background, the empty desk sprite, and `pov/<agent>.webp` workstation close-ups |
| `office3d.js` | The first-person office: floor plan, rooms, NPC routines and pathfinding, conversations, synthesized sound (three.js, loaded only when you press Enter the office) |
| `office-real.js` | The realistic look for the first-person office, downloaded only with `?office=real` |
| `raphael.js` | Raphael: full-screen pretend assistant, node-network background, one-line-at-a-time reveal |
| `data/projects.json` | Every project card |
| `data/profile.json` | Name, text, stats, experience, toolbox, team |
| `data/brain.json` | Note titles for the graph |
| `assets/` | Face frames, cat sprites, team sprites, app icons, tool logos, clips |

## Run it locally

Any static server works. For example, from this folder:

```powershell
python -m http.server 8000
```

or open `index.html` directly (the data refresh from the JSON files is skipped on `file://`, the page still works from the inline copy).

## Add a project

Add one object to `data/projects.json` with `id`, `name`, `one_liner`, `status`, `visibility` (`public` or `private`), `tags` and, for public ones, `url` and `repo`. Private projects show a name and a line only, never links. If you change `data/profile.json`, update the inline copy in `index.html` too (the `data-profile` script block) so first paint matches.

## Credits and notes

- Built with [Claude Code](https://claude.com/claude-code).
- The photos and clips of me are AI-generated from my likeness (Google Flow), so I look a little less polished on a call. Still me, just enhanced.
- The team avatars are pixel fan art of each agent's namesake character; the activity poses were generated in Google Flow and cut with small scripts.
- The pixel cat sheet was generated in Google Flow.
- 3D graph uses [three.js](https://threejs.org) (MIT, license in `assets/brain/LICENSE`).
- Tool and app logos belong to their owners and are shown only to name the tools I use.

© 2026 Joemark Basa. All rights reserved. Please do not copy the portrait, the personal text, or the character art.

## SEO files and auto-update
`llms.txt`, `sitemap.xml`, `robots.txt`, `manifest.webmanifest` and the `<noscript>` project list help search and AI engines read the site. When `data/projects.json` changes, run `node tools/update-seo.js` (a local git pre-commit hook does it automatically) to refresh the project list, sitemap date and noscript block. The share image is `assets/og.png`.
