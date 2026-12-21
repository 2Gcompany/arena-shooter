import { ARENA_HEIGHT, ARENA_WIDTH } from './types';
import type { Player, PlayerInput, Position, WeaponId } from './types';

type Direction = 'up' | 'down' | 'left' | 'right';

const LEFT_MOUSE_BUTTON = 0;

const DIRECTION_BY_KEY_CODE: Record<string, Direction> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

const WEAPON_BY_KEY: Record<string, WeaponId> = {
  Digit1: 'PISTOL',
  Digit2: 'RIFLE',
  Digit3: 'SHOTGUN',
  Digit4: 'PLASMA',
  Digit5: 'SNIPER',
};

const localInput: PlayerInput = { up: false, down: false, left: false, right: false, isShooting: false, aimAngle: 0, weapon: 'PISTOL' };
const mousePosition: Position = { x: 0, y: 0 };

export function bindInputEvents(
  canvas: HTMLCanvasElement,
  isMatchActive: () => boolean,
  onInputReleased: () => void,
): void {
  window.addEventListener('keydown', (event) => handleKey(event, true, isMatchActive));
  window.addEventListener('keyup', (event) => handleKey(event, false, isMatchActive));
  window.addEventListener('mousemove', (event) => updateMousePosition(canvas, event));
  canvas.addEventListener('mousedown', (event) => handleMouseButton(event, true));
  window.addEventListener('mouseup', (event) => handleMouseButton(event, false));
  window.addEventListener('blur', () => releaseAllInputs(onInputReleased));
}

export function setLocalWeapon(weapon: WeaponId): void {
  localInput.weapon = weapon;
}

export function readLocalInput(localPlayer: Player | null): PlayerInput {
  if (localPlayer) {
    localInput.aimAngle = Math.atan2(mousePosition.y - localPlayer.y, mousePosition.x - localPlayer.x);
  }
  return localInput;
}

function getDirection(keyCode: string): Direction | null {
  return Object.hasOwn(DIRECTION_BY_KEY_CODE, keyCode) ? DIRECTION_BY_KEY_CODE[keyCode] : null;
}

function getWeapon(keyCode: string): WeaponId | null {
  return Object.hasOwn(WEAPON_BY_KEY, keyCode) ? WEAPON_BY_KEY[keyCode] : null;
}

function handleKey(event: KeyboardEvent, isPressed: boolean, isMatchActive: () => boolean): void {
  const weapon = getWeapon(event.code);
  if (weapon && isPressed && isMatchActive()) {
    localInput.weapon = weapon;
    return;
  }
  const direction = getDirection(event.code);
  if (!direction) return;
  const isActive = isMatchActive();
  if (isPressed && !isActive) return;
  if (isActive) event.preventDefault();
  localInput[direction] = isPressed;
}

function updateMousePosition(canvas: HTMLCanvasElement, event: MouseEvent): void {
  const bounds = canvas.getBoundingClientRect();
  if (bounds.width === 0 || bounds.height === 0) return;
  mousePosition.x = (event.clientX - bounds.left) * (ARENA_WIDTH / bounds.width);
  mousePosition.y = (event.clientY - bounds.top) * (ARENA_HEIGHT / bounds.height);
}

function handleMouseButton(event: MouseEvent, isPressed: boolean): void {
  if (event.button !== LEFT_MOUSE_BUTTON) return;
  localInput.isShooting = isPressed;
}

function releaseAllInputs(onInputReleased: () => void): void {
  localInput.up = false;
  localInput.down = false;
  localInput.left = false;
  localInput.right = false;
  localInput.isShooting = false;
  onInputReleased();
}
