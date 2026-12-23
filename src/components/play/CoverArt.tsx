import { shade } from "@/lib/grid/colors";

// A playable example on each box. The connecting strokes run behind the
// letters, just as they do on the board.
function Spark({ x, y, size, color = "#ffdb56", turn = 0 }: {
  x: number; y: number; size: number; color?: string; turn?: number;
}) {
  return <path transform={"translate(" + x + " " + y + ") rotate(" + turn + ") scale(" + size / 40 + ")"}
    d="M0-20 Q3-4 18 0 Q3 3 0 20 Q-3 4-18 0 Q-3-3 0-20Z"
    strokeWidth={Math.max(2.4, 90 / size)} fill={color} />;
}

function Key({ x, y, letter, color, size = 54 }: {
  x: number; y: number; letter: string; color: string; size?: number;
}) {
  return <g transform={"translate(" + x + " " + y + ")"}>
    <rect y="7" width={size} height={size} rx="10" fill="#1d1c2b" />
    <rect y="4" width={size} height={size} rx="10" fill={color} />
    <rect y="4" width={size} height={size} rx="10" fill="#211548" opacity=".16" />
    <rect width={size} height={size} rx="10" fill={color} />
    <path d={"M6 13 Q6 6 13 6 L" + (size - 12) + " 6"} stroke="white" opacity=".84" />
    <path d={`M6 ${size - 8} q1 4 8 4 h${size - 27} q7 0 8 -6`} stroke="#363148" opacity=".11" />
    <text x={size / 2} y={size * .735} fill="#1d1c2b" stroke="none" fontSize={size * .68}
      fontFamily="Outfit, sans-serif" fontWeight="900" textAnchor="middle">{letter}</text>
  </g>;
}

export function CoverArt({ chain }: { chain: boolean }) {
  const trace = [0, 4, 5, 7];
  const levels = [0, 1, 2, 4, 0, 0, 3, 0, 1];
  return <svg aria-hidden="true" viewBox="0 0 400 205" fill="none" className="cover-art"
    stroke="#1d1c2b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <g stroke="none" className="cover-halo">
      <ellipse cx="200" cy="107" rx={chain ? 150 : 124} ry="88" fill="white" opacity=".19" />
      <ellipse cx="200" cy="107" rx={chain ? 162 : 137} ry="99" stroke="white" strokeDasharray="3 10" opacity=".62" />
    </g>
    {chain ? <>
      <g className="hover-float">
        <g transform="translate(56 45) rotate(-8)">
          {[..."COLD"].map((letter, i) =>
            <Key key={letter} x={i * 60} y={0} letter={letter} color={i ? "#fffdf6" : "#a2f4d9"} />)}
        </g>
        <g transform="translate(110 108) rotate(5)">
          {[..."GOLD"].map((letter, i) =>
            <Key key={letter} x={i * 60} y={0} letter={letter} color={i ? "#fffdf6" : "#ffda55"} />)}
        </g>
      </g>
      <path d="M49 100Q32 142 87 149 M75 135L91 149 74 162" strokeWidth="5" />
      <path d="M44 58l-13-5m17-8-9-11M358 154l14 2m-18 9 9 10" strokeWidth="4" />
      <g className="cover-glint"><Spark x={324} y={72} size={46} turn={12} /></g>
      <Spark x={85} y={183} size={28} color="#fffdf6" turn={-8} />
      <path d="m268 93 5-6 5 6-5 6Z" fill="#fffdf6" strokeWidth={2} />
    </> : <>
      <g className="hover-float">
        <g transform="translate(130 19) rotate(7 76 83)">
          <rect x="-9" y="-8" rx="17" width="172" height="178" fill="#7965c1" />
          <rect x="-9" y="-12" rx="17" width="172" height="178" fill="#efe8ff" />
          {[..."GAETRILDS"].map((letter, i) => <Key key={i} x={i % 3 * 53} y={Math.floor(i / 3) * 53}
            letter={letter} size={47}
            color={trace.includes(i) ? "#ffda55" : shade(levels[i]).fill} />)}
          <path d="M40 40 60 60 M96 76H110 M113 93 93 113" strokeWidth="8" />
          <path d="M40 40 60 60 M96 76H110 M113 93 93 113" stroke="#ffda55" strokeWidth="3" />
        </g>
      </g>
      <path d="m87 58-15 26h14l-10 24 32-35H93l12-17Z" fill="#ffdf5d" transform="rotate(5 90 80)" />
      <path d="M301 47l8-13m4 23 14-7M89 153l-11 4m17 7-7 10" strokeWidth="4" />
      <g className="cover-glint"><Spark x={328} y={121} size={48} turn={10} /></g>
      <Spark x={58} y={127} size={24} color="#fffdf6" />
      <Spark x={299} y={165} size={26} color="#fffdf6" turn={-10} />
    </>}
  </svg>;
}
