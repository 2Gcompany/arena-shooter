export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const PLAYER_RADIUS = 20;
export const PLAYER_MAX_HEALTH = 100;
export const MAX_PLAYERS = 6;

export interface Position {
  x: number;
  y: number;
}

export const PLAYER_SPAWN_POINTS: readonly Position[] = [
  { x: 160, y: 160 },
  { x: 640, y: 160 },
  { x: 1120, y: 160 },
  { x: 160, y: 560 },
  { x: 640, y: 560 },
  { x: 1120, y: 560 },
];

export type WeaponId = 'PISTOL' | 'RIFLE' | 'SHOTGUN' | 'PLASMA' | 'SNIPER';

export interface PlayerInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  isShooting: boolean;
  aimAngle: number;
  weapon: WeaponId;
}

export type PowerUpType = 'SPEED' | 'SHIELD' | 'RAPID_FIRE';

export type PlayerSkin = 'KNIGHT' | 'RANGER' | 'MAGE' | 'ROBOT';

export interface Player {
  id: string;
  name: string;
  color: string;
  skin: PlayerSkin;
  x: number;
  y: number;
  health: number;
  score: number;
  input: PlayerInput;
  shootCooldownSeconds: number;
  respawnSeconds: number;
  activePowerUp: PowerUpType | null;
  powerUpRemainingSeconds: number;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Bullet {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  radius: number;
  damage: number;
  weapon: WeaponId;
}

export interface PowerUp {
  id: string;
  type: PowerUpType;
  x: number;
  y: number;
  radius: number;
}

export type GamePhase = 'LOBBY' | 'PLAYING';

export interface GameState {
  phase: GamePhase;
  players: Record<string, Player>;
  obstacles: Obstacle[];
  bullets: Bullet[];
  powerUps: PowerUp[];
}

export type JoinRejectionReason = 'ROOM_FULL' | 'GAME_ALREADY_STARTED';

export type NetworkMessage =
  | { type: 'PLAYER_JOINED'; playerName: string; skin: PlayerSkin; weapon: WeaponId }
  | { type: 'PLAYER_INPUT'; input: PlayerInput }
  | { type: 'STATE_SYNC'; state: GameState }
  | { type: 'GAME_START'; state: GameState }
  | { type: 'JOIN_REJECTED'; reason: JoinRejectionReason };
