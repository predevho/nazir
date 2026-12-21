/**
 * `/preview/numbers` 에서 플레이어를 눌러 보기 위한 테스트 소리. 실제 넘버와 무관하다.
 *
 * 파일을 두지 않고 개발 서버가 요청을 받을 때 만든다. 저장소나 배포물에 음원이 섞이지 않는다.
 * 곡 번호마다 조성·빠르기·화음·가락이 다르고, 같은 번호는 언제나 같은 소리가 난다.
 */
export const SAMPLE_RATE = 44100;
/** 가장 큰 순간의 크기. 1.0 이 한계라 여유를 두어 찢어지지 않는다. */
const PEAK = 0.7;
const BARS = 8;
const TAIL = 3;

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

/** [으뜸음(MIDI), 음계, 분당 박, 마디별 화음 근음(음계 도수, 0부터)] */
const PIECES: [tonic: number, scale: number[], bpm: number, chords: number[]][] = [
  [48, MAJOR, 66, [0, 4, 5, 3, 0, 3, 4, 0]],
  [50, MAJOR, 84, [0, 3, 0, 4, 5, 3, 4, 0]],
  [53, MAJOR, 80, [0, 5, 3, 4, 0, 5, 4, 0]],
  [55, MAJOR, 88, [0, 0, 3, 3, 5, 4, 4, 0]],
  [51, MAJOR, 64, [0, 2, 3, 0, 3, 0, 4, 0]],
  [45, MINOR, 62, [0, 5, 2, 6, 0, 3, 4, 0]],
  [52, MINOR, 68, [0, 3, 6, 2, 5, 3, 4, 0]],
  [47, MINOR, 76, [0, 6, 5, 6, 0, 6, 4, 0]],
  [49, MINOR, 72, [0, 0, 5, 5, 3, 3, 4, 0]],
  [46, MAJOR, 70, [0, 4, 3, 4, 5, 2, 4, 0]],
  [54, MINOR, 74, [0, 2, 6, 3, 5, 2, 4, 0]],
  [56, MAJOR, 60, [3, 0, 4, 5, 3, 0, 4, 0]],
];
export const PIECE_COUNT = PIECES.length;

/** 마디 안 리듬(박). 합은 언제나 4박이다. */
const RHYTHMS = [
  [2, 1, 1],
  [1, 1, 2],
  [1.5, 0.5, 2],
  [1, 0.5, 0.5, 2],
  [3, 1],
];

type Note = { midi: number; at: number; length: number; gain: number };

function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 곡 번호(0부터)의 악보. 왼손은 펼친 화음, 오른손은 화음음에서 시작해 한두 음씩 움직인다. */
export function score(piece: number): { notes: Note[]; seconds: number } {
  const [tonic, scale, bpm, chords] = PIECES[piece];
  const beat = 60 / bpm;
  const pitch = (degree: number) => tonic + 12 * Math.floor(degree / 7) + scale[((degree % 7) + 7) % 7];
  const rnd = random(piece * 7919 + 17);
  const notes: Note[] = [];
  let melody = 9; // 으뜸음 한 옥타브 위의 3도
  for (let bar = 0; bar < BARS; bar++) {
    const start = bar * 4 * beat;
    const root = chords[bar];
    if (bar === BARS - 1) {
      for (const [i, d] of [-7, 0, 4, 7, 9].entries())
        notes.push({ midi: pitch(d), at: start + i * 0.07, length: 4 * beat, gain: 0.45 });
      notes.push({ midi: pitch(14), at: start + 0.4, length: 4 * beat, gain: 0.7 });
      continue;
    }
    const low = root > 3 ? root - 7 : root;
    [low, low + 4, low + 7, low + 9, low + 7, low + 4, low + 7, low + 4].forEach((d, i) =>
      notes.push({ midi: pitch(d), at: start + (i * beat) / 2, length: beat * 1.6, gain: i === 0 ? 0.5 : 0.3 }),
    );
    let at = start;
    for (const [i, length] of RHYTHMS[Math.floor(rnd() * RHYTHMS.length)].entries()) {
      if (i === 0) {
        // 마디 첫 음은 지금 자리에서 가장 가까운 화음음이라 불협이 생기지 않는다
        const tones = [0, 2, 4, 7, 9, 11, 14].map((t) => root + t).filter((d) => d >= 7 && d <= 16);
        const near = tones.filter((d) => d !== melody).sort((a, b) => Math.abs(a - melody) - Math.abs(b - melody));
        melody = near[Math.floor(rnd() * Math.min(2, near.length))];
      } else {
        const move = [-2, -1, 1, 2][Math.floor(rnd() * 4)];
        melody += melody + move < 7 || melody + move > 16 ? -move : move;
      }
      notes.push({ midi: pitch(melody), at, length: length * beat * 1.1, gain: i === 0 ? 0.85 : 0.7 });
      at += length * beat;
    }
  }
  return { notes, seconds: BARS * 4 * beat + TAIL };
}

/** 곡 번호(0부터)의 소리. -1 ~ 1. */
export function renderPiece(piece: number): Float32Array {
  const { notes, seconds } = score(piece);
  const out = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  for (const n of notes) {
    const f0 = 440 * 2 ** ((n.midi - 69) / 12);
    const from = Math.round(n.at * SAMPLE_RATE);
    const release = 0.35;
    const count = Math.min(out.length - from, Math.round((n.length + release) * SAMPLE_RATE));
    for (let h = 1; h <= 7; h++) {
      const f = f0 * h * Math.sqrt(1 + 0.0004 * h * h);
      if (f > 9000) break;
      const amp = n.gain / h ** 1.9;
      const step = (2 * Math.PI * f) / SAMPLE_RATE;
      const fade = Math.exp(-(0.9 + 0.55 * h) * (f0 / 262) ** 0.4 / SAMPLE_RATE);
      // sin 을 매번 부르지 않고 회전으로 이어 간다
      const k = 2 * Math.cos(step);
      let a = -Math.sin(step);
      let b = 0;
      let env = amp;
      for (let i = 0; i < count; i++) {
        const t = i / SAMPLE_RATE;
        const attack = t < 0.008 ? t / 0.008 : 1;
        const off = t > n.length ? Math.max(0, 1 - (t - n.length) / release) : 1;
        out[from + i] += b * env * attack * off;
        const next = k * b - a;
        a = b;
        b = next;
        env *= fade;
      }
    }
  }
  // 방 울림: 짧은 메아리 몇 개를 옅게 되먹인다
  for (const [delay, gain] of [[0.031, 0.16], [0.047, 0.14], [0.083, 0.12]]) {
    const d = Math.round(delay * SAMPLE_RATE);
    for (let i = d; i < out.length; i++) out[i] += out[i - d] * gain;
  }
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const fadeOut = 1.5 * SAMPLE_RATE;
  for (let i = 0; i < out.length; i++) out[i] *= (PEAK / peak) * Math.min(1, (out.length - 1 - i) / fadeOut);
  return out;
}

/** 16비트 모노 WAV. */
export function toWav(samples: Float32Array): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(bytes.buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, SAMPLE_RATE, true);
  v.setUint32(28, SAMPLE_RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, s)) * 32767), true));
  return bytes;
}
