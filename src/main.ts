import * as THREE from 'three';
import Stats from 'stats.js';
import GUI from 'lil-gui';
import { Game } from './game/Game';
import { World } from './game/World';
import { CameraManager } from './camera/CameraManager';
import { InputManager } from './controls/InputManager';
import { PlacementSystem } from './controls/PlacementSystem';
import { HUD } from './ui/HUD';
import { Minimap } from './ui/Minimap';
import { EventLog } from './ui/EventLog';
import { StatsScreen } from './ui/StatsScreen';
import { SoundManager } from './audio/SoundManager';
import { GameConfig } from './config/GameConfig';
import { macroToSub } from './utils/units';

// --- Renderer ---
const app = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
app.insertBefore(renderer.domElement, app.firstChild);

// --- Scene ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a0a);
scene.add(new THREE.AmbientLight(0xffffff, 0.6));
scene.add(new THREE.DirectionalLight(0xffffff, 0.4));

// --- Dimensions ---
const gridSizeSub = macroToSub(GameConfig.gridSizeMacro);

// --- Camera Manager ---
const cameraManager = new CameraManager(
  window.innerWidth / window.innerHeight,
  gridSizeSub * 3,
  gridSizeSub,
  renderer.domElement
);

// --- World ---
const world = new World(scene);

// --- Game ---
const game = new Game(scene);

// Frame camera on entities at start
cameraManager.frameEntities(game.killer.position, game.target.position);

// --- Subsystems ---
const input = new InputManager();
const placement = new PlacementSystem();
const hud = new HUD();
const minimap = new Minimap();
const eventLog = new EventLog();
const statsScreen = new StatsScreen();
const sound = new SoundManager();

// Wire placement reject feedback
placement.rejectCallback = () => sound.reject();
placement.rejectMsgCallback = (msg) => eventLog.add(msg);

// --- FPS counter ---
const stats = new Stats();
stats.showPanel(0);
stats.dom.style.position = 'absolute';
stats.dom.style.top = '0';
stats.dom.style.right = '0';
stats.dom.style.left = 'auto';
app.appendChild(stats.dom);

// --- lil-gui ---
const gui = new GUI({ title: 'CatchMe Config' });
gui.close();

const gameFolder = gui.addFolder('Game');
gameFolder.add(GameConfig, 'gridSizeMacro', 20, 500, 10).name('Grid Size (macro)');
gameFolder.add(GameConfig, 'killerBaseSpeed', 1, 50, 1).name('Killer Speed (sb/s)');
gameFolder.add(GameConfig, 'killerSpeedVariance', 0, 0.5, 0.05).name('Speed Variance %');
gameFolder.add(GameConfig, 'killerDetectionRadius', 1, 20, 1).name('Detection (macro)');

const interceptorFolder = gui.addFolder('Interceptors');
interceptorFolder.add(GameConfig, 'interceptorSpeedRatio', 0.5, 2.0, 0.1).name('Speed Ratio');
interceptorFolder.add(GameConfig, 'interceptorNavConstant', 1, 10, 0.5).name('Nav Constant');
interceptorFolder.add(GameConfig, 'minPlacementDistance', 5, 50, 1).name('Min Placement (macro)');
interceptorFolder.add(GameConfig, 'hitRadius', 0.1, 5.0, 0.1).name('Hit Radius (sb)');

const evasionFolder = gui.addFolder('Evasion');
evasionFolder.add(GameConfig, 'evasionMinDodge', 10, 200, 5).name('Min Dodge (sb)');
evasionFolder.add(GameConfig, 'evasionMaxDodge', 50, 500, 10).name('Max Dodge (sb)');

const displayFolder = gui.addFolder('Display');
displayFolder.add(GameConfig, 'showSubGrid').name('Sub-Grid Lines');

// --- DOM Elements ---
const setupOverlay = document.getElementById('setup-overlay')!;

// --- Wire game callbacks ---
function wireCallbacks() {
  game.onEvent = (msg) => eventLog.add(msg);
  game.onStateChange = (state) => {
    if (state === 'playing') {
      setupOverlay.style.display = 'none';
      hud.show();
      cameraManager.setMode('follow');
      sound.launch();
    } else if (state === 'ended') {
      setTimeout(() => statsScreen.show(game), 2000);
    } else if (state === 'setup') {
      setupOverlay.style.display = 'block';
      hud.hide();
      statsScreen.hide();
      eventLog.clear();
      cameraManager.setMode('orbit');
      cameraManager.frameEntities(game.killer.position, game.target.position);
    }
  };
  game.onExplosion = () => sound.explosion();
  game.onImpact = () => sound.impact();
  game.onEvasion = () => sound.evasion();
  game.onAlert = () => sound.alert();
}
wireCallbacks();

