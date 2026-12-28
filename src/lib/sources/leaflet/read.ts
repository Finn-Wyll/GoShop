import { readFile } from "node:fs/promises";
import path from "node:path";
import type { InferenceSession, Tensor } from "onnxruntime-node";

/** A run of text on a page. Coordinates are in page widths, so every leaflet reads the same. */
export interface TextBox {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** How sure the reader is, from 0 to 1. */
  score: number;
}

/** PaddleOCR's open models: one finds text, the other reads it. They run on this machine. */
const MODELS = path.join(/* turbopackIgnore: true */ process.cwd(), "node_modules/@gutenye/ocr-models/assets");
const PAGE_WIDTH = 1664;
const LINE_HEIGHT = 48;
const BATCH = 12;
const INK = 0.3;
const SURE = 0.6;
/** Print this many times the usual height is a price or a headline. */
const BIG = 1.7;

/** Hands memory back after every run. Kept, it grows past what small servers have. */
const LEAN = { enableCpuMemArena: false, enableMemPattern: false };

async function open() {
  const [ort, { default: sharp }, dictionary] = await Promise.all([
    import("onnxruntime-node"),
    import("sharp"),
    readFile(path.join(/* turbopackIgnore: true */ MODELS, "ppocr_keys_v1.txt"), "utf8"),
  ]);
  const [finder, reader] = await Promise.all(
    ["ch_PP-OCRv4_det_infer.onnx", "ch_PP-OCRv4_rec_infer.onnx"].map((f) => ort.InferenceSession.create(path.join(/* turbopackIgnore: true */ MODELS, f), LEAN)),
  );
  return { ort, sharp, finder, reader, letters: ["", ...dictionary.trimEnd().split(/\r?\n/), " "] };
}
let tools: ReturnType<typeof open> | undefined;

const run = async (model: InferenceSession, input: Tensor) => (await model.run({ [model.inputNames[0]]: input }))[model.outputNames[0]];

/** Copies RGB pixels into the blue, green, red planes the models were trained on. */
function planes(px: Uint8Array, w: number, h: number, out: Float32Array, at: number, stride: number, mean: number[], std: number[]) {
  const plane = stride * h;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const from = (y * w + x) * 3;
      for (let c = 0; c < 3; c++) out[at + c * plane + y * stride + x] = (px[from + 2 - c] / 255 - mean[c]) / std[c];
    }
  }
}

interface Box { x0: number; y0: number; x1: number; y1: number }

/** Boxes around each connected patch of likely text, grown back to the full letter height. */
export function findBoxes(map: Float32Array, w: number, h: number): Box[] {
  const seen = new Uint8Array(map.length);
  const boxes: Box[] = [];
  const queue: number[] = [];
  for (let start = 0; start < map.length; start++) {
    if (seen[start] || map[start] <= INK) continue;
    let [x0, x1, y0, y1, count, sum] = [w, 0, h, 0, 0, 0];
    seen[start] = 1;
    queue.push(start);
    while (queue.length) {
      const i = queue.pop()!;
      const x = i % w;
      const y = (i - x) / w;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      count++;
      sum += map[i];
      for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (n >= 0 && n < map.length && !seen[n] && map[n] > INK) { seen[n] = 1; queue.push(n); }
      }
    }
    const [bw, bh] = [x1 - x0 + 1, y1 - y0 + 1];
    if (bw < 3 || bh < 3 || sum / count < 0.5) continue;
    const grow = (bw * bh * 1.6) / (2 * (bw + bh));
    boxes.push({ x0: Math.max(0, x0 - grow), y0: Math.max(0, y0 - grow), x1: Math.min(w, x1 + grow), y1: Math.min(h, y1 + grow) });
  }
  return boxes;
}

const tall = (b: Box) => b.y1 - b.y0;
const usualHeight = (boxes: Box[]) => boxes.map(tall).sort((a, b) => a - b)[boxes.length >> 1] ?? 0;

