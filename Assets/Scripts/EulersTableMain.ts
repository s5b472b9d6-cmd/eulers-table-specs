// Euler's Table — walk the Seven Bridges of Königsberg on your own table.
// Main controller: builds the tabletop city, runs the three-level lesson,
// and drives all feedback (hover, sound, animation, captions).

import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable";
import { InteractableManipulation } from "InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation";

const BOX = requireAsset("../Meshes/BoxMesh.mesh") as RenderMesh;
const CYL = requireAsset("../Meshes/CylinderMesh.mesh") as RenderMesh;
const SPH = requireAsset("../Meshes/SphereMesh.mesh") as RenderMesh;
const PYR = requireAsset("../Meshes/PyramidMesh.mesh") as RenderMesh;
const PBR = requireAsset("../Materials/SimplePBR.mat") as Material;
const UNLIT = requireAsset("../Materials/GlowUnlit.mat") as Material;

const SND_TAP = requireAsset("../Audio/tap.wav") as AudioTrackAsset;
const SND_NOPE = requireAsset("../Audio/nope.wav") as AudioTrackAsset;
const SND_STUCK = requireAsset("../Audio/stuck.wav") as AudioTrackAsset;
const SND_REVEAL = requireAsset("../Audio/reveal.wav") as AudioTrackAsset;
const SND_PLACE = requireAsset("../Audio/place.wav") as AudioTrackAsset;
const SND_WIN = requireAsset("../Audio/win.wav") as AudioTrackAsset;
const SND_WATER = requireAsset("../Audio/water_loop.wav") as AudioTrackAsset;
const SND_CROSS: AudioTrackAsset[] = [
    requireAsset("../Audio/cross_0.wav") as AudioTrackAsset,
    requireAsset("../Audio/cross_1.wav") as AudioTrackAsset,
    requireAsset("../Audio/cross_2.wav") as AudioTrackAsset,
    requireAsset("../Audio/cross_3.wav") as AudioTrackAsset,
    requireAsset("../Audio/cross_4.wav") as AudioTrackAsset,
    requireAsset("../Audio/cross_5.wav") as AudioTrackAsset,
    requireAsset("../Audio/cross_6.wav") as AudioTrackAsset,
    requireAsset("../Audio/cross_7.wav") as AudioTrackAsset,
    requireAsset("../Audio/cross_8.wav") as AudioTrackAsset,
];

// ---------- palette (bright: the Specs display is additive, dark = invisible) ----------
const C = {
    base: new vec4(0.86, 0.78, 0.62, 1),
    water: new vec4(0.22, 0.6, 0.88, 1),
    bank: new vec4(0.5, 0.76, 0.42, 1),
    island: new vec4(0.7, 0.82, 0.45, 1),
    wood: new vec4(0.8, 0.55, 0.3, 1),
    woodHover: new vec4(1.0, 0.74, 0.45, 1),
    gold: new vec4(1.0, 0.82, 0.28, 1),
    coral: new vec4(1.0, 0.42, 0.36, 1),
    mint: new vec4(0.42, 0.95, 0.7, 1),
    white: new vec4(0.97, 0.97, 1.0, 1),
    soft: new vec4(0.85, 0.9, 1.0, 1),
    button: new vec4(0.2, 0.55, 0.9, 1),
    buttonHover: new vec4(0.35, 0.72, 1.0, 1),
    ghost: new vec4(1.0, 0.85, 0.4, 1),
    house: new vec4(0.98, 0.93, 0.85, 1),
    roof: new vec4(0.92, 0.45, 0.32, 1),
    trunk: new vec4(0.6, 0.42, 0.28, 1),
    leaf: new vec4(0.38, 0.8, 0.45, 1),
};

const LAND_TOP = 2.5;      // cm, top of the land slabs
const BRIDGE_Y = 2.9;      // cm, plank centre height
const WALKER_Y = LAND_TOP; // walker stands on the land

type Phase = "intro" | "chooseStart" | "walking" | "animating" | "stuck" | "explain" | "build" | "won";

interface Land {
    name: string;
    center: vec3;
    size: vec3;
    color: vec4;
    root: SceneObject;
    mat: Material;
    badge: SceneObject;
    badgeDiscMat: Material;
    badgeText: Text;
    discBase: vec3;
}

interface Bridge {
    a: number;
    b: number;
    pos: vec3;
    alongZ: boolean;
    root: SceneObject;
    plankMat: Material;
    railMats: Material[];
    orderText: Text;
    crossed: boolean;
    active: boolean;
    hovered: boolean;
}

interface Tween {
    t: number;
    dur: number;
    fn: (p: number) => void;
    done?: () => void;
}

interface UiButton {
    root: SceneObject;
    mat: Material;
    label: Text;
    onPress: () => void;
}

@component
export class EulersTableMain extends BaseScriptComponent {
    @input
    @hint("The camera (Camera Object). Used to place the board in front of the user at start.")
    cameraObject!: SceneObject;

    @input
    @hint("Authored anchor for the tabletop city. Repositioned in front of the user at start.")
    boardRoot!: SceneObject;

    @input
    @hint("How far in front of the user the board appears (cm).")
    boardDistanceCm: number = 60;

    @input
    @hint("How far below eye level the board appears (cm).")
    boardDropCm: number = 26;

    @input
    @hint("Overall size of the tabletop city (1 = 54 cm wide).")
    boardScale: number = 0.72;

