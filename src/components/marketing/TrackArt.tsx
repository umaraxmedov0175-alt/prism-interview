/** One flat drawing per track. Each shows something true about how that round works. */

const INK = '#111113';
const PAPER = '#ffffff';
const label = { fontFamily: 'var(--font-sans)', fontWeight: 650, fill: INK } as const;

function Behavioral() {
  const parts = [
    { name: 'Situation and task', share: 25, y: 62, fill: '#ffd9cf' },
    { name: 'Action', share: 60, y: 150, fill: '#ff4a1c' },
    { name: 'Result', share: 15, y: 361, fill: INK },
  ];
  return (
    <>
      <path fill={PAPER} d="M20 20H460V456H150L84 512V456H20Z" />
      {parts.map((p) => (
        <g key={p.name}>
          <rect x="44" y={p.y - 18} width="392" height={p.share * 3.45} fill={p.fill} />
          <text {...label} x="60" y={p.y + 14} fontSize="22" fill={p.fill === INK ? PAPER : INK}>
            {p.name}
          </text>
          <text
            {...label}
            x="420"
            y={p.y + 14}
            fontSize="22"
            textAnchor="end"
            fill={p.fill === INK ? PAPER : INK}
          >
            {p.share}%
          </text>
        </g>
      ))}
      <text {...label} x="44" y="434" fontSize="17">
        Share of a strong answer, 90 to 150 seconds
      </text>
    </>
  );
}

function General() {
  const arc = (from: number, to: number) => {
    const p = (a: number) => [
      240 + 172 * Math.sin((a * Math.PI) / 180),
      250 - 172 * Math.cos((a * Math.PI) / 180),
    ];
    const [a, b] = [p(from), p(to)].map((q) => q.map((n) => n.toFixed(1)).join(' '));
    return `M${a}A172 172 0 0 1 ${b}`;
  };
  return (
    <>
      <circle cx="240" cy="250" r="230" fill={PAPER} />
      <path d={arc(3, 117)} stroke={INK} strokeWidth="58" fill="none" />
      <path d={arc(123, 237)} stroke="#ffb81c" strokeWidth="58" fill="none" />
      <path d={arc(243, 357)} stroke="#8a8a86" strokeWidth="58" fill="none" />
      <text {...label} x="240" y="272" fontSize="104" fontWeight="800" textAnchor="middle">
        90
      </text>
      <text {...label} x="240" y="306" fontSize="20" textAnchor="middle">
        seconds
      </text>
      <text {...label} x="389" y="172" fontSize="19" textAnchor="middle" fill={PAPER}>
        Now
      </text>
      <text {...label} x="240" y="429" fontSize="19" textAnchor="middle">
        Past
      </text>
      <text {...label} x="91" y="172" fontSize="19" textAnchor="middle">
        Next
      </text>
    </>
  );
}

function Software() {
  const code = [
    'function twoSum(nums, target) {',
    '  const seen = new Map();',
    '  for (const [i, n] of nums.entries()) {',
    '    const j = seen.get(target - n);',
    '    if (j !== undefined) return [j, i];',
    '    seen.set(n, i);',
    '  }',
    '}',
  ];
  return (
    <>
      <rect x="0" y="40" width="480" height="330" fill={INK} />
      {code.map((line, i) => (
        <g
          key={i}
          fontFamily="var(--font-mono)"
          fontSize="17.5"
          style={{ fontVariantLigatures: 'none' }}
        >
          <text x="18" y={82 + i * 35} fill="#77777d">
            {i + 1}
          </text>
          <text x="46" y={82 + i * 35} fill="#f3f3f0" xmlSpace="preserve">
            {line}
          </text>
        </g>
      ))}
      <rect x="150" y="346" width="330" height="136" fill={PAPER} />
      {['Finds a pair', 'Handles repeats', 'Runs in one pass'].map((t, i) => (
        <g key={t}>
          <path
            d={`M172 ${383 + i * 36}l7 8 14-17`}
            stroke="#11734a"
            strokeWidth="4.5"
            fill="none"
          />
          <text {...label} x="208" y={390 + i * 36} fontSize="20">
            {t}
          </text>
        </g>
      ))}
    </>
  );
}

function Systems() {
  const boxes = [
    { t: 'Clients', x: 0, y: 60, w: 150, fill: PAPER },
    { t: 'Gateway', x: 236, y: 60, w: 190, fill: PAPER },
    { t: 'Limiter', x: 236, y: 220, w: 190, fill: '#ffb81c' },
    { t: 'Service', x: 0, y: 380, w: 190, fill: PAPER },
    { t: 'Redis', x: 290, y: 380, w: 190, fill: INK },
  ];
  return (
    <>
      <g stroke={PAPER} strokeWidth="5" fill="none">
        <path d="M150 105H236M331 150V220M385 310V380" />
        <path d="M262 310V425H190" />
      </g>
      {boxes.map((b) => (
        <g key={b.t}>
          <rect x={b.x} y={b.y} width={b.w} height="90" fill={b.fill} />
          <text
            {...label}
            x={b.x + b.w / 2}
            y={b.y + 54}
            fontSize="26"
            textAnchor="middle"
            fill={b.fill === INK ? PAPER : INK}
          >
            {b.t}
          </text>
        </g>
      ))}
      <text {...label} x="0" y="272" fontSize="21" fill={PAPER}>
        What if this fails?
      </text>
      <path d="M182 266H226" stroke={PAPER} strokeWidth="3" strokeDasharray="5 5" />
    </>
  );
}

function Consulting() {
  // Exhibit 1 of the Northstar Roasters case in the case library, in $M.
  const y = (n: number) => 420 - n * 13.6;
  const bars = [
    { t: 'Before', from: 0, to: 13.2, fill: INK, v: '13.2' },
    { t: 'Sales', from: 13.2, to: 23.1, fill: '#1fb573', v: '+9.9' },
    { t: 'Beans', from: 16.5, to: 23.1, fill: '#ff4a1c', v: '-6.6' },
    { t: 'Labor', from: 10.9, to: 16.5, fill: '#ff4a1c', v: '-5.6' },
    { t: 'Now', from: 0, to: 10.8, fill: '#7a3ff2', v: '10.8' },
  ];
  return (
    <>
      <rect x="0" y="20" width="480" height="470" fill={PAPER} />
      <text {...label} x="24" y="58" fontSize="21">
        Operating profit, $M
      </text>
      {bars.map((b, i) => (
        <g key={b.t}>
          <rect x={24 + i * 88} y={y(b.to)} width="80" height={y(b.from) - y(b.to)} fill={b.fill} />
          <text {...label} x={64 + i * 88} y={y(b.to) - 9} fontSize="21" textAnchor="middle">
            {b.v}
          </text>
          <text {...label} x={64 + i * 88} y="444" fontSize="18" textAnchor="middle">
            {b.t}
          </text>
        </g>
      ))}
      <text {...label} x="24" y="474" fontSize="14.5" fontWeight="500">
        Other costs changed profit by -0.1.
      </text>
    </>
  );
}

const ART: Record<string, () => React.ReactNode> = {
  behavioral: Behavioral,
  'general-hr': General,
  'software-engineering': Software,
  'system-design': Systems,
  consulting: Consulting,
};

export function TrackArt({ slug }: { slug: string }) {
  const Drawing = ART[slug];
  return (
    <svg viewBox="0 0 480 520" className="block h-full w-full" aria-hidden="true">
      <Drawing />
    </svg>
  );
}