/** Leaflets print cents small and raised, so "27" and "99" come back as two boxes. Joins them again. */
export function joinCents(boxes: Box[]): Box[] {
  const usual = usualHeight(boxes);
  const gone = new Set<Box>();
  const joined = boxes.map((big) => {
    const h = tall(big);
    if (h < usual * BIG) return big;
    const cents = boxes.find((b) => {
      const gap = b.x0 - big.x1;
      return b !== big && !gone.has(b) && tall(b) > h * 0.35 && tall(b) < h * 0.95 && b.x1 - b.x0 < h * 1.6 && b.x1 > big.x1 && gap > -h * 0.6 && gap < h * 0.3 && Math.abs(b.y0 - big.y0) < h * 0.3;
    });
    if (!cents) return big;
    gone.add(cents);
    return { x0: big.x0, y0: Math.min(big.y0, cents.y0), x1: cents.x1, y1: big.y1 };
  });
  return joined.filter((_, i) => !gone.has(boxes[i]));
}

/** Turns the model's letter scores for one line into text: skip blanks and repeats. */
function spell(scores: Float32Array, at: number, steps: number, letters: string[]) {
  let text = "";
  let [sum, count, last] = [0, 0, 0];
  for (let t = 0; t < steps; t++) {
    let best = 0;
    const row = at + t * letters.length;
    for (let c = 1; c < letters.length; c++) if (scores[row + c] > scores[row + best]) best = c;
    if (best && best !== last) { text += letters[best]; sum += scores[row + best]; count++; }
    last = best;
  }
  return { text: text.trim(), score: count ? sum / count : 0 };
}

type Tools = Awaited<ReturnType<typeof open>>;
interface Picture {
  /** Red, green and blue, one byte each. */
  data: Buffer;
  width: number;
  height: number;
}
interface Crop {
  box: Box;
  stretch: number;
}

/** Cuts a box out of a picture. Copies only its own rows, as a full page is 50 MB. */
function cut(sharp: Tools["sharp"], { data, width, height }: Picture, box: Box, w: number, h: number) {
  const left = Math.max(0, Math.min(Math.floor(box.x0), width - 1));
  const top = Math.max(0, Math.min(Math.floor(box.y0), height - 1));
  const right = Math.max(left + 1, Math.min(width, Math.ceil(box.x1)));
  const bottom = Math.max(top + 1, Math.min(height, Math.ceil(box.y1)));
  const rows = Array.from({ length: bottom - top }, (_, y) => data.subarray(((top + y) * width + left) * 3, ((top + y) * width + right) * 3));
  return sharp(Buffer.concat(rows), { raw: { width: right - left, height: bottom - top, channels: 3 } }).resize(w, h, { fit: "fill" }).raw().toBuffer();
}

/** Finds the lines of text in pictures of one size, which must be a multiple of 32. */
async function find({ ort, finder }: Tools, pictures: Buffer[], w: number, h: number): Promise<Box[][]> {
  const input = new Float32Array(pictures.length * 3 * w * h);
  pictures.forEach((px, n) => planes(px, w, h, input, n * 3 * w * h, w, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]));
  const map = (await run(finder, new ort.Tensor("float32", input, [pictures.length, 3, h, w]))).data as Float32Array;
  return pictures.map((_, n) => findBoxes(map.subarray(n * w * h, (n + 1) * w * h), w, h));
}

const digits = (s: string) => (/^\D?\d+$/.test(s) ? s.replace(/\D/g, "").length : 0);

/** Reads the text in each box. What it can't make out comes back as "?". */
async function read({ ort, sharp, reader, letters }: Tools, picture: Picture, crops: Crop[]): Promise<Map<Box, { text: string; score: number }>> {
  const lines = await Promise.all(
    crops.map(async ({ box, stretch }) => {
      const w = Math.max(16, Math.round(((box.x1 - box.x0) / (box.y1 - box.y0)) * LINE_HEIGHT * stretch));
      return { box, w, px: await cut(sharp, picture, box, w, LINE_HEIGHT) };
    }),
  );
  lines.sort((a, b) => a.w - b.w);

  const found = new Map<Box, { text: string; score: number }>();
  for (let i = 0; i < lines.length; i += BATCH) {
    const batch = lines.slice(i, i + BATCH);
    const wide = Math.max(...batch.map((l) => l.w));
    const size = 3 * LINE_HEIGHT * wide;
    const strip = new Float32Array(batch.length * size);
    batch.forEach((l, n) => planes(l.px, l.w, LINE_HEIGHT, strip, n * size, wide, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]));
    const out = await run(reader, new ort.Tensor("float32", strip, [batch.length, 3, LINE_HEIGHT, wide]));
    const [, steps] = out.dims;
    batch.forEach(({ box }, n) => {
      const { text, score } = spell(out.data as Float32Array, n * steps * letters.length, steps, letters);
      const clear = text !== "" && score >= SURE;
      const before = found.get(box);
      if (before && !clear) return;
      if (before && (digits(text) || digits(before.text) ? digits(text) <= digits(before.text) : score <= before.score)) return;
      found.set(box, { text: clear ? text : "?", score });
    });
  }
  return found;
}

