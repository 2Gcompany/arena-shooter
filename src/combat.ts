import { PLAYER_RADIUS } from './types';
import type { GameState, Player } from './types';

const AIM_LINE_LENGTH = PLAYER_RADIUS + 16;
const AIM_LINE_WIDTH = 3;
const NAME_OFFSET_Y = PLAYER_RADIUS + 8;
const NAME_FONT = '14px sans-serif';
const NAME_COLOR = '#ffffff';
const AIM_LINE_COLOR = '#ffffff';
const FULL_CIRCLE_RADIANS = Math.PI * 2;

export function initCombat(gameState: GameState): void {
  gameState.bullets = [];
}

export function updateCombat(_gameState: GameState, _deltaSeconds: number): void {}

export function renderCombat(context: CanvasRenderingContext2D, gameState: GameState): void {
  for (const player of Object.values(gameState.players)) {
    drawPlayerBody(context, player);
    drawAimLine(context, player);
    drawPlayerName(context, player);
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
