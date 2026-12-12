interface Props {
  onBazi: () => void;
  onZiwei: () => void;
  onYijing: () => void;
}

/** 子在北、午在南；十二时辰各两刻度。纯矢量，不代表用户的盘。 */
function HourDial() {
  return (
    <svg className="hour-dial" viewBox="-160 -160 320 320" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="0.7">
        {[152, 148, 125, 95, 90, 51].map(r => <circle key={r} r={r} opacity={r === 125 ? 0.88 : 0.42} />)}
        {Array.from({ length: 120 }, (_, i) => (
          <path key={i} transform={'rotate(' + i * 3 + ')'} d={i % 10 === 0 ? 'M0 -148V-126' : i % 5 ? 'M0 -148V-142' : 'M0 -148V-135'} opacity={i % 5 ? 0.5 : 1} />
        ))}
        {Array.from('子丑寅卯辰巳午未申酉戌亥').map((char, i) => (
          <g key={char} transform={'rotate(' + i * 30 + ')'}>
            <text y="-105" fill="currentColor" textAnchor="middle" stroke="none" fontSize="15">{char}</text>
            <path d="M0 -90 L9 -51 L0 -19 L-9 -51 Z" opacity=".55" />
            <circle cy="-82" r="1.7" fill="currentColor" stroke="none" />
          </g>
        ))}
        <g transform="rotate(32)">
          <path d="M0 -78L8 0L0 78L-8 0Z" fill="#234743" />
          <path d="M0 -78L8 0H-8Z" fill="currentColor" />
          <circle r="6" fill="#234743" />
          <circle r="2" fill="currentColor" />
        </g>
      </g>
    </svg>
  );
}

function StarMap() {
  const stars = [[9, 69], [29, 49], [46, 44], [65, 28], [73, 53], [96, 44], [91, 18]];
  return (
    <svg className="portal-mark" viewBox="0 0 110 84" fill="none" aria-hidden="true">
      <ellipse cx="56" cy="42" rx="55" ry="25" transform="rotate(-32 56 42)" stroke="currentColor" opacity=".34" />
      <path d="M9 69L29 49L46 44L65 28L73 53L96 44L91 18L65 28" stroke="currentColor" strokeWidth="1.5" />
      {stars.map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i % 3 === 0 ? 4 : 3} fill="currentColor" />)}
    </svg>
  );
}

function Hexagram() {
  return (
    <svg className="portal-mark" viewBox="0 0 110 84" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5].map(i => <path key={i} transform={'translate(0 ' + (12 + i * 12) + ')'}
        stroke="currentColor" strokeWidth="5" d={i < 3 ? 'M24 0H51 M59 0H86' : 'M24 0H86'} />)}
    </svg>
  );
}

export default function Portal({ onBazi, onZiwei, onYijing }: Props) {
  return (
    <div className="portal-home">
      <h1>命理工坊</h1>
      <div className="portal-grid">
        <button type="button" className="portal-card is-feature" onClick={onBazi}>
          <HourDial />
          <span className="portal-title">八字排盘</span>
          <span className="portal-desc">看四柱与大运，也可双人合盘</span>
          <span className="portal-go">输入生辰 <span aria-hidden="true">→</span></span>
        </button>
        <button type="button" className="portal-card" onClick={onZiwei}>
          <StarMap />
          <span className="portal-title">紫微斗数</span>
          <span className="portal-desc">查看十二宫与星曜分布</span>
          <span className="portal-go">打开星盘 <span aria-hidden="true">→</span></span>
        </button>
        <button type="button" className="portal-card" onClick={onYijing}>
          <Hexagram />
          <span className="portal-title">易经六爻</span>
          <span className="portal-desc">铜钱或手动起卦，查卦爻辞</span>
          <span className="portal-go">起卦与查卦 <span aria-hidden="true">→</span></span>
        </button>
      </div>
    </div>
  );
}