    @input
    @hint("Volume of the river ambience (0-1).")
    ambienceVolume: number = 0.25;

    private lands: Land[] = [];
    private bridges: Bridge[] = [];
    private tweens: Tween[] = [];
    private audio: { [k: string]: AudioComponent } = {};
    private crossAudio: AudioComponent[] = [];

    private level = 0;
    private phase: Phase = "intro";
    private walker!: SceneObject;
    private walkerLand = -1;
    private walkerPos = vec3.zero();
    private path: number[] = [];
    private stuckCount = 0;

    private caption!: Text;
    private subCaption!: Text;
    private buttons: UiButton[] = [];
    private buttonRow!: SceneObject;

    private spare: SceneObject | null = null;
    private spareHome = vec3.zero();
    private slots: { pos: vec3; root: SceneObject; mat: Material; a: number; b: number }[] = [];
    private pulseT = 0;
    private flashTimer: DelayedCallbackEvent | null = null;

    onAwake() {
        if (!this.cameraObject || !this.boardRoot) {
            print("EulersTable: required @input not wired (cameraObject / boardRoot).");
            return;
        }
        this.setupAudio();
        this.buildBoard();
        this.buildUi();
        this.createEvent("UpdateEvent").bind(() => this.onUpdate());
        this.createEvent("OnStartEvent").bind(() => {
            const d = this.createEvent("DelayedCallbackEvent") as DelayedCallbackEvent;
            d.bind(() => this.placeBoardAndIntro());
            d.reset(0.15);
        });
    }

    // ------------------------------------------------------------------ build

    private setupAudio() {
        const holder = global.scene.createSceneObject("Audio");
        holder.setParent(this.getSceneObject());
        const mk = (key: string, track: AudioTrackAsset, low: boolean, vol: number) => {
            const a = holder.createComponent("Component.AudioComponent") as AudioComponent;
            a.audioTrack = track;
            a.volume = vol;
            a.playbackMode = low ? Audio.PlaybackMode.LowLatency : Audio.PlaybackMode.LowPower;
            this.audio[key] = a;
            return a;
        };
        mk("tap", SND_TAP, true, 0.8);
        mk("nope", SND_NOPE, true, 0.9);
        mk("stuck", SND_STUCK, true, 0.9);
        mk("reveal", SND_REVEAL, true, 0.9);
        mk("place", SND_PLACE, true, 1.0);
        mk("win", SND_WIN, true, 1.0);
        mk("water", SND_WATER, false, this.ambienceVolume);
        for (let i = 0; i < SND_CROSS.length; i++) {
            const a = holder.createComponent("Component.AudioComponent") as AudioComponent;
            a.audioTrack = SND_CROSS[i];
            a.volume = 0.9;
            a.playbackMode = Audio.PlaybackMode.LowLatency;
            this.crossAudio.push(a);
        }
    }

    private play(key: string) {
        const a = this.audio[key];
        if (a) {
            if (a.isPlaying()) a.stop(false);
            a.play(1);
        }
    }

    /** Make a mesh child scaled to an exact size in cm (preset meshes are normalised by their AABB). */
    private block(parent: SceneObject, name: string, mesh: RenderMesh, pos: vec3, sizeCm: vec3, color: vec4, unlit = false, rotDeg?: vec3): { obj: SceneObject; mat: Material } {
        const o = global.scene.createSceneObject(name);
        o.setParent(parent);
        const rmv = o.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
        rmv.mesh = mesh;
        const mat = (unlit ? UNLIT : PBR).clone();
        mat.mainPass.baseColor = color;
        if (!unlit) { mat.mainPass.roughness = 0.75; mat.mainPass.metallic = 0.0; }
        rmv.mainMaterial = mat;
        const ext = mesh.aabbMax.sub(mesh.aabbMin);
        const tr = o.getTransform();
        tr.setLocalPosition(pos);
        tr.setLocalScale(new vec3(sizeCm.x / Math.max(ext.x, 1e-4), sizeCm.y / Math.max(ext.y, 1e-4), sizeCm.z / Math.max(ext.z, 1e-4)));
        if (rotDeg) {
            tr.setLocalRotation(quat.fromEulerAngles(rotDeg.x * MathUtils.DegToRad, rotDeg.y * MathUtils.DegToRad, rotDeg.z * MathUtils.DegToRad));
        }
        return { obj: o, mat };
    }

    private wrapper(parent: SceneObject, name: string, pos: vec3, colliderSize: vec3): { obj: SceneObject; it: Interactable } {
        const o = global.scene.createSceneObject(name);
        o.setParent(parent);
        o.getTransform().setLocalPosition(pos);
        const col = o.createComponent("Physics.ColliderComponent") as ColliderComponent;
        const shape = Shape.createBoxShape();
        shape.size = colliderSize;
        col.shape = shape;
        col.fitVisual = false;
        const it = o.createComponent(Interactable.getTypeName()) as Interactable;
        return { obj: o, it };
    }

    private text(parent: SceneObject, name: string, pos: vec3, size: number, color: vec4, widthCm = 40, heightCm = 6): Text {
        const o = global.scene.createSceneObject(name);
        o.setParent(parent);
        o.getTransform().setLocalPosition(pos);
        const t = o.createComponent("Component.Text") as Text;
        t.size = size;
        t.textFill.color = color;
        t.horizontalAlignment = HorizontalAlignment.Center;
        t.verticalAlignment = VerticalAlignment.Center;
        t.horizontalOverflow = HorizontalOverflow.Wrap;
        t.layoutRect = Rect.create(-widthCm / 2, widthCm / 2, -heightCm / 2, heightCm / 2);
        t.twoSided = false;
        t.text = "";
        return t;
    }

