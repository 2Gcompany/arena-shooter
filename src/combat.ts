import { ARENA_HEIGHT, ARENA_WIDTH, PLAYER_MAX_HEALTH, PLAYER_RADIUS, PLAYER_SPAWN_POINTS } from './types';
import type { Bullet, GameState, Player } from './types';

const AIM_LINE_LENGTH = PLAYER_RADIUS + 16;
const AIM_LINE_WIDTH = 3;
const NAME_OFFSET_Y = PLAYER_RADIUS + 8;
const NAME_FONT = '14px sans-serif';
const NAME_COLOR = '#ffffff';
const AIM_LINE_COLOR = '#ffffff';
const FULL_CIRCLE_RADIANS = Math.PI * 2;
const BULLET_SPEED = 700;
const BULLET_RADIUS = 4;
const BULLET_DAMAGE = 20;
const SHOOT_COOLDOWN_SECONDS = 0.2;
const RESPAWN_SECONDS = 2;
const WIN_SCORE = 2;
const ROUND_PAUSE_SECONDS = 2;
const BULLET_COLOR = '#fff176';
const WINNER_FONT = '48px sans-serif';
const WINNER_COLOR = '#ffffff';
const WINNER_TEXT_Y = 360;
const BULLET_ID_PREFIX = 'bullet-';
const HEALTH_BAR_WIDTH = PLAYER_RADIUS * 2;
const HEALTH_BAR_HEIGHT = 5;
const HEALTH_BAR_OFFSET_Y = 48;
const HEALTH_BAR_BACKGROUND = '#555555';
const HEALTH_BAR_FILL = '#4caf50';
const SCOREBOARD_X = 12;
const SCOREBOARD_Y = 24;
const SCOREBOARD_LINE_HEIGHT = 20;
const SCOREBOARD_FONT = '16px sans-serif';
const SCOREBOARD_COLOR = '#ffffff';

let nextBulletId = 0;
let roundPauseRemainingSeconds = 0;

export function initCombat(gameState: GameState): void {
  gameState.bullets = [];
  roundPauseRemainingSeconds = 0;
  nextBulletId = 0;
}

export function updateCombat(gameState: GameState, deltaSeconds: number): void {
  const winner = getWinner(gameState);
  if (winner) {
    updateRoundPause(gameState, deltaSeconds);
    return;
  }
  updateRespawns(gameState, deltaSeconds);
  updatePlayersCombat(gameState, deltaSeconds);
  updateBullets(gameState, deltaSeconds);
}

export function renderCombat(context: CanvasRenderingContext2D, gameState: GameState): void {
  drawBullets(context, gameState);
  for (const player of Object.values(gameState.players)) {
    if (player.respawnSeconds > 0) continue;
    drawPlayerBody(context, player);
    drawAimLine(context, player);
    drawPlayerName(context, player);
    drawHealthBar(context, player);
  }
  drawScoreboard(context, gameState);
  drawWinner(context, gameState);
}

function updatePlayersCombat(gameState: GameState, deltaSeconds: number): void {
  for (const player of Object.values(gameState.players)) {
    updatePlayerCooldown(player, deltaSeconds);
    tryShoot(gameState, player);
  }
}

function updatePlayerCooldown(player: Player, deltaSeconds: number): void {
  if (player.shootCooldownSeconds <= 0) return;
  player.shootCooldownSeconds = Math.max(0, player.shootCooldownSeconds - deltaSeconds);
}

function tryShoot(gameState: GameState, player: Player): void {
  if (player.respawnSeconds > 0) return;
  if (!player.input.isShooting) return;
  if (player.shootCooldownSeconds > 0) return;
  gameState.bullets.push(createBullet(player));
  player.shootCooldownSeconds = SHOOT_COOLDOWN_SECONDS;
}

