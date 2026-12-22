import type { InviteMotif } from '@/content/numbers';

/**
 * 아직 들려줄 수 없는 곡의 초대 그림. 이미지 자리와 같은 비율(1268:1177)을 절반으로 그렸다.
 * 바탕의 아래쪽 색 #242A2A 는 조작부의 시작색이라 이음매가 보이지 않는다.
 */
const W = 634;
const H = 588;
const GOLD = '#DAC32D';
/** 서버와 브라우저가 같은 글자를 내도록 소수 한 자리로 맞춘다. */
const r = (n: number) => Math.round(n * 10) / 10;

/** 네 갈래로 반짝이는 별. */
function Sparkle({ x, y, size, opacity = 1 }: { x: number; y: number; size: number; opacity?: number }) {
  const k = size * 0.14;
  return (
    <path
      d={`M${x} ${y - size}Q${x + k} ${y - k} ${x + size} ${y}Q${x + k} ${y + k} ${x} ${y + size}Q${x - k} ${y + k} ${x - size} ${y}Q${x - k} ${y - k} ${x} ${y - size}Z`}
      fill={GOLD}
      opacity={opacity}
    />
  );
}

function Dots({ at }: { at: [x: number, y: number, radius: number, opacity: number][] }) {
  return at.map(([x, y, radius, opacity]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={radius} fill={GOLD} opacity={opacity} />);
}

/** 물결치는 오선의 가운데 높이. 음표도 이 값을 따라 줄 위에 앉는다. */
const staffY = (x: number) => 272 - 24 * Math.sin(((x - 50) / 534) * Math.PI * 2);
const wave = (offset: number) =>
  Array.from({ length: 41 }, (_, i) => 50 + i * 13.35)
    .map((x, i) => `${i ? 'L' : 'M'}${r(x)} ${r(staffY(x) + offset)}`)
    .join('');

function Head({ x, y }: { x: number; y: number }) {
  return <ellipse cx={x} cy={y} rx={8.6} ry={6.2} transform={`rotate(-22 ${x} ${y})`} />;
}

/** 줄 위치(step)에 앉은 음표 하나. tail 이면 8분음표의 꼬리를 단다. */
function Note({ x, step, tail = false }: { x: number; step: number; tail?: boolean }) {
  const y = r(staffY(x) + step * 5.5);
  return (
    <g>
      <Head x={x} y={y} />
      <path d={`M${x + 7.6} ${y - 2}V${y - 46}`} stroke={GOLD} strokeWidth={2} />
      {tail && <path d={`M${x + 7.6} ${y - 47}c2 12 17 15 12 33 0-11-6-15-12-18z`} />}
    </g>
  );
}

function Beamed({ x, step }: { x: number; step: number }) {
  const [y1, y2] = [r(staffY(x) + step * 5.5), r(staffY(x + 38) + (step - 2) * 5.5)];
  const [a, c] = [x + 7.6, x + 45.6];
  return (
    <g>
      <Head x={x} y={y1} />
      <Head x={x + 38} y={y2} />
      <path d={`M${a} ${y1 - 2}V${y1 - 44}M${c} ${y2 - 2}V${y2 - 44}`} stroke={GOLD} strokeWidth={2} />
      <path d={`M${a - 1} ${y1 - 46}L${c + 1} ${y2 - 46}v7L${a - 1} ${y1 - 39}z`} />
    </g>
  );
}

/** 5번: 위에서 내려오는 빛과 그 아래로 흐르는 악보. */
function Light() {
  const rays = Array.from({ length: 25 }, (_, i) => {
    const angle = ((6 + i * 7) * Math.PI) / 180;
    const [from, to] = [50, i % 2 ? 104 : i % 4 ? 132 : 164];
    return `M${r(317 + Math.cos(angle) * from)} ${r(74 + Math.sin(angle) * from)}L${r(317 + Math.cos(angle) * to)} ${r(74 + Math.sin(angle) * to)}`;
  });
  return (
    <>
      <defs>
        <radialGradient id="invite-glow" cx="317" cy="74" r="330" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F4E48A" stopOpacity=".42" />
          <stop offset=".35" stopColor={GOLD} stopOpacity=".13" />
          <stop offset="1" stopColor={GOLD} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="invite-beam" x1="0" y1="74" x2="0" y2="470" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F4E48A" stopOpacity=".2" />
          <stop offset="1" stopColor="#F4E48A" stopOpacity="0" />
        </linearGradient>
        <filter id="invite-soft" x="-20%" y="-5%" width="140%" height="110%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <linearGradient id="invite-staff" x1="50" y1="0" x2="584" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={GOLD} stopOpacity="0" />
          <stop offset=".2" stopColor={GOLD} stopOpacity=".6" />
          <stop offset=".8" stopColor={GOLD} stopOpacity=".6" />
          <stop offset="1" stopColor={GOLD} stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#invite-glow)" />
      <path d="M297 74L128 470H506L337 74z" fill="url(#invite-beam)" filter="url(#invite-soft)" />
      <path d={rays.join('')} stroke={GOLD} strokeWidth={1.2} strokeLinecap="round" opacity={0.75} />
      <circle cx={317} cy={74} r={38} stroke={GOLD} strokeWidth={0.8} opacity={0.6} />
      <circle cx={317} cy={74} r={29} stroke={GOLD} strokeWidth={1.4} />
      <Sparkle x={317} y={74} size={21} />
      <path d={[-22, -11, 0, 11, 22].map(wave).join('')} stroke="url(#invite-staff)" strokeWidth={1.1} />
      <g fill={GOLD}>
        <Note x={140} step={2} />
        <Beamed x={206} step={2} />
        <Note x={322} step={0} tail />
        <Beamed x={390} step={1} />
        <Note x={494} step={2} tail />
      </g>
      <Sparkle x={112} y={176} size={9} opacity={0.8} />
      <Sparkle x={530} y={150} size={12} opacity={0.9} />
      <Dots at={[[84, 118, 1.8, 0.6], [168, 128, 1.4, 0.5], [474, 104, 1.6, 0.6], [562, 206, 1.8, 0.5], [70, 330, 1.6, 0.4], [566, 340, 1.6, 0.4]]} />
    </>
  );
}

/** 6번: 별자리 사이에 걸린 초승달과 밤안개. */
function Moon() {
  const crescent = 'M350 82A77.4 77.4 0 1 0 350 222A74 74 0 0 1 350 82Z';
  const hatch = Array.from({ length: 24 }, (_, i) => `M${222 + i * 7} 240l46 -176`).join('');
  return (
    <>
      <defs>
        <radialGradient id="invite-night" cx="300" cy="152" r="320" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8FA0D8" stopOpacity=".3" />
          <stop offset=".5" stopColor="#5C6CA8" stopOpacity=".12" />
          <stop offset="1" stopColor="#5C6CA8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="invite-moon" x1="240" y1="90" x2="350" y2="222" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F4E48A" />
          <stop offset="1" stopColor="#CBA610" />
        </linearGradient>
        <linearGradient id="invite-mist" x1="70" y1="0" x2="564" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={GOLD} stopOpacity="0" />
          <stop offset=".5" stopColor={GOLD} stopOpacity=".55" />
          <stop offset="1" stopColor={GOLD} stopOpacity="0" />
        </linearGradient>
        <clipPath id="invite-crescent">
          <path d={crescent} />
        </clipPath>
      </defs>
      <rect width={W} height={H} fill="url(#invite-night)" />
      <circle cx={317} cy={152} r={100} stroke={GOLD} strokeWidth={0.7} strokeDasharray="1.5 7" strokeLinecap="round" opacity={0.7} />
      <path d={crescent} fill="url(#invite-moon)" />
      <path d={hatch} stroke="#2C0F09" strokeWidth={0.8} opacity={0.28} clipPath="url(#invite-crescent)" />
      {/* 달 끝에 실로 매단 별 */}
      <path d="M350 82V136" stroke={GOLD} strokeWidth={0.9} opacity={0.8} />
      <Sparkle x={350} y={153} size={17} />
      <g stroke={GOLD} strokeWidth={0.8} opacity={0.45}>
        <path d="M78 214L112 150L164 172L196 104L150 66" />
        <path d="M448 92L498 128L486 190L548 226M498 128L560 96" />
      </g>
      <Dots at={[[78, 214, 2.4, 0.9], [112, 150, 3, 1], [164, 172, 2.2, 0.9], [150, 66, 2.4, 0.9], [448, 92, 2.4, 0.9], [486, 190, 2.4, 0.9], [548, 226, 2.2, 0.9], [560, 96, 2.8, 1], [92, 90, 1.4, 0.5], [230, 56, 1.5, 0.5], [404, 58, 1.5, 0.5], [420, 232, 1.5, 0.5], [212, 226, 1.4, 0.5], [530, 160, 1.3, 0.5]]} />
      <Sparkle x={196} y={104} size={11} />
      <Sparkle x={498} y={128} size={13} />
      <path
        d="M70 292C150 268 214 306 300 288S450 268 564 292M120 308C200 290 262 322 344 304S470 292 520 306M190 322C250 310 300 332 360 319S430 312 452 319"
        stroke="url(#invite-mist)"
        strokeWidth={1.3}
        strokeLinecap="round"
      />
    </>
  );
}

export function InviteArt({ motif }: { motif: InviteMotif }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden focusable="false" fill="none" data-motif={motif} className="absolute inset-0 h-full w-full">
      {motif === 'light' ? <Light /> : <Moon />}
      {/* 초대장 테두리. 네 모서리를 안으로 둥글게 파낸 겹선이다. */}
      <path d="M44 22H590A22 22 0 0 0 612 44V544A22 22 0 0 0 590 566H44A22 22 0 0 0 22 544V44A22 22 0 0 0 44 22Z" stroke={GOLD} strokeWidth={1.2} opacity={0.55} />
      <path d="M52 30H582A24 24 0 0 0 604 52V536A24 24 0 0 0 582 558H52A24 24 0 0 0 30 536V52A24 24 0 0 0 52 30Z" stroke={GOLD} strokeWidth={0.6} opacity={0.35} />
      <path d="M237 522H297M337 522H397" stroke={GOLD} strokeWidth={0.9} opacity={0.6} />
      <Sparkle x={317} y={522} size={9} />
    </svg>
  );
}
