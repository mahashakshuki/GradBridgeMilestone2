import { WEIGHTS } from '../utils/matching';

const AXES = [
  ['field', 'Field'], ['gpa', 'GPA'], ['language', 'English'],
  ['location', 'Location'], ['budget', 'Budget'], ['deadline', 'Deadline'],
];

const point = (i, ratio) => {
  const angle = (Math.PI * 2 * i) / AXES.length - Math.PI / 2;
  return [150 + Math.cos(angle) * 88 * ratio, 120 + Math.sin(angle) * 88 * ratio];
};
const polygon = (ratio) => AXES.map((_, i) => point(i, ratio(i)).join(',')).join(' ');

/** Radar chart of the six scoring criteria, each as a share of its maximum points. */
export default function ScoreRadar({ breakdown }) {
  const label = 'Score breakdown: ' + AXES.map(([key, name]) => `${name} ${breakdown[key]} of ${WEIGHTS[key]}`).join(', ');
  const shape = polygon((i) => breakdown[AXES[i][0]] / WEIGHTS[AXES[i][0]]);
  return (
    <svg className="score-radar" viewBox="0 0 300 240" role="img" aria-label={label}>
      {[0.25, 0.5, 0.75, 1].map((r) => <polygon key={r} className="radar-grid" points={polygon(() => r)} />)}
      {AXES.map(([key, name], i) => {
        const [x, y] = point(i, 1);
        const [tx, ty] = point(i, 1.22);
        return (
          <g key={key}>
            <line className="radar-grid" x1="150" y1="120" x2={x} y2={y} />
            <text x={tx} y={ty + 4} textAnchor="middle">{name}</text>
          </g>
        );
      })}
      {/* Setting d through style lets browsers that support it animate between shapes. */}
      <path className="radar-shape" style={{ d: `path('M${shape.split(' ').join(' L')} Z')` }} d={`M${shape.split(' ').join(' L')} Z`} />
    </svg>
  );
}
