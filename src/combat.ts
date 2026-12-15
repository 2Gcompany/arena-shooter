import { getSkinImage } from './skins';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  PLAYER_MAX_HEALTH,
  PLAYER_RADIUS,
  PLAYER_SPAWN_POINTS,
} from './types';
import type { Bullet, GameState, Obstacle, Player, WeaponId } from './types';

interface WeaponConfig {
  bulletSpeed: number;
  bulletDamage: number;
  shootCooldownSeconds: number;
  bulletRadius: number;
  bulletLength: number;
  bulletWidth: number;
  bulletColor: string;
}

const AIM_LINE_LENGTH = PLAYER_RADIUS + 16;
const AIM_LINE_WIDTH = 3;
const NAME_OFFSET_Y = PLAYER_RADIUS + 8;
const NAME_FONT = '14px sans-serif';
const NAME_COLOR = '#ffffff';
const AIM_LINE_COLOR = '#ffffff';
const SHIELD_RING_COLOR = '#40c4ff';
const SHIELD_RING_OFFSET = 6;
const SHIELD_RING_WIDTH = 3;
const RAPID_FIRE_COOLDOWN_SECONDS = 0.12;
const SHIELD_DAMAGE_MULTIPLIER = 0.5;
const FULL_DAMAGE_MULTIPLIER = 1;
const RESPAWN_SECONDS = 3;
const FULL_CIRCLE_RADIANS = Math.PI * 2;
const WIN_SCORE = 2;
const ROUND_PAUSE_SECONDS = 2;
const WINNER_FONT = '48px sans-serif';
const WINNER_COLOR = '#ffffff';
const WINNER_TEXT_Y = 360;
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

const WEAPON_CONFIGS: Record<WeaponId, WeaponConfig> = {
  PISTOL: { bulletSpeed: 700, bulletDamage: 15, shootCooldownSeconds: 0.35, bulletRadius: 4, bulletLength: 14, bulletWidth: 4, bulletColor: '#ffe57f' },
  RIFLE: { bulletSpeed: 1100, bulletDamage: 12, shootCooldownSeconds: 0.14, bulletRadius: 3, bulletLength: 20, bulletWidth: 3, bulletColor: '#7CFC98' },
  SHOTGUN: { bulletSpeed: 520, bulletDamage: 35, shootCooldownSeconds: 0.7, bulletRadius: 6, bulletLength: 10, bulletWidth: 7, bulletColor: '#ffb74d' },
  PLASMA: { bulletSpeed: 650, bulletDamage: 24, shootCooldownSeconds: 0.45, bulletRadius: 5, bulletLength: 16, bulletWidth: 6, bulletColor: '#80deea' },
  SNIPER: { bulletSpeed: 1500, bulletDamage: 60, shootCooldownSeconds: 1.0, bulletRadius: 3, bulletLength: 24, bulletWidth: 3, bulletColor: '#ff8a80' },
};

let nextBulletId = 0;
let nextSpawnIndex = 0;
let roundPauseRemainingSeconds = 0;

export function initCombat(gameState: GameState): void {
  gameState.bullets = [];
  nextBulletId = 0;
  nextSpawnIndex = 0;
  roundPauseRemainingSeconds = 0;
}

export function updateCombat(gameState: GameState, deltaSeconds: number): void {
  const winner = getWinner(gameState);
  if (winner) {
    updateRoundPause(gameState, deltaSeconds);
    return;
  }
  for (const player of Object.values(gameState.players)) {
    updatePlayer(gameState, player, deltaSeconds);
  }
  updateBullets(gameState, deltaSeconds);
}

export function renderCombat(context: CanvasRenderingContext2D, gameState: GameState): void {
  for (const player of Object.values(gameState.players)) {
    if (player.health <= 0) continue;
    drawPlayerBody(context, player);
    drawShieldRing(context, player);
    drawAimLine(context, player);
    drawPlayerName(context, player);
    drawHealthBar(context, player);
  }
  for (const bullet of gameState.bullets) {
    drawBullet(context, bullet);
  }
  drawScoreboard(context, gameState);
  drawWinner(context, gameState);
}

