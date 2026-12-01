# Euler's Table

**Walk the Seven Bridges of Königsberg on your own table, and discover in three minutes why mathematicians call it the birth of graph theory.**

A Lens for Snap Spectacles (SPECS), built for the Devpost *Learn AR with SPECS* challenge.

![Opening](docs/screenshots/01_opening.png)

## The idea

In 1736 the people of Königsberg asked a simple question: can you take a walk that crosses each of the city's seven bridges exactly once? Leonhard Euler proved that you can't, and that proof started graph theory.

Euler's Table puts a small river city on the real table in front of you: four pieces of land, a river and wooden bridges. You learn the rule with your hands, the way people discovered it, by trying and getting stuck.

1. **Warm-up (4 bridges).** Solve a small city. Confetti bursts from your walker.
2. **Königsberg, 1736 (7 bridges).** You get stuck every time. Once you're stuck, a **Why?** button appears. Press it and each land shows how many bridges touch it. The odd lands glow coral, and the caption explains Euler's insight: walking *through* a land uses bridges in pairs, so only the start and the end may be odd. Königsberg has four odd lands, so no walk can work.
3. **Build the 8th bridge.** Grab the golden spare bridge and drop it on one of the glowing gaps. The counts update and now only two lands are odd. Start on one of them and finish the city.

| Level 1 | Stuck in Königsberg | Why? |
|---|---|---|
| ![](docs/screenshots/02_level1_walk.png) | ![](docs/screenshots/04_level2_stuck.png) | ![](docs/screenshots/05_why_explained.png) |

| Grab the 8th bridge | Bridge placed | Solved |
|---|---|---|
| ![](docs/screenshots/06_level3_grab_bridge.png) | ![](docs/screenshots/07_level3_bridge_placed.png) | ![](docs/screenshots/08_win_confetti.png) |

## Why glasses

- **It draws in the world.** The puzzle is a physical toy on your real table.
- **It leaves your body free.** Both hands stay free to point, pinch and grab.
- **The information sits on the thing it's about.** Each bridge count floats above its own land rather than in a separate diagram.
- **It shows things only when you need them.** The counts appear after you get stuck, and the buttons change with each step.
- **There are few targets, and they're big.** Bridge colliders are larger than the planks, and mistakes give a soft sound and a short hint instead of a pop-up.
- **It fits a narrow field of view.** The board is about 39 x 27 cm, and the caption sits just above its far edge, where your eyes already are.

## Controls

| Action | Gesture (Spectacles) | Lens Studio Preview |
|---|---|---|
| Choose where to start | Pinch a piece of land | Click the land |
| Cross a bridge | Pinch a bridge next to your walker | Click the bridge |
| Buttons (Next, Try again, Why?, Fix the city, Restart) | Pinch / poke the button | Click the button |
| Place the 8th bridge (level 3) | Grab the golden bridge, drop it on a glowing gap | Drag it |
| Move the whole city onto your table | Grab the "grab to move" bar | Drag the bar |

A good route for level 3 after you place the bridge: start on the south bank and cross bridges 3, 1, 2, 4, 7, 6, 8, 5.

## How to run

1. Install **Lens Studio 5.25** or newer.
2. Clone this repository and open `EulersTable.esproj`.
3. In the Preview panel, choose a Spectacles device and an interactive preview (for example *Sunlit Room*). Click to pinch and drag to grab.
4. To try it on Spectacles, pair your device and use **Preview Lens / Send to Spectacles**.

Lens Studio regenerates `Cache/`, `Support/` and `Workspaces/` when you open the project, so they aren't in the repository.

## Project layout

- `Assets/Scripts/EulersTableMain.ts`: the main controller. It builds the city from primitive meshes (sized in real centimetres), runs the three-level lesson, and handles the walker, captions, the degree reveal, sounds and confetti.
- `Assets/Audio/`: original sounds synthesised from code (marimba-like notes on a pentatonic scale, wooden taps and a river ambience). There's no licensed music.
- `Assets/Meshes`, `Assets/Materials`: primitive meshes and simple PBR and unlit materials.
- `Packages/`: Spectacles Interaction Kit (`Interactable`, `InteractableManipulation`), UIKit, Motion and Icons from Lens Studio, plus LEAF for tests.
- `devpost/`: planning documents for the challenge (design brief).

## How it was built (AI tools note)

The Lens was built with AI assistance. A coding agent (Claude Code, by Anthropic) drove Lens Studio 5.25 through the **Lens Studio MCP** server:

- It created the project from the Spectacles base template.
- It generated the mesh and material assets.
- It set up the scene (an authored root and board anchor, then input wiring).
- It wrote the TypeScript controller.
- It tested the Lens in the Lens Studio Preview with simulated Spectacles Interaction Kit hand input and log collection.

The build follows the CLAD conventions for Spectacles Lenses: authored anchors, Interaction Kit imports through `.lspkg`, wrapper colliders, low-latency sound effects and a low-power ambience bed. The author chose the concept and directed the work.

The project uses no pre-existing code apart from the Lens Studio templates and packages listed above.

## Credits

Concept and direction by the author. All 3D geometry and audio are original to this project.
