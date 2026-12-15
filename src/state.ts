import { PLAYER_MAX_HEALTH } from './types';
import type { GameState, Player, Position } from './types';

export function createInitialGameState(): GameState {
  return { phase: 'LOBBY', players: {}, obstacles: [], bullets: [], powerUps: [] };
}

export function createPlayer(id: string, name: string, color: string, position: Position): Player {
  return {
    id,
    name,
    color,
    skin: 'KNIGHT',
    x: position.x,
    y: position.y,
    health: PLAYER_MAX_HEALTH,
    score: 0,
    input: { up: false, down: false, left: false, right: false, isShooting: false, aimAngle: 0, weapon: 'PISTOL' },
    shootCooldownSeconds: 0,
    respawnSeconds: 0,
    activePowerUp: null,
    powerUpRemainingSeconds: 0,
  };
}