function getWeaponConfig(weaponId: WeaponId): WeaponConfig {
  if (weaponId in WEAPON_CONFIGS) return WEAPON_CONFIGS[weaponId];
  return WEAPON_CONFIGS.PISTOL;
}

function updatePlayer(gameState: GameState, player: Player, deltaSeconds: number): void {
  player.shootCooldownSeconds = Math.max(player.shootCooldownSeconds - deltaSeconds, 0);
  if (player.health <= 0) {
    updateRespawn(player, deltaSeconds);
    return;
  }
  if (canShoot(player)) fireBullet(gameState, player);
}

function canShoot(player: Player): boolean {
  return player.input.isShooting && player.shootCooldownSeconds === 0;
}

function getShootCooldownSeconds(player: Player): number {
  const weaponCooldown = getWeaponConfig(player.input.weapon).shootCooldownSeconds;
  if (player.activePowerUp === 'RAPID_FIRE') return Math.min(weaponCooldown, RAPID_FIRE_COOLDOWN_SECONDS);
  return weaponCooldown;
}

function fireBullet(gameState: GameState, player: Player): void {
  const config = getWeaponConfig(player.input.weapon);
  gameState.bullets.push(createBullet(player, config));
  nextBulletId += 1;
  player.shootCooldownSeconds = getShootCooldownSeconds(player);
}

function createBullet(player: Player, config: WeaponConfig): Bullet {
  const directionX = Math.cos(player.input.aimAngle);
  const directionY = Math.sin(player.input.aimAngle);
  const spawnDistance = PLAYER_RADIUS + config.bulletRadius;
  return {
    id: `bullet-${nextBulletId}`,
    ownerId: player.id,
    x: player.x + directionX * spawnDistance,
    y: player.y + directionY * spawnDistance,
    velocityX: directionX * config.bulletSpeed,
    velocityY: directionY * config.bulletSpeed,
    radius: config.bulletRadius,
    damage: config.bulletDamage,
    weapon: player.input.weapon,
  };
}

function updateRespawn(player: Player, deltaSeconds: number): void {
  player.respawnSeconds = Math.max(player.respawnSeconds - deltaSeconds, 0);
  if (player.respawnSeconds > 0) return;
  const spawnPoint = getSpawnPoint();
  player.x = spawnPoint.x;
  player.y = spawnPoint.y;
  player.health = PLAYER_MAX_HEALTH;
}

function getSpawnPoint(): (typeof PLAYER_SPAWN_POINTS)[number] {
  const spawnPoint = PLAYER_SPAWN_POINTS[nextSpawnIndex % PLAYER_SPAWN_POINTS.length];
  nextSpawnIndex += 1;
  return spawnPoint;
}

function updateBullets(gameState: GameState, deltaSeconds: number): void {
  const survivingBullets: Bullet[] = [];
  for (const bullet of gameState.bullets) {
    moveBullet(bullet, deltaSeconds);
    if (isBulletOutsideArena(bullet)) continue;
    if (collidesWithObstacle(bullet, gameState.obstacles)) continue;
    const target = findHitPlayer(bullet, gameState.players);
    if (target === null) {
      survivingBullets.push(bullet);
      continue;
    }
    damagePlayer(gameState, bullet, target);
  }
  gameState.bullets = survivingBullets;
}

function moveBullet(bullet: Bullet, deltaSeconds: number): void {
  bullet.x += bullet.velocityX * deltaSeconds;
  bullet.y += bullet.velocityY * deltaSeconds;
}

function isBulletOutsideArena(bullet: Bullet): boolean {
  const isLeft = bullet.x + bullet.radius < 0;
  const isRight = bullet.x - bullet.radius > ARENA_WIDTH;
  const isTop = bullet.y + bullet.radius < 0;
  const isBottom = bullet.y - bullet.radius > ARENA_HEIGHT;
  return isLeft || isRight || isTop || isBottom;
}