// --- Camera hotkeys ---
input.onKey('1', () => cameraManager.setMode('follow'));
input.onKey('2', () => cameraManager.setMode('orbit'));
input.onKey('3', () => cameraManager.setMode('topdown'));
input.onKey('4', () => cameraManager.setMode('side'));

// --- Launch ---
input.onKey('Enter', () => {
  if (game.state === 'setup') game.launch();
});

// --- Placement mode ---
function enterPlacement() {
  if (game.state === 'setup' || game.state === 'playing') {
    placement.startPlacement();
    eventLog.add('Placement mode: click to set position');
  }
}
input.onKey('i', enterPlacement);
input.onKey('I', enterPlacement);

// --- Pause ---
let paused = false;
input.onKey(' ', () => {
  if (game.state === 'playing') {
    paused = !paused;
    eventLog.add(paused ? 'Game paused' : 'Game resumed');
  }
});

// --- Restart ---
function restartGame(newPos: boolean) {
  game.reset(newPos);
  wireCallbacks();
}

input.onKey('r', () => { if (game.state === 'ended') restartGame(true); });
input.onKey('R', () => { if (game.state === 'ended') restartGame(true); });

// --- Right-click context menu for interceptor placement ---
const placementMenu = document.getElementById('placement-menu')!;
const btnDeploy = document.getElementById('btn-deploy')!;
let pendingPlacementEvent: MouseEvent | null = null;

function hidePlacementMenu() {
  placementMenu.style.display = 'none';
  pendingPlacementEvent = null;
}

// Track right-button drag vs click
let rightDownPos = { x: 0, y: 0 };
const DRAG_THRESHOLD = 5; // pixels — anything beyond this is a pan drag

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button === 2) {
    rightDownPos = { x: e.clientX, y: e.clientY };
  }
});

renderer.domElement.addEventListener('contextmenu', (e) => {
  e.preventDefault(); // always suppress browser context menu

  // If the mouse moved, it was a pan drag — don't show placement menu
  const dx = e.clientX - rightDownPos.x;
  const dy = e.clientY - rightDownPos.y;
  if (Math.sqrt(dx * dx + dy * dy) > DRAG_THRESHOLD) return;

  if (game.state === 'ended') return;
  if (game.state !== 'setup' && game.state !== 'playing') return;

  // Position the menu at cursor
  pendingPlacementEvent = e;
  placementMenu.style.left = `${e.clientX}px`;
  placementMenu.style.top = `${e.clientY}px`;
  placementMenu.style.display = 'block';
});

btnDeploy.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!pendingPlacementEvent) { hidePlacementMenu(); return; }

  const interceptor = placement.handleClick(
    pendingPlacementEvent,
    cameraManager.activeCamera,
    scene,
    game.killer,
    game.interceptors,
    game.state,
    window.innerWidth,
    window.innerHeight,
    cameraManager.focusDistance
  );

  if (interceptor) {
    eventLog.add(`Interceptor #${interceptor.id} deployed`);
    sound.deploy();
  }

  hidePlacementMenu();
});

// Dismiss menu on left-click anywhere or Escape
window.addEventListener('click', () => hidePlacementMenu());
input.onKey('Escape', () => { hidePlacementMenu(); placement.cancel(scene); });

// --- End screen buttons ---
document.getElementById('btn-play-again')!.addEventListener('click', () => restartGame(false));
document.getElementById('btn-new-game')!.addEventListener('click', () => restartGame(true));
document.getElementById('btn-settings')!.addEventListener('click', () => {
  statsScreen.hide();
  gui.open();
});

// --- Render Loop ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  stats.begin();

  const dt = clock.getDelta();

  if (!paused) {
    game.update(dt);
    game.collisionSystem.updateExplosions(dt, scene);
  }

  // Camera update
  if (game.killer.alive) {
    cameraManager.update(dt, game.killer.position, game.killer.direction);
  } else {
    cameraManager.update(dt);
  }

  // World LOD — pass focus distance so grids fade based on zoom, not position
  const cam = cameraManager.activeCamera;
  const camPos = cam instanceof THREE.PerspectiveCamera ? cam.position : (cam as THREE.OrthographicCamera).position;
  world.update(camPos, cameraManager.focusDistance);

  // HUD + Minimap
  if (game.state === 'playing') {
    hud.update(game, cameraManager);
    minimap.render(game);
  }

  renderer.render(scene, cameraManager.activeCamera);
  stats.end();
}

animate();

// --- Resize ---
window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  cameraManager.resize(aspect);
  renderer.setSize(window.innerWidth, window.innerHeight);
});
