/** 50 ms de silence, WAV 8 kHz mono 8 bits : sert à débloquer l'élément audio pendant un geste. */
function silentWav(): string {
  const samples = 400;
  const text = (value: string) => [...value].map((c) => c.charCodeAt(0));
  const int = (value: number, size: 2 | 4) => Array.from({ length: size }, (_, i) => (value >> (8 * i)) & 0xff);
  const bytes = [
    ...text("RIFF"), ...int(36 + samples, 4), ...text("WAVE"),
    ...text("fmt "), ...int(16, 4), ...int(1, 2), ...int(1, 2),
    ...int(8000, 4), ...int(8000, 4), ...int(1, 2), ...int(8, 2),
    ...text("data"), ...int(samples, 4), ...new Array<number>(samples).fill(128),
  ];
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...bytes))}`;
}

export const SILENCE = silentWav();
