# GULLY SURFERS — India Street Dash

**Made by Satyam Jha**

**Live Website:** [https://satyamjha108.github.io/gully-surfers/](https://satyamjha108.github.io/gully-surfers/)
**Android App (.apk):** [Download Gully Surfers APK (v1.0.0 · 5.1 MB)](https://github.com/Satyamjha108/gully-surfers/releases/download/v1.0.0/Gully-Surfers-v1.0.apk)

An offline-capable 3D endless runner inspired by *Subway Surfers*, set on vibrant Indian streets across **Mumbai**, **Old Delhi**, and **Jaipur**—built with **TypeScript**, **Three.js**, **Vite**, and **Capacitor (Android)** featuring 3-lane physics, chunk-spawning guarantees, chaser stumble loop, climbable bus roofs, and power-up progression.

---

## Screenshots & Gameplay

![Gameplay Demo](assets/demo.gif)

---

## Core Architecture

| System | Classic Runner Mechanic | Gully Surfers Implementation |
| :--- | :--- | :--- |
| **3-Lane Track & Physics** | Discrete `-1 / 0 / +1` lanes (`2.85m` spacing), fast exponential lateral damping with turn banking, jump + coyote time + airborne **Fast-Fall into Roll** | `GameEngine.ts` with `GRAVITY = -44`, `FAST_FALL_VEL = -35`, input buffering, and smooth ground/ramp/bus-roof height resolution |
| **Climbable Vehicles & Ramps** | Sloped front ramps leading onto chained train roofs with rooftop coin trails | `bus_ramp` + chained `parked_bus` (Red **BEST**, Green **DTC**, Blue **Metro**) with walkable `BUS_ROOF_Y = 3.05m` roofs |
| **Side-Graze Stumble & Chaser** | Grazing the side of an obstacle snaps you back and brings the Inspector & Dog right behind you; a second stumble within the window catches you | `ChaserRig` (**Inspector Shinde** + **Sheru** street dog) surges behind the runner with police whistle & thud cues |
| **Guaranteed-Passable Chunks** | Archetype chunk generator ensuring at least one valid route per segment | `TrackGenerator.ts` with 4 archetypes: Ramp-to-Bus-Roof chains, Under-Over Combos, Oncoming Auto-Rickshaw/Bus traffic, and Bazaar Slalom |
| **Power-Ups & Hoverboard** | Magnet, Jetpack Sky Lane, Super Sneakers, 2× Multiplier, Mystery Box, Hoverboard Crash-Shield, and Key Revives | **Chumbak Magnet**, **Chai-Jetpack** (skyline coin lane), **Jadoo Shoes**, **2× Masala Boost**, **Masala Dabba**, **Desi Hoverboard**, and **Chai Key Revive** |

---

## Indian Street Sectors

1. **Mumbai Bazaar (`mumbai`)** — Afternoon Marine Drive & Colaba streetscape with Red BEST buses, kaali-peeli/green-yellow auto-rickshaws, shop awnings, and Mumbai Police barricades.
2. **Old Delhi Chowk (`delhi`)** — Warm sunset Chandni Chowk aesthetic with sandstone brickwork, green DTC buses, festive marigold bunting, and spice bazaar stalls.
3. **Jaipur Cyber-Chowk (`jaipur`)** — Twilight Pink City meets Metro Boulevard with neon signage, elevated metro beams, and rapid blue metro buses.

Sectors cycle seamlessly every **650 meters**, or you can choose your starting sector on the menu.

---

## Controls

- **Switch Lanes:** Swipe Left / Right or press <kbd>A</kbd> / <kbd>D</kbd> or <kbd>←</kbd> / <kbd>→</kbd>
- **Jump:** Swipe Up or press <kbd>W</kbd> / <kbd>↑</kbd>
- **Roll / Airborne Fast-Fall:** Swipe Down or press <kbd>S</kbd> / <kbd>↓</kbd>
- **Desi Hoverboard (Crash Shield):** Double-tap screen, tap **BOARD**, or press <kbd>Space</kbd>
- **Pause:** Tap `⏸` or press <kbd>P</kbd> / <kbd>Esc</kbd>

---

## Meta-Progression & Audio

- **4 Unlockable Runners:** *Aarav*, *Meera*, *Raju*, and *Vikram*
- **3 Desi Hoverboards:** *Gully Cruiser*, *Auto-Turbo*, and *Lotus Glide*
- **Upgradeable Power-Ups & Rotating Street Missions:** Completing each 3-mission set permanently upgrades your base **Score Multiplier** and awards **+1 Chai Key**.
- **Studio Audio Pipeline:** Upbeat Dhol/Sitar/Bass Indian street groove (`public/audio/gully-beat.mp3`) synthesized via `FluidSynth` + `GeneralUser-GS` (`scripts/generate_audio.py`), paired with zero-latency Web Audio API polyphonic SFX (rising pentatonic ₹ coin chimes, police whistle, auto-rickshaw honk, jetpack, and hoverboard).

---

## Build & Run

### Run Web Version
```bash
npm install
npm run dev
```

### Build Production Web Bundle
```bash
npm run build
```

### Build Android APK
Download the prebuilt APK from [GitHub Releases](https://github.com/Satyamjha108/gully-surfers/releases), or build locally:
```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```
The compiled APK is output to `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## Project Structure

```text
├── android/            # Capacitor Android project
├── public/             # Static assets & generated audio
├── releases/           # Prebuilt APK artifacts
├── scripts/            # Audio generation pipeline (FluidSynth)
├── src/
│   ├── audio/          # Web Audio API polyphonic SFX engine
│   ├── data/           # Sectors, runners, hoverboards & mission data
│   ├── game/           # Three.js scene, 3-lane physics & track generator
│   ├── ui/             # HUD, shop, missions & menus
│   ├── main.ts         # App entry point
│   ├── style.css       # UI styling
│   └── types.ts        # Shared TypeScript interfaces
├── capacitor.config.ts
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── LICENSE
```

---

Crafted by **Satyam Jha** ([@Satyamjha108](https://github.com/Satyamjha108)) · Released under the MIT License.
