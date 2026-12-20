// Original looping river noise, canopy calls and a soft wooden percussion ostinato.
import { writeFileSync } from 'node:fs';
const rate = 22050,
  data = Buffer.alloc(44 + rate * 8 * 2);
data.write('RIFF');
data.writeUInt32LE(data.length - 8, 4);
data.write('WAVEfmt ', 8);
data.writeUInt32LE(16, 16);
data.writeUInt16LE(1, 20);
data.writeUInt16LE(1, 22);
data.writeUInt32LE(rate, 24);
data.writeUInt32LE(rate * 2, 28);
data.writeUInt16LE(2, 32);
data.writeUInt16LE(16, 34);
data.write('data', 36);
data.writeUInt32LE(data.length - 44, 40);
let seed = 1,
  flow = 0;
const notes = [262, 392, 523, 392, 330, 294, 196, 294, 262, 330, 440, 523, 392, 294, 330, 196];
for (let i = 0; i < rate * 8; i++) {
  const t = i / rate,
    a = t % 0.5,
    b = (t + 1) % 4,
    c = b % 0.21;
  seed = (seed * 16807) % 2147483647;
  flow = 0.9 * flow + 0.1 * (seed / 2147483647 - 0.5);
  const chirp =
    b < 0.63 ? Math.sin(6.283 * c * (1740 + 1750 * c)) * Math.sin((Math.PI * c) / 0.21) ** 3 : 0;
  const phase = 2 * Math.PI * a * notes[Math.floor(t * 2)];
  const wood = (Math.sin(phase) + 0.3 * Math.sin(phase * 3)) * Math.exp(-10 * a);
  data.writeInt16LE(Math.round(4200 * wood + 5200 * flow + 1150 * chirp), 44 + i * 2);
}
writeFileSync(
  new URL('../apps/web/src/games/jungle-guardians/assets/forest.wav', import.meta.url),
  data,
);
