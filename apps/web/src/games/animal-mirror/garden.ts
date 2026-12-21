import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Game } from '@mp/game-kit';

export function garden({ scene, stage }: Game) {
  function layer(w: number, h: number, z: number) {
    const tex = new DynamicTexture('paint', { width: w, height: h }, scene, false);
    const m = MeshBuilder.CreatePlane('illustration', { width: w / 100, height: h / 100 }, scene);
    const mat = new StandardMaterial('unlit', scene);
    mat.disableLighting = true;
    mat.emissiveColor = Color3.Black();
    mat.emissiveTexture = tex;
    stage.glow.addExcludedMesh(m);
    mat.opacityTexture = tex;
    tex.hasAlpha = true;
    m.position.z = z;
    m.material = mat;
    m.isPickable = false;
    return { m, tex, c: tex.getContext() as CanvasRenderingContext2D };
  }
  const { tex, c } = layer(1600, 900, 4);
  const grad = c.createLinearGradient(0, 0, 0, 900);
  ['#291858', '#7547be', '#ff95a2', '#ffdf98'].forEach((v, i) => grad.addColorStop(i / 3, v));
  c.fillStyle = grad;
  c.fillRect(0, 0, 1600, 900);
  function oval(x: number, y: number, w: number, h: number, col: string, a = 0) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, w, h, a, 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < 95; i++)
    oval((i * 317) % 1600, (i * i * 71 + i * 89) % 490, 1 + (i % 3), 1 + (i % 3), '#fff6c6');
  for (let i = 5; i >= 0; i--)
    oval(800, 409, 265 + i * 17, 265 + i * 17, i ? '#ffe57222' : '#ffefbe');
  for (let i = 0; i < 18; i++) {
    const x = (i * 313) % 1640,
      y = 337 + ((i * 89) % 245);
    oval(x, y, 130, 12, '#ffd0ca');
    oval(x + 26, y - 11, 58, 18, '#ffd0ca');
  }
  for (let k = 0; k < 3; k++)
    for (let i = -1; i < 10; i++)
      oval(
        i * 209 + k * 80,
        680 + k * 66,
        221,
        130 + ((i * i * 29) % 148),
        ['#9156aa', '#57448f', '#263e77'][k]!,
      );
  oval(800, 970, 1240, 358, '#237682');
  oval(800, 794, 570, 94, '#20395a');
  oval(800, 766, 570, 91, '#fabb57');
  oval(800, 754, 570, 91, '#5ee7bc');
  oval(800, 756, 525, 76, '#45bcb2');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const x = 800 + s * (760 - i * 17),
        y = 700 + Math.sin(i * 12) * 44 + i * 14;
      oval(x, y, 47, 185 - i * 5, i % 2 ? '#183563' : '#166571', -s * i * 0.08);
      oval(x, y, 6, 149 - i * 5, '#46c6a8', -s * i * 0.08);
    }
    for (let i = 0; i < 11; i++) {
      const x = 800 + s * (780 - i * 34),
        y = 772 + Math.sin(i * 4) * 37 + i * 11;
      for (let j = 0; j < 5; j++)
        oval(
          x + 16 * Math.cos(j * 1.257),
          y + 16 * Math.sin(j * 1.257),
          12,
          12,
          i % 2 ? '#ff7390' : '#fff1ab',
        );
      oval(x, y, 10, 10, '#ffaf39');
    }
  }
  tex.update();
  const hud = layer(500, 178, -4);
  hud.m.position.set(-4.85, 1.2, -4);
  hud.m.scaling.setAll(0.83);
  const a = hud.c;
  a.textAlign = 'center';
  function label(name: string, prompt: string, win: boolean) {
    a.clearRect(0, 0, 500, 178);
    a.fillStyle = win ? '#105c56' : '#271843';
    a.strokeStyle = win ? '#71ffe0' : '#ffd78d';
    a.lineWidth = 6;
    a.beginPath();
    a.roundRect(5, 5, 490, 168, 56);
    a.fill();
    a.stroke();
    a.fillStyle = '#ffdf86';
    a.font = 'bold 29px sans-serif';
    a.fillText(name.toUpperCase(), 250, 59);
    a.fillStyle = 'white';
    a.font = '900 52px sans-serif';
    a.fillText(prompt, 250, 127, 440);
    hud.tex.update();
  }
  const star = layer(68, 68, -3);
  star.c.fillStyle = '#ffdf64';
  star.c.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 16 : 32;
    star.c.lineTo(34 + Math.sin((i * Math.PI) / 5) * r, 34 - Math.cos((i * Math.PI) / 5) * r);
  }
  star.c.fill();
  star.m.setEnabled(false);
  star.tex.update();
  const stars = Array.from({ length: 14 }, (_, i) => star.m.createInstance('star' + i));
  function burst(t: number, x: number) {
    stars.forEach((m, i) => {
      m.setEnabled(t > 0);
      if (t <= 0) return;
      const angle = i * 2.4;
      m.position.set(x + Math.cos(angle) * (4 - 3 * t), Math.sin(angle) * (3 - 2 * t), -3);
      m.rotation.z = angle + t * 4;
      m.scaling.setAll(t * 0.85);
    });
  }
  burst(0, 0);
  const bar = layer(340, 10, -4.1);
  bar.c.fillStyle = '#ffe084';
  bar.c.fillRect(0, 0, 340, 10);
  bar.tex.update();
  bar.m.setEnabled(false);
  function progress(fraction: number) {
    bar.m.setEnabled(true);
    bar.m.scaling.x = 1 - fraction;
    bar.m.position.set(-4.85 - 1.7 * fraction, 0.72, -4.1);
  }
  return { label, burst, progress };
}
