import './style.css';
import { initArena, renderArena, updateArena } from './arena';
import { initCombat, renderCombat, updateCombat } from './combat';
import { bindInputEvents, readLocalInput } from './input';
import { createInitialGameState, createPlayer } from './state';
import { ARENA_HEIGHT, ARENA_WIDTH, PLAYER_SPAWN_POINTS } from './types';
import type { GameState, Player } from './types';

const MILLISECONDS_PER_SECOND = 1000;
const MAX_DELTA_SECONDS = 0.1;
const ASPECT_RATIO_PROPERTY = '--arena-aspect-ratio';
const FULL_CIRCLE_RADIANS = Math.PI * 2;
const PATROL_LEG_SECONDS = 2;
const SHOOTER_ROTATION_RADIANS_PER_SECOND = 1;

const LOCAL_PLAYER_ID = 'local';
const LOCAL_PLAYER_NAME = 'Tu';
const LOCAL_PLAYER_COLOR = '#ff5252';
const LOCAL_SPAWN_INDEX = 0;
const STILL_DUMMY_NAME = 'Fermo';
const STILL_DUMMY_COLOR = '#448aff';
const STILL_SPAWN_INDEX = 1;
const PATROL_DUMMY_NAME = 'Mobile';
const PATROL_DUMMY_COLOR = '#69f0ae';
const PATROL_SPAWN_INDEX = 3;
const SHOOTER_DUMMY_NAME = 'Tiratore';
const SHOOTER_DUMMY_COLOR = '#ffd740';
const SHOOTER_SPAWN_INDEX = 5;
const STILL_DUMMY_ID = 'dummy-still';
const PATROL_DUMMY_ID = 'dummy-patrol';
const SHOOTER_DUMMY_ID = 'dummy-shooter';

const gameState = createSandboxState();
const canvas = getCanvasElement();
const context = getCanvasContext();
let previousTimestamp = 0;
let elapsedSeconds = 0;

function getCanvasElement(): HTMLCanvasElement {
  const element = document.getElementById('gameCanvas');
  if (!(element instanceof HTMLCanvasElement)) throw new Error('Canvas gameCanvas not found');
  return element;
}

function getCanvasContext(): CanvasRenderingContext2D {
  const canvasContext = canvas.getContext('2d');
  if (!canvasContext) throw new Error('Canvas 2D context not available');
  return canvasContext;
}

function createShooterDummy(): Player {
  const shooter = createPlayer(SHOOTER_DUMMY_ID, SHOOTER_DUMMY_NAME, SHOOTER_DUMMY_COLOR, PLAYER_SPAWN_POINTS[SHOOTER_SPAWN_INDEX]);
  shooter.input.isShooting = true;
  return shooter;
}

function createSandboxState(): GameState {
  const state = createInitialGameState();
  const players = [
    createPlayer(LOCAL_PLAYER_ID, LOCAL_PLAYER_NAME, LOCAL_PLAYER_COLOR, PLAYER_SPAWN_POINTS[LOCAL_SPAWN_INDEX]),
    createPlayer(STILL_DUMMY_ID, STILL_DUMMY_NAME, STILL_DUMMY_COLOR, PLAYER_SPAWN_POINTS[STILL_SPAWN_INDEX]),
    createPlayer(PATROL_DUMMY_ID, PATROL_DUMMY_NAME, PATROL_DUMMY_COLOR, PLAYER_SPAWN_POINTS[PATROL_SPAWN_INDEX]),
    createShooterDummy(),
  ];
  for (const player of players) state.players[player.id] = player;
  state.phase = 'PLAYING';
  return state;
}

function applyLocalInput(): void {
  const localPlayer = gameState.players[LOCAL_PLAYER_ID];
  localPlayer.input = { ...readLocalInput(localPlayer) };
}

function applyDummyInputs(): void {
  const isWalkingRight = Math.floor(elapsedSeconds / PATROL_LEG_SECONDS) % 2 === 0;
  const patrolInput = gameState.players[PATROL_DUMMY_ID].input;
  patrolInput.right = isWalkingRight;
  patrolInput.left = !isWalkingRight;
  const shooterInput = gameState.players[SHOOTER_DUMMY_ID].input;
  shooterInput.aimAngle = (elapsedSeconds * SHOOTER_ROTATION_RADIANS_PER_SECOND) % FULL_CIRCLE_RADIANS;
}

function runFrame(timestamp: number): void {
  const deltaSeconds = Math.min((timestamp - previousTimestamp) / MILLISECONDS_PER_SECOND, MAX_DELTA_SECONDS);
  previousTimestamp = timestamp;
  elapsedSeconds += deltaSeconds;
  requestAnimationFrame(runFrame);
  applyLocalInput();
  applyDummyInputs();
  updateArena(gameState, deltaSeconds);
  updateCombat(gameState, deltaSeconds);
  renderArena(context, gameState);
  renderCombat(context, gameState);
}

function isMatchActive(): boolean {
  return true;
}

function startSandbox(): void {
  canvas.width = ARENA_WIDTH;
  canvas.height = ARENA_HEIGHT;
  canvas.style.setProperty(ASPECT_RATIO_PROPERTY, String(ARENA_WIDTH / ARENA_HEIGHT));
  initArena(gameState);
  initCombat(gameState);
  bindInputEvents(canvas, isMatchActive, applyLocalInput);
  requestAnimationFrame(runFrame);
}

startSandbox();