    private buildBoard() {
        const board = this.boardRoot;
        // Stand-in for the real table top: a sand-coloured slab the city sits on.
        this.block(board, "Slab", BOX, new vec3(0, -0.6, 0), new vec3(54, 1.2, 38), C.base);
        // River (both branches + the channel between the islands)
        this.block(board, "River", BOX, new vec3(0, 0.25, 0), new vec3(52, 0.5, 16), C.water);

        const landDefs = [
            { name: "Kneiphof", center: new vec3(-6, 0, 0), size: new vec3(12, LAND_TOP, 8), color: C.island },
            { name: "North Bank", center: new vec3(0, 0, -12.5), size: new vec3(52, LAND_TOP, 9), color: C.bank },
            { name: "South Bank", center: new vec3(0, 0, 12.5), size: new vec3(52, LAND_TOP, 9), color: C.bank },
            { name: "Lomse", center: new vec3(15, 0, 0), size: new vec3(14, LAND_TOP, 8), color: C.island },
        ];
        landDefs.forEach((d, i) => {
            const w = this.wrapper(board, "Land_" + d.name, new vec3(d.center.x, LAND_TOP / 2, d.center.z), new vec3(d.size.x, LAND_TOP, d.size.z));
            const vis = this.block(w.obj, "Visual", BOX, vec3.zero(), d.size, d.color);
            // degree badge (hidden until the "Why?" reveal)
            const badge = global.scene.createSceneObject("Badge");
            badge.setParent(w.obj);
            badge.getTransform().setLocalPosition(new vec3(i === 1 ? -14 : i === 2 ? -14 : 0, 6.5, 0));
            const disc = this.block(badge, "Disc", CYL, vec3.zero(), new vec3(4.2, 0.4, 4.2), C.mint, true, new vec3(90, 0, 0));
            const bt = this.text(badge, "Count", new vec3(0, 0, 0.4), 60, C.white, 6, 5);
            badge.enabled = false;
            const land: Land = {
                name: d.name, center: d.center, size: d.size, color: d.color, root: w.obj, mat: vis.mat,
                badge, badgeDiscMat: disc.mat, badgeText: bt, discBase: disc.obj.getTransform().getLocalScale(),
            };
            this.lands.push(land);
            w.it.onHoverEnter.add(() => this.onLandHover(i, true));
            w.it.onHoverExit.add(() => this.onLandHover(i, false));
            w.it.onTriggerEnd.add(() => this.onLandPinch(i));
        });

        this.decorate(board);

        // The seven historical bridges. a/b = land indices (0 Kneiphof, 1 North, 2 South, 3 Lomse)
        const defs = [
            { a: 0, b: 1, pos: new vec3(-9, BRIDGE_Y, -6), alongZ: true },
            { a: 0, b: 1, pos: new vec3(-3, BRIDGE_Y, -6), alongZ: true },
            { a: 0, b: 2, pos: new vec3(-9, BRIDGE_Y, 6), alongZ: true },
            { a: 0, b: 2, pos: new vec3(-3, BRIDGE_Y, 6), alongZ: true },
            { a: 0, b: 3, pos: new vec3(4, BRIDGE_Y, 0), alongZ: false },
            { a: 1, b: 3, pos: new vec3(15, BRIDGE_Y, -6), alongZ: true },
            { a: 2, b: 3, pos: new vec3(15, BRIDGE_Y, 6), alongZ: true },
        ];
        defs.forEach((d) => this.addBridge(d.a, d.b, d.pos, d.alongZ, false));

        // Walker: a small coral pawn
        this.walker = global.scene.createSceneObject("Walker");
        this.walker.setParent(board);
        this.block(this.walker, "Body", CYL, new vec3(0, 1.3, 0), new vec3(1.8, 2.6, 1.8), C.coral);
        this.block(this.walker, "Head", SPH, new vec3(0, 3.4, 0), new vec3(2.0, 2.0, 2.0), C.coral);
        this.walker.enabled = false;

        // Grab bar: move the whole city onto your real table.
        const handle = this.wrapper(board, "MoveHandle", new vec3(0, 0.6, 21.2), new vec3(20, 3, 4));
        this.block(handle.obj, "Bar", BOX, vec3.zero(), new vec3(16, 1.2, 2.2), C.soft, true);
        const ht = this.text(handle.obj, "Hint", new vec3(0, 0.7, 0), 34, C.button, 16, 2.2);
        ht.getSceneObject().getTransform().setLocalRotation(quat.fromEulerAngles(-Math.PI / 2, 0, 0));
        ht.text = "grab to move";
        const man = handle.obj.createComponent(InteractableManipulation.getTypeName()) as InteractableManipulation;
        man.setManipulateRoot(board.getTransform());
        man.setCanRotate(false);
        man.setCanScale(false);
    }

