/** Image d'un passage à partager, dessinée sur l'appareil. */
import { coverUrl, type Cover } from "../data";

export type CardStyle = "painting" | "plain";

export interface CardContent {
  /** « Ruth 1:16 ». */
  readonly label: string;
  readonly text: string;
  readonly cover: Cover;
}

const WIDTH = 1080;
const MIN_HEIGHT = 1350;
const MARGIN = 88;
const FONT = '"Geist Variable", system-ui, sans-serif';
const LEADING = 1.3;
const LARGEST = 76;
const SMALLEST = 38;

/** Coupe aux espaces ordinaires : les insécables restent avec leur mot. */
export function wrap(text: string, width: number, measure: (line: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const longer = line === "" ? word : `${line} ${word}`;
    if (line !== "" && measure(longer) > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  return line === "" ? lines : [...lines, line];
}

/** Plus grande taille qui tient. Un long passage garde la plus petite : c'est l'image qui s'allonge, rien n'est coupé. */
export function fitText(text: string, width: number, height: number, measure: (line: string, size: number) => number) {
  for (let size = LARGEST; ; size -= 2) {
    const lines = wrap(text, width, (line) => measure(line, size));
    const needed = lines.length * size * LEADING;
    if (needed <= height || size <= SMALLEST) return { size, lines, height: needed };
  }
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

/** La grande image si elle est là, sinon la moyenne, gardée sur l'appareil. Sans image, la couleur suffit. */
const loadCover = (key: string): Promise<HTMLImageElement | null> =>
  loadImage(coverUrl(key, "l"))
    .catch(() => loadImage(coverUrl(key, "m")))
    .catch(() => null);

export async function drawCard({ label, text, cover }: CardContent, style: CardStyle): Promise<Blob> {
  const font = (size: number, weight: number) => `${weight} ${size}px ${FONT}`;
  const [image, logo] = await Promise.all([
    loadCover(cover.key),
    loadImage("/icon.svg").catch(() => null),
    // Sans la police, celle du système prend le relais.
    document.fonts.load(font(LARGEST, 600), text).catch(() => []),
  ]);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Dessin impossible");

  const painting = style === "painting" && image !== null;
  const top = painting ? 690 : 300;
  const bottom = 210;
  const fitted = fitText(text, WIDTH - 2 * MARGIN, MIN_HEIGHT - top - bottom, (line, size) => {
    context.font = font(size, 600);
    return context.measureText(line).width;
  });
  // Donner sa taille au canevas remet tous ses réglages à zéro.
  canvas.width = WIDTH;
  canvas.height = Math.max(MIN_HEIGHT, Math.ceil(top + fitted.height + bottom));
  context.fillStyle = cover.tint;
  context.fillRect(0, 0, WIDTH, canvas.height);

  const write = (line: string, x: number, y: number, size: number, weight: number, alpha = 1) => {
    context.globalAlpha = alpha;
    context.fillStyle = "#ffffff";
    context.font = font(size, weight);
    context.fillText(line, x, y);
    context.globalAlpha = 1;
  };
  const rounded = (source: HTMLImageElement, x: number, y: number, size: number, radius: number) => {
    context.save();
    context.beginPath();
    context.roundRect(x, y, size, size, radius);
    context.clip();
    context.drawImage(source, x, y, size, size);
    context.restore();
  };

  if (painting) {
    // Le haut du tableau, là où sont les visages, puis un fondu vers sa couleur.
    const shown = 640;
    context.drawImage(image, 0, 0, image.naturalWidth, (image.naturalWidth * shown) / WIDTH, 0, 0, WIDTH, shown);
    const fade = context.createLinearGradient(0, shown - 200, 0, shown);
    fade.addColorStop(0, `${cover.tint}00`);
    fade.addColorStop(1, cover.tint);
    context.fillStyle = fade;
    context.fillRect(0, shown - 200, WIDTH, 201);
    write(label, MARGIN, 640, 44, 600);
  } else {
    if (image) rounded(image, MARGIN, MARGIN, 128, 14);
    const x = image ? MARGIN + 160 : MARGIN;
    write(label, x, MARGIN + 54, 44, 600);
    write("Louis Segond 1910", x, MARGIN + 106, 34, 400, 0.85);
  }

  fitted.lines.forEach((line, index) => write(line, MARGIN, top + fitted.size * (1 + index * LEADING), fitted.size, 600));

  const foot = canvas.height - MARGIN - 72;
  if (logo) rounded(logo, MARGIN, foot, 72, 16);
  write("Bible audio", MARGIN + (logo ? 96 : 0), foot + 50, 40, 600);
  if (painting) {
    context.textAlign = "right";
    write("Louis Segond 1910", WIDTH - MARGIN, foot + 48, 32, 400, 0.85);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Image vide"))), "image/png");
  });
}
