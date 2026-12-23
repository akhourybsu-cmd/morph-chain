// The same four-point glint appears on the boxes, board margins and prizes.
function Glint({ x, y, size, fill }: { x: number; y: number; size: number; fill: string }) {
  return <path transform={`translate(${x} ${y}) scale(${size / 32})`}
    d="M0-16Q2-2 14 0Q2 3 0 16Q-3 3-14 0Q-3-3 0-16Z" fill={fill} vectorEffect="non-scaling-stroke" />;
}

export function PageMargins() {
  return <div aria-hidden="true" className="page-margins">
    <svg viewBox="0 0 175 430">
      <path d="M-16 258C119 300 35 167 9 217S146 253 108 100" strokeDasharray="4 9" strokeWidth="2" />
      <g transform="translate(70 82) rotate(-19)">
        <rect width="54" height="54" rx="12" y="4" fill="currentColor" />
        <rect width="54" height="54" rx="12" fill="var(--mint)" />
        <path d="m13 37 6-22h4l5 13 5-13h4l5 22" strokeWidth="6" />
      </g>
      <Glint x={45} y={67} size={23} fill="var(--gold)" />
      <Glint x={107} y={301} size={34} fill="var(--lilac)" />
      <path d="m111 44 3-12m8 16 9-9M69 350l16 6m-11-11 6 16" />
    </svg>
    <svg viewBox="0 0 175 430">
      <path d="M191 124C52 53 13 235 117 204S59 151 64 284" strokeDasharray="4 9" strokeWidth="2" />
      <g transform="translate(54 263) rotate(14)">
        <rect width="55" height="55" rx="12" y="4" fill="currentColor" />
        <rect width="55" height="55" rx="12" fill="var(--lilac)" />
        <path d="M25 8 13 30h13l-6 17 24-26H31l9-13Z" fill="var(--gold)" />
      </g>
      <Glint x={82} y={48} size={31} fill="var(--mint)" />
      <Glint x={125} y={264} size={20} fill="var(--gold)" />
      <path d="m117 72 13 4m-4-10-5 15M57 344l-5 10m-6-15-10 6" />
    </svg>
  </div>;
}

export function Medallion({ grid, diamond, fresh }: { grid: boolean; diamond: boolean; fresh: boolean }) {
  return <svg viewBox="0 0 200 94" className={"medallion" + (fresh ? " newly-won" : "")} fill="none"
    stroke="#1d1c2b" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <g className="prize-sparks">
      <Glint x={31} y={40} size={27} fill="var(--gold)" />
      <Glint x={151} y={21} size={20} fill="var(--mint)" />
      <Glint x={171} y={54} size={28} fill="var(--gold)" />
      <Glint x={52} y={71} size={15} fill="var(--lilac)" />
      <path d="M56 25l-6-9m-7 12 9 4m94 36 9 5m-16 2 4 8" stroke="var(--text)" strokeWidth="3.5" />
    </g>
    <g className="medallion-face">
      <path d="M83 53 68 88l17-5 10 9 7-31m16-9 14 36-18-5-10 9-7-31" fill="var(--accent)" />
      <circle cx="100" cy="43" r="36" fill="#be792b" />
      <circle cx="100" cy="39" r="36" fill="#ffcf45" />
      <path d="M70 35a31 31 0 0 1 31-27" stroke="#fff6c2" strokeWidth="4" />
      <circle cx="100" cy="39" r="26" fill="#ffed95" strokeWidth="2.1" />
      {grid ? <g transform="rotate(8 100 39)">
        {["#83e4bb","#89d5ff","#c3acff","#ffa4cf"].map((color,i) =>
          <rect key={color} x={84 + (i%2)*18} y={23 + Math.floor(i/2)*18} width="14" height="14" rx="4" fill={color} />)}
      </g> : diamond ? <>
        <path d="M80 34 88 24H112L120 34 100 56Z" fill="#7ce3ee" />
        <path d="M80 34H120M99 25 92 34 100 56 108 34 100 25" fill="#d5ffff" strokeWidth="1.8" />
      </> : <path d="m100 19 6 12 14 2-10 10 2 13-12-6-12 6 2-13-10-10 14-2Z" fill="var(--mint)" />}
    </g>
  </svg>;
}
