export type Category = 'passive' | 'attack' | 'movement' | 'ultimate';
export type Affinity = 'heaven' | 'hell' | 'abyss' | 'neutral';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type Realm = 'heaven' | 'hell';

/** Simple shared input state written by the HUD (touch/keyboard) and read by the game. */
export interface InputState {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  aiming: boolean;
  dashQueued: boolean;
  ultQueued: boolean;
}

export const createInputState = (): InputState => ({
  moveX: 0, moveY: 0, aimX: 0, aimY: 0, aiming: false, dashQueued: false, ultQueued: false,
});