    private decorate(board: SceneObject) {
        // Little houses and trees so it reads as a city, not a diagram (non-interactive).
        const house = (x: number, z: number, w: number, h: number) => {
            this.block(board, "House", BOX, new vec3(x, LAND_TOP + h / 2, z), new vec3(w, h, w * 0.8), C.house);
            this.block(board, "Roof", PYR, new vec3(x, LAND_TOP + h + 0.9, z), new vec3(w * 1.05, 1.8, w * 0.85), C.roof);
        };
        const tree = (x: number, z: number) => {
            this.block(board, "Trunk", CYL, new vec3(x, LAND_TOP + 0.7, z), new vec3(0.5, 1.4, 0.5), C.trunk);
            this.block(board, "Leaves", SPH, new vec3(x, LAND_TOP + 2.2, z), new vec3(2.2, 2.2, 2.2), C.leaf);
        };
        house(-21, -14.5, 3, 2.4); house(-16, -15, 2.6, 2); house(7, -15, 3, 2.6); house(22, -14.5, 2.6, 2.2);
        house(-20, 14.8, 2.8, 2.2); house(5, 15.2, 3, 2.4); house(22, 14.6, 2.6, 2);
        tree(-12, -15.5); tree(0, -15.8); tree(12, -15.2); tree(-12, 15.6); tree(14, 15.4); tree(-24, 11);
        // Cathedral on Kneiphof
        this.block(board, "Cathedral", BOX, new vec3(-7.5, LAND_TOP + 1.6, 0.5), new vec3(4.5, 3.2, 2.6), C.house);
        this.block(board, "Spire", PYR, new vec3(-9.2, LAND_TOP + 4.6, 0.5), new vec3(1.6, 2.8, 1.6), C.roof);
        tree(19, 1.5); tree(12.5, -1.8);
    }

    private addBridge(a: number, b: number, pos: vec3, alongZ: boolean, extra: boolean): Bridge {
        const board = this.boardRoot;
        const len = 5.6;
        const colSize = alongZ ? new vec3(4.6, 2.6, 5.0) : new vec3(5.0, 2.6, 4.6);
        const w = this.wrapper(board, extra ? "Bridge_8" : "Bridge_" + (this.bridges.length + 1), pos, colSize);
        const plankSize = alongZ ? new vec3(3, 0.7, len) : new vec3(len, 0.7, 3);
        const plank = this.block(w.obj, "Plank", BOX, vec3.zero(), plankSize, extra ? C.gold : C.wood);
        const railSize = alongZ ? new vec3(0.35, 0.9, len) : new vec3(len, 0.9, 0.35);
        const off = alongZ ? new vec3(1.5, 0.75, 0) : new vec3(0, 0.75, 1.5);
        const r1 = this.block(w.obj, "Rail", BOX, off, railSize, extra ? C.gold : C.wood);
        const r2 = this.block(w.obj, "Rail", BOX, off.mult(new vec3(-1, 1, -1)), railSize, extra ? C.gold : C.wood);
        const ot = this.text(w.obj, "Order", new vec3(0, 2.6, 0), 44, C.white, 4, 3);
        const br: Bridge = {
            a, b, pos, alongZ, root: w.obj, plankMat: plank.mat, railMats: [r1.mat, r2.mat], orderText: ot,
            crossed: false, active: true, hovered: false,
        };
        const idx = this.bridges.length;
        this.bridges.push(br);
        w.it.onHoverEnter.add(() => { br.hovered = true; this.paintBridge(br); });
        w.it.onHoverExit.add(() => { br.hovered = false; this.paintBridge(br); });
        w.it.onTriggerEnd.add(() => this.onBridgePinch(idx));
        return br;
    }

    private buildUi() {
        const board = this.boardRoot;
        // Caption floats just above the far edge of the city, where the eyes already are.
        const capRoot = global.scene.createSceneObject("Caption");
        capRoot.setParent(board);
        capRoot.getTransform().setLocalPosition(new vec3(0, 16, -17));
        this.caption = this.text(capRoot, "Title", new vec3(0, 4.5, 0), 120, C.white, 60, 6);
        this.subCaption = this.text(capRoot, "Body", new vec3(0, -2.5, 0), 72, C.soft, 60, 10);

        // Button row: in front of the board, tilted up toward the user, within easy reach.
        this.buttonRow = global.scene.createSceneObject("Buttons");
        this.buttonRow.setParent(board);
        this.buttonRow.getTransform().setLocalPosition(new vec3(0, 4, 25.5));
        this.buttonRow.getTransform().setLocalRotation(quat.fromEulerAngles(-50 * MathUtils.DegToRad, 0, 0));
    }

    private setButtons(defs: { label: string; onPress: () => void; accent?: boolean }[]) {
        this.buttons.forEach((b) => b.root.destroy());
        this.buttons = [];
        const w = 13, gap = 2;
        const total = defs.length * w + (defs.length - 1) * gap;
        defs.forEach((d, i) => {
            const x = -total / 2 + w / 2 + i * (w + gap);
            const wr = this.wrapper(this.buttonRow, "Button_" + d.label, new vec3(x, 0, 0), new vec3(w, 4.4, 2));
            const face = this.block(wr.obj, "Face", BOX, vec3.zero(), new vec3(w, 4.2, 0.8), d.accent ? C.coral : C.button, true);
            const lbl = this.text(wr.obj, "Label", new vec3(0, 0, 0.6), 64, C.white, w, 4);
            lbl.text = d.label;
            const btn: UiButton = { root: wr.obj, mat: face.mat, label: lbl, onPress: d.onPress };
            const base = d.accent ? C.coral : C.button;
            wr.it.onHoverEnter.add(() => { face.mat.mainPass.baseColor = d.accent ? new vec4(1, 0.6, 0.5, 1) : C.buttonHover; });
            wr.it.onHoverExit.add(() => { face.mat.mainPass.baseColor = base; });
            wr.it.onTriggerEnd.add(() => {
                this.play("tap");
                this.pop(wr.obj, 0.9);
                d.onPress();
            });
            // appear
            wr.obj.getTransform().setLocalScale(new vec3(0.01, 0.01, 0.01));
            this.tween(0.25 + i * 0.05, (p) => {
                const s = this.easeOutBack(p);
                wr.obj.getTransform().setLocalScale(new vec3(s, s, s));
            });
            this.buttons.push(btn);
        });
    }

