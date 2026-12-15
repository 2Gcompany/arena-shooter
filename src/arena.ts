import { ARENA_HEIGHT, ARENA_WIDTH, PLAYER_RADIUS, PLAYER_SPAWN_POINTS } from './types';
import type { GameState, Player, PlayerInput, Position, PowerUp, PowerUpType } from './types';

const PLAYER_SPEED_PIXELS_PER_SECOND = 300;
const GRID_SPACING = 80;
const GRID_LINE_WIDTH = 1;
const BORDER_LINE_WIDTH = 4;
const BACKGROUND_COLOR = '#14161c';
const GRID_COLOR = '#222631';
const BORDER_COLOR = '#4a5166';
const OBSTACLE_COLOR = '#5b6377';
const FULL_CIRCLE_RADIANS = Math.PI * 2;
const POWER_UP_RADIUS = 10;
const POWER_UP_MAX_COUNT = 4;
const POWER_UP_INITIAL_COUNT = 3;
const POWER_UP_SPAWN_INTERVAL_SECONDS = 10;
const POWER_UP_DURATION_SECONDS = 10;
const POWER_UP_SPEED_MULTIPLIER = 1.5;
const MAX_TRAIL_POINTS = 12;
const TRAIL_RADIUS = 6;
const TRAIL_COLOR = '#ffff00';
const POWER_UP_SPAWN_ATTEMPTS = 100;
const POWER_UP_SPAWN_MARGIN = 60;
const POWER_UP_FONT = '14px sans-serif';
const TIMER_TEXT_COLOR = '#ffffff';
const TIMER_POSITION_X = ARENA_WIDTH - 20;
const TIMER_POSITION_Y = 30;
const TIMER_LINE_HEIGHT = 22;
const POWER_UP_COLORS: Record<PowerUpType, string> = {
  SPEED: '#00ff00',
  SHIELD: '#0000ff',
  RAPID_FIRE: '#ff0000',
};

let powerUpSpawnTimerSeconds = 0;
let playerTrails: Map<string, Position[]> = new Map();

export function initArena(gameState: GameState): void {
  gameState.obstacles = [];
  gameState.powerUps = [];
  powerUpSpawnTimerSeconds = 0;
  playerTrails = new Map();
  for (let i = 0; i < POWER_UP_INITIAL_COUNT; i += 1) {
    spawnPowerUp(gameState);
  }
}

export function updateArena(gameState: GameState, deltaSeconds: number): void {
  powerUpSpawnTimerSeconds += deltaSeconds;
  if (powerUpSpawnTimerSeconds >= POWER_UP_SPAWN_INTERVAL_SECONDS) {
    powerUpSpawnTimerSeconds = 0;
    spawnPowerUp(gameState);
  }
  updatePowerUpDurations(gameState, deltaSeconds);
  collectPowerUps(gameState);
  if (gameState.powerUps.length === 0) {
    spawnPowerUp(gameState);
  }
  for (const player of Object.values(gameState.players)) {
    movePlayer(player, deltaSeconds);
    updatePlayerTrail(player);
  }
}

