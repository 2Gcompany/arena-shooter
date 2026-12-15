import { ARENA_HEIGHT, ARENA_WIDTH, PLAYER_RADIUS } from './types';
import type { GameState, Obstacle, Player, PlayerInput, Position } from './types';

const PLAYER_SPEED_PIXELS_PER_SECOND = 300;
const GRID_SPACING = 80;
const GRID_LINE_WIDTH = 1;
const BORDER_LINE_WIDTH = 4;
const BACKGROUND_COLOR = '#14161c';
const GRID_COLOR = '#222631';
const BORDER_COLOR = '#4a5166';
const OBSTACLE_COLOR = '#5b6377';
const FIRST_OBSTACLE_X = 400;
const SECOND_OBSTACLE_X = 760;
const UPPER_OBSTACLE_Y = 260;
const LOWER_OBSTACLE_Y = 420;
const OBSTACLE_WIDTH = 120;
const OBSTACLE_HEIGHT = 80;

export function initArena(gameState: GameState): void {
  gameState.obstacles = createObstacles();
  gameState.powerUps = [];
}

function createObstacles(): Obstacle[] {
  return [
    createObstacle('obstacle-upper-left', FIRST_OBSTACLE_X, UPPER_OBSTACLE_Y),
    createObstacle('obstacle-upper-right', SECOND_OBSTACLE_X, UPPER_OBSTACLE_Y),
    createObstacle('obstacle-lower-left', FIRST_OBSTACLE_X, LOWER_OBSTACLE_Y),
    createObstacle('obstacle-lower-right', SECOND_OBSTACLE_X, LOWER_OBSTACLE_Y),
  ];
}

function createObstacle(
  id: string,
  x: number,
  y: number,
): Obstacle {
  return { id, x, y, width: OBSTACLE_WIDTH, height: OBSTACLE_HEIGHT };
}

export function updateArena(gameState: GameState, deltaSeconds: number): void {
  for (const player of Object.values(gameState.players)) {
    movePlayer(player, deltaSeconds);
  }
}

export function renderArena(context: CanvasRenderingContext2D, gameState: GameState): void {
  context.fillStyle = BACKGROUND_COLOR;
  context.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  drawGrid(context);
  drawBorder(context);
  drawObstacles(context, gameState);
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

function getMovementDirection(input: PlayerInput): Position {
  const x = Number(input.right) - Number(input.left);
  const y = Number(input.down) - Number(input.up);
  const length = Math.hypot(x, y);
  if (length === 0) return { x: 0, y: 0 };
  return { x: x / length, y: y / length };
}

function movePlayer(player: Player, deltaSeconds: number): void {
  const direction = getMovementDirection(player.input);
  const distance = PLAYER_SPEED_PIXELS_PER_SECOND * deltaSeconds;
  player.x = clamp(player.x + direction.x * distance, PLAYER_RADIUS, ARENA_WIDTH - PLAYER_RADIUS);
  player.y = clamp(player.y + direction.y * distance, PLAYER_RADIUS, ARENA_HEIGHT - PLAYER_RADIUS);
}

function drawGrid(context: CanvasRenderingContext2D): void {
  context.strokeStyle = GRID_COLOR;
  context.lineWidth = GRID_LINE_WIDTH;
  context.beginPath();
  for (let x = 0; x <= ARENA_WIDTH; x += GRID_SPACING) {
    context.moveTo(x, 0);
    context.lineTo(x, ARENA_HEIGHT);
  }
  for (let y = 0; y <= ARENA_HEIGHT; y += GRID_SPACING) {
    context.moveTo(0, y);
    context.lineTo(ARENA_WIDTH, y);
  }
  context.stroke();
}

function drawBorder(context: CanvasRenderingContext2D): void {
  context.strokeStyle = BORDER_COLOR;
  context.lineWidth = BORDER_LINE_WIDTH;
  context.strokeRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
}

function drawObstacles(context: CanvasRenderingContext2D, gameState: GameState): void {
  context.fillStyle = OBSTACLE_COLOR;
  for (const obstacle of gameState.obstacles) {
    context.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
  }
}