    // ------------------------------------------------------------------ flow

    private placeBoardAndIntro() {
        const cam = this.cameraObject.getTransform();
        const p = cam.getWorldPosition();
        let dir = cam.back; // camera looks along its -Z
        dir = new vec3(dir.x, 0, dir.z);
        if (dir.length < 1e-3) dir = new vec3(0, 0, -1);
        dir = dir.normalize();
        const pos = p.add(dir.uniformScale(this.boardDistanceCm)).add(new vec3(0, -this.boardDropCm, 0));
        const tr = this.boardRoot.getTransform();
        tr.setWorldPosition(pos);
        tr.setWorldRotation(quat.lookAt(dir.uniformScale(-1), vec3.up()));
        // Grow in
        tr.setLocalScale(new vec3(0.01, 0.01, 0.01));
        this.tween(0.9, (k) => {
            const s = this.easeOutBack(k) * this.boardScale;
            tr.setLocalScale(new vec3(s, s, s));
        });
        const water = this.audio["water"];
        if (water) water.play(-1);
        print("EulersTable: board placed at " + pos.toString());
        this.startLevel(0);
    }

    private startLevel(level: number) {
        this.level = level;
        this.stuckCount = 0;
        this.path = [];
        // reset bridges
        this.bridges.forEach((b, i) => {
            b.crossed = false;
            b.active = level === 0 ? [0, 2, 4, 5].indexOf(i) >= 0 : true;
            b.root.enabled = b.active;
            b.orderText.text = "";
            this.paintBridge(b);
        });
        this.walker.enabled = false;
        this.walkerLand = -1;
        this.lands.forEach((l) => (l.badge.enabled = false));

        if (level === 0) {
            this.setCaption("1 · Warm-up", "Cross every bridge exactly once.\nPinch a land to start there.");
            this.phase = "chooseStart";
            this.setButtons([{ label: "Restart", onPress: () => this.startLevel(0) }]);
        } else if (level === 1) {
            this.setCaption("2 · Königsberg, 1736", "The real seven bridges. Same rule:\ncross every bridge exactly once.");
            this.phase = "chooseStart";
            this.setButtons([{ label: "Restart", onPress: () => this.startLevel(1) }]);
        } else {
            this.setCaption("3 · Build the 8th bridge", "Grab the golden bridge and drop it\non one of the glowing gaps.");
            this.showBadges(false);
            this.spawnSpare();
            this.phase = "build";
            this.setButtons([{ label: "Restart", onPress: () => this.startLevel(2) }]);
        }
        print("EulersTable: level " + (level + 1) + " started");
    }

    private onLandHover(i: number, on: boolean) {
        const l = this.lands[i];
        const bright = on && this.phase === "chooseStart";
        l.mat.mainPass.baseColor = bright ? new vec4(Math.min(1, l.color.x + 0.25), Math.min(1, l.color.y + 0.15), Math.min(1, l.color.z + 0.25), 1) : l.color;
    }

    private onLandPinch(i: number) {
        if (this.phase === "chooseStart") {
            this.play("tap");
            this.walkerLand = i;
            this.walkerPos = this.spotOn(i);
            this.walker.enabled = true;
            const tr = this.walker.getTransform();
            tr.setLocalPosition(this.walkerPos);
            this.tween(0.35, (p) => {
                const s = this.easeOutBack(p);
                tr.setLocalScale(new vec3(s, s, s));
            });
            this.onLandHover(i, false);
            this.phase = "walking";
            this.setCaption(this.caption.text, "You start on " + this.lands[i].name + ".\nPinch a bridge next to you to cross it.");
            print("EulersTable: start on " + this.lands[i].name);
        } else if (this.phase === "walking") {
            this.flash("Pinch a bridge next to the walker.");
            this.play("nope");
            this.pop(this.walker, 1.25);
        }
    }

    private spotOn(i: number): vec3 {
        const c = this.lands[i].center;
        // Banks are wide: stand near the middle-ish of the bank, close to its bridges.
        if (i === 1) return new vec3(-6, WALKER_Y, -11);
        if (i === 2) return new vec3(-6, WALKER_Y, 11);
        if (i === 0) return new vec3(-3.5, WALKER_Y, -1.5);
        return new vec3(c.x - 2, WALKER_Y, c.z);
    }

    private endToward(br: Bridge, land: number): vec3 {
        const c = this.lands[land].center;
        const reach = 4.2;
        if (br.alongZ) {
            const s = c.z < br.pos.z ? -1 : 1;
            return new vec3(br.pos.x, WALKER_Y, br.pos.z + s * reach);
        }
        const s = c.x < br.pos.x ? -1 : 1;
        return new vec3(br.pos.x + s * reach, WALKER_Y, br.pos.z);
    }

