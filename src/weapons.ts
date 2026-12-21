import type { WeaponId } from './types';

export interface WeaponOption {
  id: WeaponId;
  label: string;
  description: string;
}

export const DEFAULT_WEAPON: WeaponId = 'PISTOL';

export const WEAPON_OPTIONS: readonly WeaponOption[] = [
  { id: 'PISTOL', label: 'Pistola', description: 'Bilanciata: cadenza media, danno medio' },
  { id: 'RIFLE', label: 'Fucile', description: 'Cadenza alta, danno basso' },
  { id: 'SHOTGUN', label: 'Fucile a pompa', description: 'Danno alto, cadenza lenta' },
  { id: 'PLASMA', label: 'Plasma', description: 'Danno medio, colpi veloci' },
  { id: 'SNIPER', label: 'Cecchino', description: 'Danno massimo, un colpo ogni secondo' },
];

export function isWeaponId(value: unknown): value is WeaponId {
  return typeof value === 'string' && WEAPON_OPTIONS.some((option) => option.id === value);
}

export function getWeaponOption(weapon: WeaponId): WeaponOption {
  return WEAPON_OPTIONS.find((option) => option.id === weapon) ?? WEAPON_OPTIONS[0];
}