function createBullet(player: Player): Bullet {
  const angle = player.input.aimAngle;
  const startDistance = PLAYER_RADIUS + BULLET_RADIUS;
  const id = BULLET_ID_PREFIX + String(nextBulletId);
  nextBulletId += 1;
  return {
    id,
    ownerId: player.id,
    x: player.x + Math.cos(angle) * startDistance,
    y: player.y + Math.sin(angle) * startDistance,
    velocityX: Math.cos(angle) * BULLET_SPEED,
    velocityY: Math.sin(angle) * BULLET_SPEED,
    radius: BULLET_RADIUS,
    damage: BULLET_DAMAGE,
  };
}

function updateBullets(gameState: GameState, deltaSeconds: number): void {
  for (const bullet of gameState.bullets) {
    bullet.x += bullet.velocityX * deltaSeconds;
    bullet.y += bullet.velocityY * deltaSeconds;
  }
  handleBulletHits(gameState);
  gameState.bullets = gameState.bullets.filter((bullet) => isBulletInsideArena(bullet));
}

function isBulletInsideArena(bullet: Bullet): boolean {
  if (bullet.x < -bullet.radius) return false;
  if (bullet.y < -bullet.radius) return false;
  if (bullet.x > ARENA_WIDTH + bullet.radius) return false;
  if (bullet.y > ARENA_HEIGHT + bullet.radius) return false;
  return true;
}

function handleBulletHits(gameState: GameState): void {
  const remainingBullets: Bullet[] = [];
  for (const bullet of gameState.bullets) {
    const hitPlayer = findHitPlayer(gameState, bullet);
    if (!hitPlayer) {
      remainingBullets.push(bullet);
      continue;
    }
    applyBulletHit(gameState, bullet, hitPlayer);
  }
  gameState.bullets = remainingBullets;
}

function findHitPlayer(gameState: GameState, bullet: Bullet): Player | null {
  for (const player of Object.values(gameState.players)) {
    if (player.id === bullet.ownerId) continue;
    if (player.respawnSeconds > 0) continue;
    if (isBulletHittingPlayer(bullet, player)) return player;
  }
  return null;
}

function isBulletHittingPlayer(bullet: Bullet, player: Player): boolean {
  const distance = Math.hypot(bullet.x - player.x, bullet.y - player.y);
  return distance <= bullet.radius + PLAYER_RADIUS;
}

function applyBulletHit(gameState: GameState, bullet: Bullet, player: Player): void {
  player.health = Math.max(0, player.health - bullet.damage);
  if (player.health > 0) return;
  player.respawnSeconds = RESPAWN_SECONDS;
  awardPointToOwner(gameState, bullet.ownerId);
}

function awardPointToOwner(gameState: GameState, ownerId: string): void {
  const owner = gameState.players[ownerId];
  if (!owner) return;
  owner.score += 1;
}

function updateRespawns(gameState: GameState, deltaSeconds: number): void {
  for (const player of Object.values(gameState.players)) {
    if (player.respawnSeconds <= 0) continue;
    player.respawnSeconds = Math.max(0, player.respawnSeconds - deltaSeconds);
    if (player.respawnSeconds === 0) respawnPlayer(player);
  }
}

function respawnPlayer(player: Player): void {
  const spawnPoint = getSpawnPoint(player.id);
  player.x = spawnPoint.x;
  player.y = spawnPoint.y;
  player.health = PLAYER_MAX_HEALTH;
  player.shootCooldownSeconds = 0;
}

function getSpawnPoint(playerId: string): { x: number; y: number } {
  const index = getSpawnIndex(playerId);
  return PLAYER_SPAWN_POINTS[index];
}

function getSpawnIndex(playerId: string): number {
  let total = 0;
  for (let index = 0; index < playerId.length; index += 1) {
    total += playerId.charCodeAt(index);
  }
  return total % PLAYER_SPAWN_POINTS.length;
}

function getWinner(gameState: GameState): Player | null {
  for (const player of Object.values(gameState.players)) {
    if (player.score >= WIN_SCORE) return player;
  }
  return null;
}

function updateRoundPause(gameState: GameState, deltaSeconds: number): void {
  if (roundPauseRemainingSeconds <= 0) roundPauseRemainingSeconds = ROUND_PAUSE_SECONDS;
  roundPauseRemainingSeconds = Math.max(0, roundPauseRemainingSeconds - deltaSeconds);
  if (roundPauseRemainingSeconds === 0) startNewRound(gameState);
}

