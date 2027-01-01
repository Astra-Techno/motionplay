/** The picture of the two-player test, on a plain 2D canvas of 1280x720. */
import {
  SEATS,
  SEAT_X,
  bodySignature,
  type BodyJoint,
  type BodySide,
  type PairRoundView,
  type SeatView,
  type SlotPick,
} from '@mp/motion-core';
import type { Bubble } from './bubbles';
import { NUMBER } from './words';

export const COLOURS: Readonly<Record<BodySide, string>> = { left: '#ffd23f', right: '#19d9ff' };
const W = 1280;
const H = 720;

const BONES: readonly (readonly [BodyJoint, BodyJoint])[] = [
  ['leftShoulder', 'rightShoulder'],
  ['leftShoulder', 'leftElbow'],
  ['leftElbow', 'leftWrist'],
  ['rightShoulder', 'rightElbow'],
  ['rightElbow', 'rightWrist'],
  ['leftShoulder', 'leftHip'],
  ['rightShoulder', 'rightHip'],
  ['leftHip', 'rightHip'],
  ['leftHip', 'leftKnee'],
  ['leftKnee', 'leftAnkle'],
  ['rightHip', 'rightKnee'],
  ['rightKnee', 'rightAnkle'],
];

export interface LabPicture {
  readonly seats: Readonly<Record<BodySide, SeatView>>;
  readonly picks: Readonly<Record<BodySide, SlotPick>> | null;
  readonly round: PairRoundView;
  readonly bubbles: readonly Bubble[];
  readonly jump: string;
  readonly pops: readonly { readonly bubble: Bubble; readonly age: number }[];
  readonly mirror: boolean;
}

/** A player's joints, moved back into their half when they walked across the room. */
export function inOwnHalf(seat: SeatView): (joint: BodyJoint) => { x: number; y: number } | null {
  const joints = seat.state.joints;
  if (!joints) return () => null;
  const middle = SEAT_X[seat.side];
  const hips = (joints.leftHip.x + joints.rightHip.x) / 2;
  const shift = Math.min(0, middle + 130 - hips) + Math.max(0, middle - 130 - hips);
  return (j) => (joints[j].visible ? { x: joints[j].x + shift, y: joints[j].y } : null);
}

export function drawLab(g: CanvasRenderingContext2D, p: LabPicture): void {
  g.clearRect(0, 0, W, H);
  for (const side of SEATS) {
    const x = side === 'left' ? 0 : W / 2;
    const plays = p.round.phase !== 'playing' || p.round.active.includes(side);
    g.fillStyle = side === 'left' ? '#2a1c4f' : '#14284f';
    g.globalAlpha = plays ? 1 : 0.35;
    g.fillRect(x, 0, W / 2, H);
    drawPlayer(g, p.seats[side]);
    g.globalAlpha = 1;
  }
  g.fillStyle = 'rgb(255 255 255 / 0.35)';
  g.fillRect(W / 2 - 1.5, 0, 3, H);
  if (p.round.phase === 'playing' || p.round.phase === 'paused')
    for (const b of p.bubbles) drawBubble(g, b, p.jump, p.round.active.includes(b.side) ? 1 : 0.35);
  for (const { bubble, age } of p.pops) drawPop(g, bubble, age);
  drawPlaces(g, p);
}

function drawPlayer(g: CanvasRenderingContext2D, seat: SeatView): void {
  const at = inOwnHalf(seat);
  const sure = seat.certainty === 'sure';
  const colour = COLOURS[seat.side];
  g.lineCap = 'round';
  g.lineWidth = 16;
  g.strokeStyle = colour;
  g.globalAlpha *= sure ? 1 : 0.35;
  g.setLineDash(sure ? [] : [4, 26]);
  for (const [a, b] of BONES) {
    const [p, q] = [at(a), at(b)];
    if (!p || !q) continue;
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(q.x, q.y);
    g.stroke();
  }
  g.setLineDash([]);
  for (const j of ['leftWrist', 'rightWrist'] as const) {
    const w = at(j);
    if (w) circle(g, w.x, w.y, 24, '#ffffff');
  }
  const head = at('nose');
  if (head) {
    circle(g, head.x, head.y, 38, colour);
    label(g, String(NUMBER[seat.side]), head.x, head.y + 2, 46, '#1c0b3d');
  }
}

function drawBubble(g: CanvasRenderingContext2D, b: Bubble, jump: string, alpha: number): void {
  g.globalAlpha = alpha;
  const shine = g.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r);
  shine.addColorStop(0, '#ffffff');
  shine.addColorStop(0.3, COLOURS[b.side]);
  shine.addColorStop(1, b.kind === 'jump' ? '#ff5fa8' : '#6b4dff');
  circle(g, b.x, b.y, b.r, shine);
  if (b.kind === 'jump') label(g, jump, b.x, b.y, 30, '#1c0b3d');
  g.globalAlpha = 1;
}

function drawPop(g: CanvasRenderingContext2D, b: Bubble, age: number): void {
  g.globalAlpha = 1 - age;
  g.strokeStyle = COLOURS[b.side];
  g.lineWidth = 8 * (1 - age) + 1;
  g.beginPath();
  g.arc(b.x, b.y, b.r * (1 + age * 0.8), 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = 1;
}

/**
 * A small picture of what the camera sees: where number 1 and number 2 really stand. Whoever watches
 * can compare it with the room; nothing else shows an exchange.
 */
function drawPlaces(g: CanvasRenderingContext2D, p: LabPicture): void {
  const [w, h, x0, y0] = [300, 169, (W - 300) / 2, H - 181];
  g.fillStyle = 'rgb(8 6 32 / 0.8)';
  g.fillRect(x0, y0, w, h);
  g.strokeStyle = 'rgb(255 255 255 / 0.5)';
  g.lineWidth = 2;
  g.strokeRect(x0, y0, w, h);
  if (!p.picks) return;
  for (const side of SEATS) {
    const d = p.picks[side].detection;
    const s = d && bodySignature(d, { minVisibility: 0.3, shoulderToTorso: 1.4, sideOn: true });
    if (!d || !s) continue;
    const across = s.x / (d.sourceWidth / d.sourceHeight);
    const x = x0 + (p.mirror ? 1 - across : across) * w;
    const y = y0 + Math.min(1, Math.max(0, s.y)) * h;
    g.fillStyle = COLOURS[side];
    g.fillRect(x - 9, y, 18, Math.min(y0 + h - y, s.size * 2.4 * h));
    circle(g, x, y - 4, 17, COLOURS[side]);
    label(g, String(NUMBER[side]), x, y - 3, 24, '#1c0b3d');
  }
}

function circle(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string | CanvasGradient,
): void {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function label(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  colour: string,
): void {
  g.fillStyle = colour;
  g.font = `800 ${size}px 'MP Display', 'MP Display Tamil', system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y);
}