    private onBridgePinch(i: number) {
        const br = this.bridges[i];
        if (!br || !br.active) return;
        if (this.phase === "chooseStart") {
            this.play("nope");
            this.flash("First pinch a land to choose where you start.");
            return;
        }
        if (this.phase !== "walking") return;
        if (br.crossed) {
            this.play("nope");
            this.pop(br.root, 1.1);
            this.flash("Already crossed — each bridge only once.");
            return;
        }
        if (br.a !== this.walkerLand && br.b !== this.walkerLand) {
            this.play("nope");
            this.pop(this.walker, 1.25);
            this.flash("That bridge doesn't touch " + this.lands[this.walkerLand].name + ".");
            return;
        }
        this.cross(i);
    }

    private cross(i: number) {
        const br = this.bridges[i];
        const from = this.walkerLand;
        const to = br.a === from ? br.b : br.a;
        const p0 = this.walkerPos;
        const p1 = this.endToward(br, from);
        const p2 = this.endToward(br, to);
        const p3 = p2; // stay at the far end of the bridge, on the new land
        this.phase = "animating";
        const tr = this.walker.getTransform();
        const lift = BRIDGE_Y + 0.35 - WALKER_Y;
        this.tween(0.25, (p) => tr.setLocalPosition(vec3.lerp(p0, p1, this.easeInOut(p))), () => {
            this.tween(0.55, (p) => {
                const q = vec3.lerp(p1, p2, this.easeInOut(p));
                const hop = Math.sin(p * Math.PI) * 1.6 + lift * Math.min(1, Math.sin(p * Math.PI) * 3);
                tr.setLocalPosition(new vec3(q.x, q.y + hop, q.z));
            }, () => {
                tr.setLocalPosition(p3);
                br.crossed = true;
                this.path.push(i);
                br.orderText.text = "" + this.path.length;
                this.paintBridge(br);
                this.pop(br.root, 1.12);
                const k = Math.min(this.path.length - 1, this.crossAudio.length - 1);
                const a = this.crossAudio[k];
                if (a.isPlaying()) a.stop(false);
                a.play(1);
                this.walkerLand = to;
                this.walkerPos = p3;
                print("EulersTable: crossed bridge " + (i + 1) + " to " + this.lands[to].name);
                this.afterCross();
            });
        });
    }

    private afterCross() {
        const remaining = this.bridges.filter((b) => b.active && !b.crossed);
        if (remaining.length === 0) {
            this.win();
            return;
        }
        const options = remaining.filter((b) => b.a === this.walkerLand || b.b === this.walkerLand);
        if (options.length === 0) {
            this.stuck(remaining.length);
            return;
        }
        this.phase = "walking";
        this.setCaption(this.caption.text, "On " + this.lands[this.walkerLand].name + ". " + remaining.length + (remaining.length === 1 ? " bridge" : " bridges") + " to go.");
    }

    private stuck(left: number) {
        this.phase = "stuck";
        this.stuckCount++;
        this.play("stuck");
        this.pop(this.walker, 1.3);
        const lvl = this.level;
        if (lvl === 1) {
            this.setCaption("Stuck — " + left + (left === 1 ? " bridge" : " bridges") + " out of reach.",
                this.stuckCount >= 2 ? "It isn't you. Want to see why?" : "Try a different start, or ask why.");
            this.setButtons([
                { label: "Try again", onPress: () => this.startLevel(1) },
                { label: "Why?", onPress: () => this.explain(), accent: true },
            ]);
            if (this.stuckCount >= 2) this.pulseButton(1);
        } else {
            this.setCaption("Stuck — " + left + (left === 1 ? " bridge" : " bridges") + " out of reach.",
                lvl === 2 ? "Hint: start on a coral land." : "Try starting somewhere else.");
            this.setButtons([{ label: "Try again", onPress: () => this.startLevel(lvl) }]);
            if (lvl === 2) this.afterSpareRestore();
        }
        print("EulersTable: stuck with " + left + " left");
    }

    private explain() {
        this.phase = "explain";
        this.play("reveal");
        this.showBadges(true);
        this.setCaption("Count the bridges on each land",
            "Walking through a land uses bridges in pairs: one in, one out.\nOnly the start and the end may be odd.\nAll four lands here are odd, so no walk can work.");
        this.setButtons([{ label: "Fix the city", onPress: () => this.startLevel(2), accent: true }]);
        print("EulersTable: explain shown");
    }

    private degrees(): number[] {
        const d = [0, 0, 0, 0];
        this.bridges.forEach((b) => {
            if (b.active) { d[b.a]++; d[b.b]++; }
        });
        return d;
    }

    private showBadges(stagger: boolean) {
        const d = this.degrees();
        this.lands.forEach((l, i) => {
            const odd = d[i] % 2 === 1;
            l.badgeText.text = "" + d[i];
            l.badgeDiscMat.mainPass.baseColor = odd ? C.coral : C.mint;
            const show = () => {
                l.badge.enabled = true;
                const tr = l.badge.getTransform();
                this.tween(0.35, (p) => {
                    const s = this.easeOutBack(p);
                    tr.setLocalScale(new vec3(s, s, s));
                });
            };
            if (stagger) {
                const e = this.createEvent("DelayedCallbackEvent") as DelayedCallbackEvent;
                e.bind(show);
                e.reset(0.15 + i * 0.18);
            } else {
                show();
            }
        });
    }

