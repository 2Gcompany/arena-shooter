import { ARENA_HEIGHT, ARENA_WIDTH, PLAYER_RADIUS } from './types';
import type { Bullet, GameState, Obstacle, Player } from './types';

const AIM_LINE_LENGTH = PLAYER_RADIUS + 16;
const AIM_LINE_WIDTH = 3;
const NAME_OFFSET_Y = PLAYER_RADIUS + 8;
const NAME_FONT = '14px sans-serif';
const NAME_COLOR = '#ffffff';
const AIM_LINE_COLOR = '#ffffff';
const BULLET_COLOR = '#fff176';
const FULL_CIRCLE_RADIANS = Math.PI * 2;
const BULLET_SPEED = 800;
const BULLET_RADIUS = 4;
const BULLET_DAMAGE = 10;
const SHOOT_COOLDOWN_SECONDS = 0.2;
const BULLET_SPAWN_OFFSET = PLAYER_RADIUS + BULLET_RADIUS;
const MIN_SHOOT_COOLDOWN_SECONDS = 0;
const BULLET_LENGTH = 14;
const BULLET_WIDTH = 4;

let nextBulletId = 1;

export function initCombat(gameState: GameState): void {
  gameState.bullets = [];
  nextBulletId = 1;
}

export function updateCombat(gameState: GameState, deltaSeconds: number): void {
  for (const player of Object.values(gameState.players)) {
    tickShootCooldown(player, deltaSeconds);
    trySpawnBullet(player, gameState.bullets);
  }
  for (const bullet of gameState.bullets) {
    moveBullet(bullet, deltaSeconds);
  }
  gameState.bullets = gameState.bullets.filter((bullet) => !shouldRemoveBullet(bullet, gameState.obstacles));
}

export function renderCombat(context: CanvasRenderingContext2D, gameState: GameState): void {
  for (const bullet of gameState.bullets) {
    drawBullet(context, bullet);
  }
  for (const player of Object.values(gameState.players)) {
    drawPlayerBody(context, player);
    drawAimLine(context, player);
    drawPlayerName(context, player);
  }
}

function tickShootCooldown(player: Player, deltaSeconds: number): void {
  if (player.shootCooldownSeconds <= MIN_SHOOT_COOLDOWN_SECONDS) return;
  const nextCooldown = player.shootCooldownSeconds - deltaSeconds;
  player.shootCooldownSeconds = Math.max(MIN_SHOOT_COOLDOWN_SECONDS, nextCooldown);
}

function trySpawnBullet(player: Player, bullets: Bullet[]): void {
  if (!player.input.isShooting || player.shootCooldownSeconds > MIN_SHOOT_COOLDOWN_SECONDS) return;
  bullets.push(createBullet(player.id, player.x, player.y, player.input.aimAngle));
  player.shootCooldownSeconds = SHOOT_COOLDOWN_SECONDS;
}

function createBullet(ownerId: string, x: number, y: number, aimAngle: number): Bullet {
  const id = `bullet-${nextBulletId}`;
  nextBulletId += 1;
  return {
    id,
    ownerId,
    x: x + Math.cos(aimAngle) * BULLET_SPAWN_OFFSET,
    y: y + Math.sin(aimAngle) * BULLET_SPAWN_OFFSET,
    velocityX: Math.cos(aimAngle) * BULLET_SPEED,
    velocityY: Math.sin(aimAngle) * BULLET_SPEED,
    radius: BULLET_RADIUS,
    damage: BULLET_DAMAGE,
  };
}

function moveBullet(bullet: Bullet, deltaSeconds: number): void {
  bullet.x += bullet.velocityX * deltaSeconds;
  bullet.y += bullet.velocityY * deltaSeconds;
}

function isBulletOutOfArena(bullet: Bullet): boolean {
  return (
    bullet.x < -bullet.radius ||
    bullet.x > ARENA_WIDTH + bullet.radius ||
    bullet.y < -bullet.radius ||
    bullet.y > ARENA_HEIGHT + bullet.radius
  );
}

function isBulletHittingObstacle(bullet: Bullet, obstacle: Obstacle): boolean {
  const closestX = Math.min(Math.max(bullet.x, obstacle.x), obstacle.x + obstacle.width);
  const closestY = Math.min(Math.max(bullet.y, obstacle.y), obstacle.y + obstacle.height);
  const distanceX = bullet.x - closestX;
  const distanceY = bullet.y - closestY;
  return Math.hypot(distanceX, distanceY) <= bullet.radius;
}

function hitsAnyObstacle(bullet: Bullet, obstacles: Obstacle[]): boolean {
  for (const obstacle of obstacles) {
    if (isBulletHittingObstacle(bullet, obstacle)) return true;
  }
  return false;
}

function shouldRemoveBullet(bullet: Bullet, obstacles: Obstacle[]): boolean {
  if (isBulletOutOfArena(bullet)) return true;
  return hitsAnyObstacle(bullet, obstacles);
}

function drawBullet(context: CanvasRenderingContext2D, bullet: Bullet): void {
  const angle = Math.atan2(bullet.velocityY, bullet.velocityX);
  context.save();
  context.translate(bullet.x, bullet.y);
  context.rotate(angle);
  context.fillStyle = BULLET_COLOR;
  context.fillRect(-BULLET_LENGTH / 2, -BULLET_WIDTH / 2, BULLET_LENGTH, BULLET_WIDTH);
  context.restore();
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