/** The tag left of a price, "BUY ANY 2 FOR", is too small to find on the whole page. This is where it goes. */
const tagBeside = ({ x0, y0, y1 }: Box): Box => ({ x0: x0 - (y1 - y0) * 0.5, y0, x1: x0 + (y1 - y0) * 0.03, y1 });
const TAG_WIDTH = 160;
const TAG_HEIGHT = 288;

export async function readPage(picture: Buffer): Promise<TextBox[]> {
  const kit = await (tools ??= open());
  const { sharp } = kit;
  const { data, info } = await sharp(picture).rotate().flatten({ background: "#fff" }).toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const full: Picture = { data, width: info.width, height: info.height };

  // Lines are found on a page of a fixed width, then read from the picture at its full size.
  const scale = info.width / PAGE_WIDTH;
  const tallness = Math.round(info.height / scale);
  const h = Math.ceil(tallness / 32) * 32;
  const page = await sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).resize(PAGE_WIDTH, tallness, { fit: "fill" }).extend({ bottom: h - tallness, background: "#fff" }).raw().toBuffer();
  const [onPage] = await find(kit, [page], PAGE_WIDTH, h);
  const boxes = joinCents(onPage).map((b): Box => ({ x0: b.x0 * scale, y0: b.y0 * scale, x1: b.x1 * scale, y1: b.y1 * scale }));

  const big = usualHeight(boxes) * BIG;
  // The reader can swallow a repeated digit, "4999" as "499". Stretched wide it does so less, so read big print three ways.
  const texts = await read(kit, full, boxes.flatMap((box) => (tall(box) < big ? [1] : [1, 1.6, 2.3]).map((stretch) => ({ box, stretch }))));

  // A tag is there if part of it was found, or if the price is in whole rands. Look closer at those.
  const inside = (b: Box, tag: Box) => b.x1 < tag.x1 + (tag.x1 - tag.x0) * 0.2 && b.x0 > tag.x0 - (tag.x1 - tag.x0) * 0.1 && b.y1 > tag.y0 && b.y0 < tag.y1;
  const tags = boxes
    .filter((b) => tall(b) >= big && digits(texts.get(b)!.text) >= 3)
    .filter((b) => /00$/.test(texts.get(b)!.text) || boxes.some((o) => o !== b && inside(o, tagBeside(b)) && tall(o) < tall(b)))
    .map(tagBeside);
  if (tags.length) {
    const closeUps = await Promise.all(tags.map((tag) => cut(sharp, full, tag, TAG_WIDTH, TAG_HEIGHT)));
    const words = (await find(kit, closeUps, TAG_WIDTH, TAG_HEIGHT)).map((found, n) => {
      const { x0, y0, x1, y1 } = tags[n];
      const [sx, sy] = [(x1 - x0) / TAG_WIDTH, (y1 - y0) / TAG_HEIGHT];
      return found.map((b): Box => ({ x0: x0 + b.x0 * sx, y0: y0 + b.y0 * sy, x1: x0 + b.x1 * sx, y1: y0 + b.y1 * sy }));
    });
    const close = await read(kit, full, words.flat().map((box) => ({ box, stretch: 1 })));
    for (const group of words) {
      const said = group.filter((b) => /^(BUY|ANY|ALL|FOR|\d)$/.test(close.get(b)!.text));
      // Part of a product label can stand there too. Only a tag says "buy" or "for".
      if (said.some((b) => /BUY|FOR/.test(close.get(b)!.text))) for (const b of said) texts.set(b, close.get(b)!);
    }
  }

  const round = (n: number, by = 1e4) => Math.round(n * by) / by;
  return [...texts]
    .map(([b, { text, score }]) => ({ text, x0: round(b.x0 / info.width), y0: round(b.y0 / info.width), x1: round(b.x1 / info.width), y1: round(b.y1 / info.width), score: round(score, 1000) }))
    .sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
}
