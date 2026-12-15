import { ARENA_HEIGHT, ARENA_WIDTH, PLAYER_RADIUS } from './types';
import type { GameState, Obstacle, Player, PlayerInput, Position } from './types';

const PLAYER_SPEED_PIXELS_PER_SECOND = 300;
const BORDER_LINE_WIDTH = 6;
const BACKGROUND_COLOR = '#2a4f8f';
const BORDER_COLOR = '#f4d35e';
const OBSTACLE_FILL_COLOR = '#f2a65acc';
const OBSTACLE_STROKE_COLOR = '#6b3a1e';
const OBSTACLE_DETAIL_COLOR = '#ffd59e';
const OBSTACLE_LINE_WIDTH = 3;
const OBSTACLE_RADIUS = 8;
const OBSTACLE_DETAIL_INSET = 6;
const BACKGROUND_IMAGE_PATH = '/arena-background.png';
const BACKGROUND_IMAGE_X = 276;
const BACKGROUND_IMAGE_Y = 0;
const BACKGROUND_IMAGE_WIDTH = 728;
const BACKGROUND_IMAGE_HEIGHT = 720;
const PLAY_AREA_MIN_X = BACKGROUND_IMAGE_X + PLAYER_RADIUS;
const PLAY_AREA_MAX_X = BACKGROUND_IMAGE_X + BACKGROUND_IMAGE_WIDTH - PLAYER_RADIUS;
const PLAY_AREA_MIN_Y = BACKGROUND_IMAGE_Y + PLAYER_RADIUS;
const PLAY_AREA_MAX_Y = BACKGROUND_IMAGE_Y + BACKGROUND_IMAGE_HEIGHT - PLAYER_RADIUS;
const LEFT_DESK_X = 360;
const LEFT_DESK_Y = 300;
const RIGHT_DESK_X = 840;
const RIGHT_DESK_Y = 300;
const TOP_DESK_X = 520;
const TOP_DESK_Y = 150;
const BOTTOM_DESK_X = 700;
const BOTTOM_DESK_Y = 500;
const OBSTACLE_WIDTH = 72;
const OBSTACLE_HEIGHT = 48;

let backgroundImage: HTMLImageElement | null = null;

export function initArena(gameState: GameState): void {
  gameState.obstacles = createObstacles();
  gameState.powerUps = [];
  ensureBackgroundImage();
  clampPlayersToPlayArea(gameState);
}

function clampPlayersToPlayArea(gameState: GameState): void {
  for (const player of Object.values(gameState.players)) {
    player.x = clamp(player.x, PLAY_AREA_MIN_X, PLAY_AREA_MAX_X);
    player.y = clamp(player.y, PLAY_AREA_MIN_Y, PLAY_AREA_MAX_Y);
  }
}

function ensureBackgroundImage(): void {
  if (backgroundImage !== null) return;
  const image = new Image();
  image.src = BACKGROUND_IMAGE_PATH;
  backgroundImage = image;
}

function createObstacles(): Obstacle[] {
  return [
    createObstacle('obstacle-left-desk', LEFT_DESK_X, LEFT_DESK_Y),
    createObstacle('obstacle-right-desk', RIGHT_DESK_X, RIGHT_DESK_Y),
    createObstacle('obstacle-top-desk', TOP_DESK_X, TOP_DESK_Y),
    createObstacle('obstacle-bottom-desk', BOTTOM_DESK_X, BOTTOM_DESK_Y),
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
    movePlayer(player, deltaSeconds, gameState.obstacles);
  }
}

export function renderArena(context: CanvasRenderingContext2D, gameState: GameState): void {
  context.fillStyle = BACKGROUND_COLOR;
  context.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  drawBackgroundImage(context);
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

function movePlayer(player: Player, deltaSeconds: number, obstacles: Obstacle[]): void {
  const direction = getMovementDirection(player.input);
  const distance = PLAYER_SPEED_PIXELS_PER_SECOND * deltaSeconds;
  const nextX = clamp(player.x + direction.x * distance, PLAY_AREA_MIN_X, PLAY_AREA_MAX_X);
  const nextY = clamp(player.y + direction.y * distance, PLAY_AREA_MIN_Y, PLAY_AREA_MAX_Y);
  if (!collidesWithObstacles(nextX, nextY, obstacles)) {
    player.x = nextX;
    player.y = nextY;
    return;
  }
  if (!collidesWithObstacles(nextX, player.y, obstacles)) player.x = nextX;
  if (!collidesWithObstacles(player.x, nextY, obstacles)) player.y = nextY;
}

function drawBackgroundImage(context: CanvasRenderingContext2D): void {
  if (backgroundImage === null || !backgroundImage.complete) return;
  if (backgroundImage.naturalWidth === 0) return;
  context.drawImage(
    backgroundImage,
    BACKGROUND_IMAGE_X,
    BACKGROUND_IMAGE_Y,
    BACKGROUND_IMAGE_WIDTH,
    BACKGROUND_IMAGE_HEIGHT,
  );
}

function drawBorder(context: CanvasRenderingContext2D): void {
  context.strokeStyle = BORDER_COLOR;
  context.lineWidth = BORDER_LINE_WIDTH;
  context.strokeRect(
    BACKGROUND_IMAGE_X,
    BACKGROUND_IMAGE_Y,
    BACKGROUND_IMAGE_WIDTH,
    BACKGROUND_IMAGE_HEIGHT,
  );
}

function drawObstacles(context: CanvasRenderingContext2D, gameState: GameState): void {
  for (const obstacle of gameState.obstacles) {
    drawObstacle(context, obstacle);
  }
}

function drawObstacle(context: CanvasRenderingContext2D, obstacle: Obstacle): void {
  context.fillStyle = OBSTACLE_FILL_COLOR;
  context.strokeStyle = OBSTACLE_STROKE_COLOR;
  context.lineWidth = OBSTACLE_LINE_WIDTH;
  drawRoundedRect(context, obstacle.x, obstacle.y, obstacle.width, obstacle.height, OBSTACLE_RADIUS);
  context.fill();
  context.stroke();
  drawObstacleDetail(context, obstacle);
}

function drawObstacleDetail(context: CanvasRenderingContext2D, obstacle: Obstacle): void {
  context.strokeStyle = OBSTACLE_DETAIL_COLOR;
  context.lineWidth = 2;
  drawRoundedRect(
    context,
    obstacle.x + OBSTACLE_DETAIL_INSET,
    obstacle.y + OBSTACLE_DETAIL_INSET,
    obstacle.width - OBSTACLE_DETAIL_INSET * 2,
    obstacle.height - OBSTACLE_DETAIL_INSET * 2,
    OBSTACLE_RADIUS / 2,
  );
  context.stroke();
}

function drawRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function collidesWithObstacles(x: number, y: number, obstacles: Obstacle[]): boolean {
  for (const obstacle of obstacles) {
    if (circleHitsObstacle(x, y, obstacle)) return true;
  }
  return false;
}

function circleHitsObstacle(x: number, y: number, obstacle: Obstacle): boolean {
  const closestX = clamp(x, obstacle.x, obstacle.x + obstacle.width);
  const closestY = clamp(y, obstacle.y, obstacle.y + obstacle.height);
  const distanceX = x - closestX;
  const distanceY = y - closestY;
  return distanceX * distanceX + distanceY * distanceY < PLAYER_RADIUS * PLAYER_RADIUS;
}
