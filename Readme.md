# TheCrazyWiz

Personal website collecting my knowledge base, blogs, news on topics I follow, and projects I publish.

Built by someone who enjoys creating, stays curious about how things work, and is always full of ideas — with plenty more to build ahead.

## Tech Stack

Chosen to balance rich visuals with fast load times and smooth performance on lower-end systems.

| Layer | Choice | Purpose |
| --- | --- | --- |
| **Framework & Content** | Astro + React + TypeScript + MDX | Static-first output with zero unnecessary JS; hydrates interactive components only where needed. |
| **Styling** | Tailwind CSS | Minimal CSS bundle and GPU-friendly transitions. |
| **2D Animations** | Motion (Framer Motion) & GSAP | Smooth `transform`/`opacity` animations with `prefers-reduced-motion` support. |
| **3D Animations** | Three.js + React Three Fiber | Lazy-loaded 3D scenes with capped DPR, low-poly assets, and static fallbacks for weaker GPUs. |
| **Day & Night Simulation** | Inline SVG + CSS Variables | Scalable vector graphics driven by lightweight theme and `requestAnimationFrame` updates. |
| **Navigation Chatbot** | Fuse.js (local index) + optional Edge API | Instant client-side navigation and search, extensible with a serverless LLM endpoint. |
| **Newsletter Forms** | Zod + Resend / Buttondown | Schema-validated signup forms backed by a lightweight serverless endpoint. |
| **Hosting** | Cloudflare Pages | Fast global edge delivery for static assets and API routes. |

## Performance Approach

- Animate GPU-composited properties (`transform`, `opacity`) only.
- Lazy-load 3D canvases and pause off-screen animations via `IntersectionObserver`.
- Respect `prefers-reduced-motion` and degrade gracefully on low-power devices.

## Connections

- **Instagram:** [luciferthediety](https://www.instagram.com/luciferthediety/)
- **GitHub:** [ItsMeLazy](https://github.com/ItsMeLazy/)