function collidesWithObstacle(bullet: Bullet, obstacles: Obstacle[]): boolean {
  for (const obstacle of obstacles) {
    if (isBulletTouchingObstacle(bullet, obstacle)) return true;
  }
  return false;
}

function isBulletTouchingObstacle(bullet: Bullet, obstacle: Obstacle): boolean {
  const closestX = Math.min(Math.max(bullet.x, obstacle.x), obstacle.x + obstacle.width);
  const closestY = Math.min(Math.max(bullet.y, obstacle.y), obstacle.y + obstacle.height);
  const deltaX = bullet.x - closestX;
  const deltaY = bullet.y - closestY;
  return deltaX * deltaX + deltaY * deltaY <= bullet.radius * bullet.radius;
}

function findHitPlayer(bullet: Bullet, players: Record<string, Player>): Player | null {
  for (const player of Object.values(players)) {
    if (isBulletHittingPlayer(bullet, player)) return player;
  }
  return null;
}

function isBulletHittingPlayer(bullet: Bullet, player: Player): boolean {
  if (player.health <= 0) return false;
  if (player.id === bullet.ownerId) return false;
  const deltaX = bullet.x - player.x;
  const deltaY = bullet.y - player.y;
  const hitDistance = bullet.radius + PLAYER_RADIUS;
  return deltaX * deltaX + deltaY * deltaY <= hitDistance * hitDistance;
}

function damagePlayer(gameState: GameState, bullet: Bullet, target: Player): void {
  const damageMultiplier = getDamageMultiplier(target);
  target.health = Math.max(target.health - bullet.damage * damageMultiplier, 0);
  if (target.health > 0) return;
  target.respawnSeconds = RESPAWN_SECONDS;
  if (!Object.hasOwn(gameState.players, bullet.ownerId)) return;
  gameState.players[bullet.ownerId].score += 1;
}

function getDamageMultiplier(target: Player): number {
  if (target.activePowerUp === 'SHIELD') return SHIELD_DAMAGE_MULTIPLIER;
  return FULL_DAMAGE_MULTIPLIER;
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

function drawPlayerBody(context: CanvasRenderingContext2D, player: Player): void {
  const skinImage = getSkinImage(player.skin);
  if (skinImage !== null && skinImage.complete && skinImage.naturalWidth > 0) {
    drawPlayerSkin(context, player, skinImage);
    return;
  }
  context.fillStyle = player.color;
  context.beginPath();
  context.arc(player.x, player.y, PLAYER_RADIUS, 0, FULL_CIRCLE_RADIANS);
  context.fill();
}

function drawPlayerSkin(context: CanvasRenderingContext2D, player: Player, skinImage: HTMLImageElement): void {
  const skinSize = PLAYER_RADIUS * 2;
  context.drawImage(skinImage, player.x - PLAYER_RADIUS, player.y - PLAYER_RADIUS, skinSize, skinSize);
}

function drawShieldRing(context: CanvasRenderingContext2D, player: Player): void {
  if (player.activePowerUp !== 'SHIELD') return;
  context.strokeStyle = SHIELD_RING_COLOR;
  context.lineWidth = SHIELD_RING_WIDTH;
  context.beginPath();
  context.arc(player.x, player.y, PLAYER_RADIUS + SHIELD_RING_OFFSET, 0, FULL_CIRCLE_RADIANS);
  context.stroke();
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

function drawBullet(context: CanvasRenderingContext2D, bullet: Bullet): void {
  const config = getWeaponConfig(bullet.weapon);
  const angle = Math.atan2(bullet.velocityY, bullet.velocityX);
  context.save();
  context.translate(bullet.x, bullet.y);
  context.rotate(angle);
  context.fillStyle = config.bulletColor;
  context.fillRect(-config.bulletLength / 2, -config.bulletWidth / 2, config.bulletLength, config.bulletWidth);
  context.restore();
}
