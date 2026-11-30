/** All player statistics. Evolutions modify a fresh copy of the base stats each time the build changes. */
export interface Stats {
  maxHp: number;
  moveSpeed: number;      // world units / s
  damage: number;         // multiplier applied to every player damage source
  attackSpeed: number;    // multiplier: higher = faster weapon cooldowns
  range: number;          // multiplier for weapon reach / radius
  regen: number;          // hp per second
  armor: number;          // 0..0.75 fraction of damage blocked
  critChance: number;     // 0..1
  critMult: number;
  xpGain: number;         // multiplier
  pickupRadius: number;   // world units, food magnet range
  dashCooldown: number;   // seconds
  dashPower: number;      // multiplier on dash distance
  size: number;           // visual & hitbox scale
  lifesteal: number;      // fraction of damage dealt healed
  cooldownMult: number;   // multiplier on ultimate cooldowns (lower = faster)
  healing: number;        // multiplier on all healing received
  dashCharges: number;    // dashes stored
  shieldCharges: number;  // hits blocked completely (recharge over time)
  shieldCooldown: number; // seconds per shield charge
}

export const baseStats = (): Stats => ({
  maxHp: 100,
  moveSpeed: 150,
  damage: 1,
  attackSpeed: 1,
  range: 1,
  regen: 0,
  armor: 0,
  critChance: 0.05,
  critMult: 1.75,
  xpGain: 1,
  pickupRadius: 56,
  dashCooldown: 2.4,
  dashPower: 1,
  size: 1,
  lifesteal: 0,
  cooldownMult: 1,
  healing: 1,
  dashCharges: 1,
  shieldCharges: 0,
  shieldCooldown: 12,
});

export const clampStats = (s: Stats): Stats => {
  s.armor = Math.min(0.75, Math.max(0, s.armor));
  s.critChance = Math.min(0.9, Math.max(0, s.critChance));
  s.dashCooldown = Math.max(0.5, s.dashCooldown);
  s.attackSpeed = Math.max(0.2, s.attackSpeed);
  s.cooldownMult = Math.max(0.35, s.cooldownMult);
  s.size = Math.min(2.4, Math.max(0.6, s.size));
  s.dashCharges = Math.max(1, Math.round(s.dashCharges));
  s.shieldCharges = Math.max(0, Math.round(s.shieldCharges));
  s.shieldCooldown = Math.max(3, s.shieldCooldown);
  s.moveSpeed = Math.max(70, s.moveSpeed);
  // healing bonuses multiply together, so soften the total: +100% → +50%, +200% → +67%, never above +100%
  // (penalties such as the Withering Descent still apply in full)
  if (s.healing > 1) s.healing = 1 + (s.healing - 1) / s.healing;
  return s;
};