function startNewRound(gameState: GameState): void {
  gameState.bullets = [];
  const players = Object.values(gameState.players);
  for (let index = 0; index < players.length; index += 1) {
    resetPlayerForRound(players[index], index);
  }
}

function resetPlayerForRound(player: Player, index: number): void {
  const spawnPoint = PLAYER_SPAWN_POINTS[index % PLAYER_SPAWN_POINTS.length];
  player.x = spawnPoint.x;
  player.y = spawnPoint.y;
  player.health = PLAYER_MAX_HEALTH;
  player.score = 0;
  player.respawnSeconds = 0;
  player.shootCooldownSeconds = 0;
}

function drawBullets(context: CanvasRenderingContext2D, gameState: GameState): void {
  context.fillStyle = BULLET_COLOR;
  for (const bullet of gameState.bullets) {
    context.beginPath();
    context.arc(bullet.x, bullet.y, bullet.radius, 0, FULL_CIRCLE_RADIANS);
    context.fill();
  }
}

function drawPlayerBody(context: CanvasRenderingContext2D, player: Player): void {
  context.fillStyle = player.color;
  context.beginPath();
  context.arc(player.x, player.y, PLAYER_RADIUS, 0, FULL_CIRCLE_RADIANS);
  context.fill();
}

function drawAimLine(context: CanvasRenderingContext2D, player: Player): void {
  const { aimAngle } = player.input;
  context.strokeStyle = AIM_LINE_COLOR;
  context.lineWidth = AIM_LINE_WIDTH;
  context.beginPath();
  context.moveTo(player.x, player.y);
  context.lineTo(player.x + Math.cos(aimAngle) * AIM_LINE_LENGTH, player.y + Math.sin(aimAngle) * AIM_LINE_LENGTH);
  context.stroke();
}

function drawPlayerName(context: CanvasRenderingContext2D, player: Player): void {
  context.fillStyle = NAME_COLOR;
  context.font = NAME_FONT;
  context.textAlign = 'center';
  context.fillText(player.name, player.x, player.y - NAME_OFFSET_Y);
}

function drawHealthBar(context: CanvasRenderingContext2D, player: Player): void {
  const barX = player.x - HEALTH_BAR_WIDTH / 2;
  const barY = player.y - HEALTH_BAR_OFFSET_Y;
  context.fillStyle = HEALTH_BAR_BACKGROUND;
  context.fillRect(barX, barY, HEALTH_BAR_WIDTH, HEALTH_BAR_HEIGHT);
  const ratio = Math.max(0, player.health) / PLAYER_MAX_HEALTH;
  context.fillStyle = HEALTH_BAR_FILL;
  context.fillRect(barX, barY, HEALTH_BAR_WIDTH * ratio, HEALTH_BAR_HEIGHT);
}

function drawScoreboard(context: CanvasRenderingContext2D, gameState: GameState): void {
  const players = Object.values(gameState.players).slice();
  players.sort((a, b) => b.score - a.score);
  context.fillStyle = SCOREBOARD_COLOR;
  context.font = SCOREBOARD_FONT;
  context.textAlign = 'left';
  for (let index = 0; index < players.length; index += 1) {
    drawScoreLine(context, players[index], index);
  }
}

function drawScoreLine(context: CanvasRenderingContext2D, player: Player, index: number): void {
  const y = SCOREBOARD_Y + index * SCOREBOARD_LINE_HEIGHT;
  context.fillText(player.name + ': ' + String(player.score), SCOREBOARD_X, y);
}

function drawWinner(context: CanvasRenderingContext2D, gameState: GameState): void {
  const winner = getWinner(gameState);
  if (!winner) return;
  context.fillStyle = WINNER_COLOR;
  context.font = WINNER_FONT;
  context.textAlign = 'center';
  context.fillText('Vince ' + winner.name, ARENA_WIDTH / 2, WINNER_TEXT_Y);
}