    // ----- level 3: build the 8th bridge

    private spawnSpare() {
        if (this.spare) { this.spare.destroy(); this.spare = null; }
        this.slots.forEach((s) => s.root.destroy());
        this.slots = [];
        // remove a previously placed 8th bridge
        if (this.bridges.length > 7) {
            const extra = this.bridges.pop()!;
            extra.root.destroy();
        }
        // Two glowing gaps; both join two odd lands, so either one fixes the city.
        const gaps = [
            { pos: new vec3(20, BRIDGE_Y, -6), a: 1, b: 3 },
            { pos: new vec3(20, BRIDGE_Y, 6), a: 2, b: 3 },
        ];
        gaps.forEach((g, i) => {
            const r = this.block(this.boardRoot, "Gap_" + (i + 1), BOX, g.pos, new vec3(3.2, 0.3, 5.6), C.ghost, true);
            this.slots.push({ pos: g.pos, root: r.obj, mat: r.mat, a: g.a, b: g.b });
        });
        // The spare bridge waits on the south bank, near the user.
        this.spareHome = new vec3(-17, LAND_TOP + 1.5, 13);
        const w = this.wrapper(this.boardRoot, "SpareBridge", this.spareHome, new vec3(5, 4, 7));
        this.block(w.obj, "Plank", BOX, vec3.zero(), new vec3(3, 0.7, 5.6), C.gold);
        this.block(w.obj, "Rail", BOX, new vec3(1.5, 0.75, 0), new vec3(0.35, 0.9, 5.6), C.gold);
        this.block(w.obj, "Rail", BOX, new vec3(-1.5, 0.75, 0), new vec3(0.35, 0.9, 5.6), C.gold);
        const tag = this.text(w.obj, "Tag", new vec3(0, 3, 0), 40, C.gold, 10, 3);
        tag.text = "grab me";
        const man = w.obj.createComponent(InteractableManipulation.getTypeName()) as InteractableManipulation;
        man.setCanRotate(false);
        man.setCanScale(false);
        man.onManipulationEnd.add(() => this.onSpareDropped(w.obj, man));
        w.it.onHoverEnter.add(() => this.pop(w.obj, 1.08));
        this.spare = w.obj;
    }

    private onSpareDropped(obj: SceneObject, man: InteractableManipulation) {
        const inv = this.boardRoot.getTransform().getInvertedWorldTransform();
        const local = inv.multiplyPoint(obj.getTransform().getWorldPosition());
        let best = -1, bestD = 1e9;
        this.slots.forEach((s, i) => {
            const dx = s.pos.x - local.x, dz = s.pos.z - local.z;
            const dd = Math.sqrt(dx * dx + dz * dz);
            if (dd < bestD) { bestD = dd; best = i; }
        });
        print("EulersTable: spare dropped at " + local.toString() + " nearest gap " + best + " d=" + bestD.toFixed(1));
        if (best < 0 || bestD > 7.5) {
            this.play("nope");
            this.flash("Drop it on one of the glowing gaps.");
            const tr = obj.getTransform();
            const fromW = tr.getWorldPosition();
            const toW = this.boardRoot.getTransform().getWorldTransform().multiplyPoint(this.spareHome);
            this.tween(0.4, (p) => tr.setWorldPosition(vec3.lerp(fromW, toW, this.easeInOut(p))));
            return;
        }
        const slot = this.slots[best];
        man.enabled = false;
        obj.destroy();
        this.spare = null;
        this.slots.forEach((s) => s.root.destroy());
        this.slots = [];
        const br = this.addBridge(slot.a, slot.b, slot.pos, true, true);
        this.pop(br.root, 1.2);
        this.play("place");
        this.showBadges(true);
        const d = this.degrees();
        const odd = d.filter((x) => x % 2 === 1).length;
        this.setCaption("Only " + odd + " odd lands left",
            "A walk exists now: start on a coral land,\nend on the other one. Pinch a land to start.");
        this.phase = "chooseStart";
        print("EulersTable: 8th bridge placed between " + this.lands[slot.a].name + " and " + this.lands[slot.b].name);
    }

    private afterSpareRestore() {
        // Level 3 retry keeps the placed 8th bridge: reset crossings only.
        this.setButtons([{
            label: "Try again", onPress: () => {
                this.bridges.forEach((b) => { b.crossed = false; b.orderText.text = ""; this.paintBridge(b); });
                this.path = [];
                this.walker.enabled = false;
                this.phase = "chooseStart";
                this.setCaption("3 · Build the 8th bridge", "Start on a coral land. Pinch a land to start.");
                this.setButtons([{ label: "Restart", onPress: () => this.startLevel(2) }]);
            },
        }]);
    }

