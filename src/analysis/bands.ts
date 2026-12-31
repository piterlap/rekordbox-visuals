export interface Bands { bass: number; mid: number; high: number }

const FLOOR_DB = -100;
const RANGES = { bass: [20, 150], mid: [150, 2500], high: [2500, 12000] } as const;

/** Band levels 0..1 from AnalyserNode.getFloatFrequencyData (dB per bin). */
export function bandLevels(db: Float32Array, sampleRate: number): Bands {
  const hzPerBin = sampleRate / 2 / db.length;
  const level = ([lo, hi]: readonly [number, number]) => {
    let power = 0;
    for (let i = Math.max(1, Math.ceil(lo / hzPerBin)); i < db.length && i * hzPerBin < hi; i++) {
      const v = db[i]!;
      if (v > FLOOR_DB) power += 10 ** (v / 10);
    }
    if (power === 0) return 0;
    return Math.min(1, Math.max(0, (10 * Math.log10(power) + 70) / 70)); // -70..0 dB
  };
  return { bass: level(RANGES.bass), mid: level(RANGES.mid), high: level(RANGES.high) };
}

export function rmsDb(samples: Float32Array): number {
  let sum = 0;
  for (const s of samples) sum += s * s;
  if (sum === 0) return FLOOR_DB;
  return Math.max(FLOOR_DB, 10 * Math.log10(sum / samples.length));
}
