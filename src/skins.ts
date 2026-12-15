import type { PlayerSkin } from './types';
import knightImageUrl from '../assets/knight.svg?url';
import rangerImageUrl from '../assets/ranger.svg?url';
import mageImageUrl from '../assets/mage.svg?url';
import robotImageUrl from '../assets/robot.svg?url';

export interface SkinOption {
  id: PlayerSkin;
  label: string;
  imageUrl: string;
}

export const DEFAULT_SKIN: PlayerSkin = 'KNIGHT';

export const SKIN_OPTIONS: readonly SkinOption[] = [
  { id: 'KNIGHT', label: 'Cavaliere', imageUrl: knightImageUrl },
  { id: 'RANGER', label: 'Esploratore', imageUrl: rangerImageUrl },
  { id: 'MAGE', label: 'Mago', imageUrl: mageImageUrl },
  { id: 'ROBOT', label: 'Robot', imageUrl: robotImageUrl },
];

const skinImages = new Map<PlayerSkin, HTMLImageElement>();

export function isPlayerSkin(value: unknown): value is PlayerSkin {
  if (typeof value !== 'string') return false;
  for (const option of SKIN_OPTIONS) {
    if (option.id === value) return true;
  }
  return false;
}

export function getSkinImageUrl(skin: PlayerSkin): string {
  return findSkinOption(skin).imageUrl;
}

export function getSkinImage(skin: PlayerSkin): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const existingImage = skinImages.get(skin);
  if (existingImage !== undefined) return existingImage;
  const image = new Image();
  image.src = getSkinImageUrl(skin);
  skinImages.set(skin, image);
  return image;
}

function findSkinOption(skin: PlayerSkin): SkinOption {
  for (const option of SKIN_OPTIONS) {
    if (option.id === skin) return option;
  }
  return SKIN_OPTIONS[0];
}