    private win() {
        this.phase = "won";
        this.play("win");
        this.confetti();
        // replay the route: bridges flash in the order they were crossed
        this.path.forEach((bi, k) => {
            const e = this.createEvent("DelayedCallbackEvent") as DelayedCallbackEvent;
            e.bind(() => this.pop(this.bridges[bi].root, 1.25));
            e.reset(0.2 + k * 0.12);
        });
        if (this.level === 0) {
            this.setCaption("Solved!", "Every bridge, exactly once.\nNow try the real Königsberg.");
            this.setButtons([{ label: "Next", onPress: () => this.startLevel(1), accent: true }]);
        } else {
            this.setCaption("You fixed Königsberg!",
                "0 odd lands: a loop.  2 odd: a path.  4 or more: impossible.\nYou just used Euler's 1736 proof, the start of graph theory.");
            this.setButtons([
                { label: "Play again", onPress: () => this.startLevel(0) },
            ]);
        }
        print("EulersTable: level " + (this.level + 1) + " solved, path " + JSON.stringify(this.path));
    }

    private confetti() {
        const cols = [C.gold, C.coral, C.mint, C.water, C.white];
        for (let i = 0; i < 26; i++) {
            const b = this.block(this.boardRoot, "Confetti", i % 2 === 0 ? SPH : BOX, new vec3(this.walkerPos.x, 5, this.walkerPos.z), new vec3(0.9, 0.9, 0.9), cols[i % cols.length], true);
            const ang = (i / 26) * Math.PI * 2;
            const v = new vec3(Math.cos(ang) * (8 + (i % 5) * 3), 22 + (i % 7) * 3, Math.sin(ang) * (8 + (i % 3) * 4));
            const start = b.obj.getTransform().getLocalPosition();
            this.tween(1.4, (p) => {
                const t = p * 1.4;
                b.obj.getTransform().setLocalPosition(new vec3(start.x + v.x * t, start.y + v.y * t - 0.5 * 40 * t * t, start.z + v.z * t));
                b.obj.getTransform().setLocalRotation(quat.fromEulerAngles(t * 6, t * 4, 0));
            }, () => b.obj.destroy());
        }
    }

    // ------------------------------------------------------------------ feedback helpers

    private paintBridge(b: Bridge) {
        const col = b.crossed ? C.gold : b.hovered && this.phase === "walking" ? C.woodHover : C.wood;
        b.plankMat.mainPass.baseColor = col;
        b.railMats.forEach((m) => (m.mainPass.baseColor = col));
        const tr = b.root.getTransform();
        const y = b.hovered && !b.crossed && this.phase === "walking" ? b.pos.y + 0.5 : b.pos.y;
        tr.setLocalPosition(new vec3(b.pos.x, y, b.pos.z));
    }

    private setCaption(title: string, body: string) {
        this.caption.text = title;
        this.subCaption.text = body;
        const tr = this.subCaption.getSceneObject().getTransform();
        this.tween(0.25, (p) => {
            const s = 0.85 + 0.15 * this.easeOutBack(p);
            tr.setLocalScale(new vec3(s, s, s));
        });
    }

    private flash(msg: string) {
        const prev = this.subCaption.text;
        if (this.flashTimer) { this.flashTimer.enabled = false; }
        this.subCaption.text = msg;
        this.subCaption.textFill.color = C.gold;
        const e = this.createEvent("DelayedCallbackEvent") as DelayedCallbackEvent;
        e.bind(() => {
            if (this.subCaption.text === msg) this.subCaption.text = prev;
            this.subCaption.textFill.color = C.soft;
        });
        e.reset(1.8);
        this.flashTimer = e;
    }

    private pop(obj: SceneObject, amount: number) {
        const tr = obj.getTransform();
        const base = tr.getLocalScale();
        this.tween(0.28, (p) => {
            const k = 1 + (amount - 1) * Math.sin(p * Math.PI);
            tr.setLocalScale(base.uniformScale(k));
        }, () => tr.setLocalScale(base));
    }

    private pulseButton(i: number) {
        const b = this.buttons[i];
        if (!b) return;
        let n = 0;
        const go = () => {
            if (!b.root || isNull(b.root) || n++ > 4) return;
            this.pop(b.root, 1.15);
            const e = this.createEvent("DelayedCallbackEvent") as DelayedCallbackEvent;
            e.bind(go);
            e.reset(0.7);
        };
        go();
    }

    private tween(dur: number, fn: (p: number) => void, done?: () => void) {
        this.tweens.push({ t: 0, dur, fn, done });
    }

    private onUpdate() {
        const dt = getDeltaTime();
        const list = this.tweens;
        this.tweens = [];
        const keep: Tween[] = [];
        for (const tw of list) {
            tw.t += dt;
            const p = Math.min(1, tw.t / tw.dur);
            try { tw.fn(p); } catch (e) { print("EulersTable tween error: " + e); continue; }
            if (p >= 1) { if (tw.done) tw.done(); } else keep.push(tw);
        }
        this.tweens = keep.concat(this.tweens);

        // gentle pulse on odd badges and glowing gaps
        this.pulseT += dt;
        const s = 1 + 0.08 * Math.sin(this.pulseT * 5);
        if (this.lands.length) {
            const d = this.degrees();
            this.lands.forEach((l, i) => {
                if (l.badge.enabled && d[i] % 2 === 1) {
                    l.badge.getChild(0).getTransform().setLocalScale(l.discBase.uniformScale(s));
                }
            });
        }
        const glow = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(this.pulseT * 4));
        this.slots.forEach((g) => (g.mat.mainPass.baseColor = new vec4(C.ghost.x * glow, C.ghost.y * glow, C.ghost.z * glow, 1)));
    }

    private easeOutBack(p: number): number {
        const c1 = 1.70158, c3 = c1 + 1;
        return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
    }

    private easeInOut(p: number): number {
        return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    }
}
