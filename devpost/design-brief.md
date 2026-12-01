---
status: draft
---

<!--
NOTE FOR THE ENTRANT (remove before submitting):
This brief was pre-filled by an agent from the entrant's stated direction
("a hand-interaction puzzle such as the Königsberg bridges").
The hackathon requires the brief to come from the Devpost Learn `plan-lens`
interview. Install the skill pack, run `plan-lens` in this folder, answer in
your own words, and let it overwrite/approve this file (status: approved).
-->

# Design brief: Euler's Table

## The one spatial moment
I'm standing at my kitchen table. A small model city with a river and seven wooden bridges sits on the table in front of me. I pinch a bridge and my little walker hops across it, the bridge turns gold and plays a note. When I get stuck, the city shows me *why*: a number floats over each piece of land, and the odd ones glow.

## Why it belongs on glasses
- Uses: draws in the world; leaves your body free.
- Why it's better than the phone or laptop version: the puzzle is a physical object on my real table that I can lean over, walk around and point at with my hand. The "proof" (counting bridges per land) appears right on the land it is about, not in a separate diagram. On a phone it is a flat picture behind glass; here it is a toy you play with.

## Product or overlay
- Type: product (the virtual city is the experience).
- What the real version would sense: a real table top.
- Stand-in for the preview: the city sits on its own sand-coloured slab, placed 60 cm in front and 26 cm below eye level at start (default). A "grab to move" bar lets the user slide it onto their real table.

## Where things live
- Where the user is looking during the main task: down at the table, at the bridges and the walker.
- City: 39 x 27 cm slab (default 0.72 scale of 54 x 38 cm), anchored 60 cm ahead, 26 cm below eye level, facing the user.
- Walker: small coral pawn (about 3 cm tall) standing on the land it is on.
- Caption: two lines of text floating just above the far edge of the city, at roughly eye level.
- Degree badges: small discs with a number, 5 cm above each land (only after "Why?").
- Buttons: one row just in front of the near edge, tilted up toward the user, inside arm's reach.
- Spare bridge (level 3): rests on the near bank, closest to the user's hand.

## Hands and input
- Choose a start: pinch a land.
- Cross: pinch a bridge next to the walker.
- Build: grab the golden spare bridge and drop it on a glowing gap (SIK manipulation, snaps when within ~7 cm).
- Move the whole city: grab the bar at the near edge.
- Buttons: pinch (Restart / Try again / Why? / Fix the city / Next / Play again).
- Targets are big (bridge colliders are larger than the planks) and highlight when aimed at.
- Voice: none.

## When things show
- Caption: always one short instruction, changes with each step; mistakes flash a gold hint for ~2 s, then the instruction returns.
- Crossing order numbers: appear on each bridge after you cross it.
- Degree badges: hidden until "Why?"; stay visible in level 3.
- Buttons: only the ones that make sense right now (Restart while playing; Try again / Why? when stuck; Next after a win).
- If something needs attention out of view: sound (each mistake has a soft "nope", being stuck has a falling two-note cue).

## Done criteria
Each one can be checked in Lens Studio's preview.
1. At start, a small river city with bridges appears on a table-height slab in front of the user, with a readable caption.
2. Level 1: pinching a land places the walker; pinching an adjacent bridge moves the walker across, turns the bridge gold and numbers it; crossing all four bridges shows "Solved!" with confetti and a Next button.
3. Level 2 (all seven bridges): the user gets stuck; "Why?" shows a number on each land, all four odd ones glow coral, and the caption explains the rule.
4. Level 3: dragging the golden spare bridge onto a glowing gap snaps it in, the badges update to two odd lands, and walking a full route ends in a win.
5. Mistakes (non-adjacent bridge, already crossed bridge) give a sound and a short hint without breaking the game.

## Out of scope
- Detecting the real table (plane tracking) — the city has its own slab.
- More cities / level editor, scores, saving progress, multiplayer.

## Risks and open questions
- Feel unproven: comfort of looking down at a table-height model for several minutes on real Specs; real hand-tracking precision on 3 cm-wide bridges.
- The board appears relative to where the head points at start; if the user starts looking up, it may appear too high (they can move it with the bar).

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
