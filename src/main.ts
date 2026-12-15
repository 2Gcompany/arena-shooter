import './style.css';
import { initArena, renderArena, updateArena } from './arena';
import { initCombat, renderCombat, updateCombat } from './combat';
import { bindInputEvents, readLocalInput } from './input';
import { getLocalPlayerId, initNetwork, isHost, sendPlayerInput } from './network';
import { createInitialGameState } from './state';
import { ARENA_HEIGHT, ARENA_WIDTH } from './types';
import type { Player } from './types';

const MILLISECONDS_PER_SECOND = 1000;
const MAX_DELTA_SECONDS = 0.1;
const ASPECT_RATIO_PROPERTY = '--arena-aspect-ratio';

const gameState = createInitialGameState();
const canvas = getCanvasElement();
const context = getCanvasContext();
let previousTimestamp = 0;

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

function startMatchModules(): void {
  initArena(gameState);
  initCombat(gameState);
}

function isMatchActive(): boolean {
  return gameState.phase === 'PLAYING';
}

function getLocalPlayer(): Player | null {
  const localPlayerId = getLocalPlayerId();
  if (localPlayerId === null || !Object.hasOwn(gameState.players, localPlayerId)) return null;
  return gameState.players[localPlayerId];
}

function sendLocalInput(): void {
  sendPlayerInput(readLocalInput(getLocalPlayer()));
}

function runMatchFrame(deltaSeconds: number): void {
  sendLocalInput();
  if (isHost()) {
    updateArena(gameState, deltaSeconds);
    updateCombat(gameState, deltaSeconds);
  }
  renderArena(context, gameState);
  renderCombat(context, gameState);
}

function runFrame(timestamp: number): void {
  const deltaSeconds = Math.min((timestamp - previousTimestamp) / MILLISECONDS_PER_SECOND, MAX_DELTA_SECONDS);
  previousTimestamp = timestamp;
  requestAnimationFrame(runFrame);
  if (!isMatchActive()) return;
  runMatchFrame(deltaSeconds);
}

function startApplication(): void {
  canvas.width = ARENA_WIDTH;
  canvas.height = ARENA_HEIGHT;
  canvas.style.setProperty(ASPECT_RATIO_PROPERTY, String(ARENA_WIDTH / ARENA_HEIGHT));
  initNetwork(gameState, startMatchModules);
  bindInputEvents(canvas, isMatchActive, sendLocalInput);
  requestAnimationFrame(runFrame);
}

startApplication();