export function renderArena(context: CanvasRenderingContext2D, gameState: GameState): void {
  context.fillStyle = BACKGROUND_COLOR;
  context.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  drawGrid(context);
  drawBorder(context);
  drawObstacles(context, gameState);
  drawPlayerTrails(context, gameState);
  drawPowerUps(context, gameState);
  drawPowerUpTimers(context, gameState);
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

function getPlayerSpeed(player: Player): number {
  if (player.activePowerUp === 'SPEED') {
    return PLAYER_SPEED_PIXELS_PER_SECOND * POWER_UP_SPEED_MULTIPLIER;
  }
  return PLAYER_SPEED_PIXELS_PER_SECOND;
}

function movePlayer(player: Player, deltaSeconds: number): void {
  const direction = getMovementDirection(player.input);
  const distance = getPlayerSpeed(player) * deltaSeconds;
  player.x = clamp(player.x + direction.x * distance, PLAYER_RADIUS, ARENA_WIDTH - PLAYER_RADIUS);
  player.y = clamp(player.y + direction.y * distance, PLAYER_RADIUS, ARENA_HEIGHT - PLAYER_RADIUS);
}

function updatePlayerTrail(player: Player): void {
  if (player.activePowerUp === 'SPEED') {
    addTrailPoint(player.id, player.x, player.y);
  } else {
    playerTrails.delete(player.id);
  }
}

function addTrailPoint(playerId: string, x: number, y: number): void {
  let trail = playerTrails.get(playerId);
  if (trail === undefined) {
    trail = [];
    playerTrails.set(playerId, trail);
  }
  trail.push({ x, y });
  if (trail.length > MAX_TRAIL_POINTS) {
    trail.shift();
  }
}

function drawPlayerTrails(context: CanvasRenderingContext2D, gameState: GameState): void {
  context.fillStyle = TRAIL_COLOR;
  for (const player of Object.values(gameState.players)) {
    if (player.activePowerUp !== 'SPEED') continue;
    drawPlayerTrail(context, player);
  }
}

function drawPlayerTrail(context: CanvasRenderingContext2D, player: Player): void {
  const trail = playerTrails.get(player.id);
  if (trail === undefined || trail.length === 0) return;
  for (const point of trail) {
    drawTrailPoint(context, point);
  }
}

function drawTrailPoint(context: CanvasRenderingContext2D, point: Position): void {
  context.beginPath();
  context.arc(point.x, point.y, TRAIL_RADIUS, 0, FULL_CIRCLE_RADIANS);
  context.fill();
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

function drawPowerUps(context: CanvasRenderingContext2D, gameState: GameState): void {
  for (const powerUp of gameState.powerUps) {
    drawPowerUp(context, powerUp);
  }
}

function drawPowerUp(context: CanvasRenderingContext2D, powerUp: PowerUp): void {
  context.fillStyle = POWER_UP_COLORS[powerUp.type];
  context.beginPath();
  context.arc(powerUp.x, powerUp.y, powerUp.radius, 0, FULL_CIRCLE_RADIANS);
  context.fill();
  drawPowerUpSymbol(context, powerUp);
}

function drawPowerUpSymbol(context: CanvasRenderingContext2D, powerUp: PowerUp): void {
  context.save();
  context.translate(powerUp.x, powerUp.y);
  if (powerUp.type === 'SPEED') {
    drawSpeedSymbol(context);
  } else if (powerUp.type === 'SHIELD') {
    drawShieldSymbol(context);
  } else {
    drawRapidFireSymbol(context);
  }
  context.restore();
}

function drawSpeedSymbol(context: CanvasRenderingContext2D): void {
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (let layer = 0; layer < 3; layer += 1) {
    const alpha = 1 - layer * 0.35;
    context.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    context.lineWidth = 2 - layer * 0.5;
    const offsetX = layer * 3;
    drawFanRays(context, offsetX);
  }
}

function drawFanRays(context: CanvasRenderingContext2D, offsetX: number): void {
  context.beginPath();
  for (let i = 0; i <= 5; i += 1) {
    const angle = -Math.PI / 3 + (i * Math.PI) / 7.5;
    const x = Math.cos(angle) * POWER_UP_RADIUS * 0.7 + offsetX;
    const y = Math.sin(angle) * POWER_UP_RADIUS * 0.7;
    context.moveTo(offsetX, 0);
    context.lineTo(x, y);
  }
  context.stroke();
}

function drawShieldSymbol(context: CanvasRenderingContext2D): void {
  context.strokeStyle = '#ffffff';
  context.lineWidth = 2;
  context.lineCap = 'round';
  context.beginPath();
  context.arc(0, -3, POWER_UP_RADIUS * 0.6, Math.PI, 0, false);
  context.lineTo(POWER_UP_RADIUS * 0.6, POWER_UP_RADIUS * 0.6);
  context.lineTo(0, POWER_UP_RADIUS * 0.9);
  context.lineTo(-POWER_UP_RADIUS * 0.6, POWER_UP_RADIUS * 0.6);
  context.closePath();
  context.stroke();
  context.beginPath();
  context.moveTo(0, -3);
  context.lineTo(0, POWER_UP_RADIUS * 0.9);
  context.stroke();
}

function drawRapidFireSymbol(context: CanvasRenderingContext2D): void {
  context.fillStyle = '#ffffff';
  context.fillRect(-POWER_UP_RADIUS * 0.7, -POWER_UP_RADIUS * 0.25, POWER_UP_RADIUS * 1.4, POWER_UP_RADIUS * 0.5);
  context.fillRect(POWER_UP_RADIUS * 0.65, -POWER_UP_RADIUS * 0.4, POWER_UP_RADIUS * 0.5, POWER_UP_RADIUS * 0.8);
}

function drawPowerUpTimers(context: CanvasRenderingContext2D, gameState: GameState): void {
  context.fillStyle = TIMER_TEXT_COLOR;
  context.textAlign = 'right';
  context.font = POWER_UP_FONT;
  let lineIndex = 0;
  for (const player of Object.values(gameState.players)) {
    if (player.activePowerUp === null) continue;
    const seconds = Math.ceil(player.powerUpRemainingSeconds);
    context.fillText(`${player.activePowerUp}: ${seconds}s`, TIMER_POSITION_X, TIMER_POSITION_Y + lineIndex * TIMER_LINE_HEIGHT);
    lineIndex += 1;
  }
}

function spawnPowerUp(gameState: GameState): void {
  if (gameState.powerUps.length >= POWER_UP_MAX_COUNT) return;
  const position = getFreePowerUpPosition(gameState);
  if (position === null) return;
  const type = getRandomPowerUpType();
  gameState.powerUps.push({
    id: crypto.randomUUID(),
    type,
    x: position.x,
    y: position.y,
    radius: POWER_UP_RADIUS,
  });
}

function getFreePowerUpPosition(gameState: GameState): Position | null {
  for (let attempt = 0; attempt < POWER_UP_SPAWN_ATTEMPTS; attempt += 1) {
    const position = {
      x: POWER_UP_SPAWN_MARGIN + Math.random() * (ARENA_WIDTH - POWER_UP_SPAWN_MARGIN * 2),
      y: POWER_UP_SPAWN_MARGIN + Math.random() * (ARENA_HEIGHT - POWER_UP_SPAWN_MARGIN * 2),
    };
    if (isPositionValid(position, gameState)) return position;
  }
  return null;
}

function isPositionValid(position: Position, gameState: GameState): boolean {
  if (isTooCloseToSpawnPoint(position)) return false;
  if (isTooCloseToObstacle(position, gameState)) return false;
  return true;
}

function isTooCloseToSpawnPoint(position: Position): boolean {
  for (const point of PLAYER_SPAWN_POINTS) {
    if (distance(position, point) < PLAYER_RADIUS + POWER_UP_RADIUS + POWER_UP_SPAWN_MARGIN) return true;
  }
  return false;
}

function isTooCloseToObstacle(position: Position, gameState: GameState): boolean {
  for (const obstacle of gameState.obstacles) {
    const closestX = clamp(position.x, obstacle.x, obstacle.x + obstacle.width);
    const closestY = clamp(position.y, obstacle.y, obstacle.y + obstacle.height);
    if (distance(position, { x: closestX, y: closestY }) < POWER_UP_RADIUS) return true;
  }
  return false;
}

function distance(a: Position, b: Position): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function getRandomPowerUpType(): PowerUpType {
  const types: readonly PowerUpType[] = ['SPEED', 'SHIELD', 'RAPID_FIRE'];
  return types[Math.floor(Math.random() * types.length)];
}

function updatePowerUpDurations(gameState: GameState, deltaSeconds: number): void {
  for (const player of Object.values(gameState.players)) {
    if (player.activePowerUp === null) continue;
    player.powerUpRemainingSeconds -= deltaSeconds;
    if (player.powerUpRemainingSeconds <= 0) {
      player.activePowerUp = null;
      player.powerUpRemainingSeconds = 0;
    }
  }
}

function collectPowerUps(gameState: GameState): void {
  const collectedIds: string[] = [];
  for (const powerUp of gameState.powerUps) {
    const player = findTouchingPlayer(gameState, powerUp);
    if (player === null) continue;
    applyPowerUp(player, powerUp.type);
    collectedIds.push(powerUp.id);
  }
  gameState.powerUps = gameState.powerUps.filter((powerUp) => !collectedIds.includes(powerUp.id));
}

function findTouchingPlayer(gameState: GameState, powerUp: PowerUp): Player | null {
  for (const player of Object.values(gameState.players)) {
    if (isPlayerTouchingPowerUp(player, powerUp)) return player;
  }
  return null;
}

function isPlayerTouchingPowerUp(player: Player, powerUp: PowerUp): boolean {
  return distance({ x: player.x, y: player.y }, { x: powerUp.x, y: powerUp.y }) < PLAYER_RADIUS + powerUp.radius;
}

function applyPowerUp(player: Player, type: PowerUpType): void {
  player.activePowerUp = type;
  player.powerUpRemainingSeconds = POWER_UP_DURATION_SECONDS;
}
