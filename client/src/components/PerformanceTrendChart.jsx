import { useState } from 'react';
import { TrendingUp, BarChart3, ShieldCheck, Sparkles } from 'lucide-react';

/**
 * Interactive SVG Performance Trend Chart + Skill & Fluency Breakdown
 * derived from the candidate's past interview sessions.
 */
function PerformanceTrendChart({ history = [] }) {
    const [hoveredIndex, setHoveredIndex] = useState(null);

    const chronological = [...history].slice(0, 10).reverse();
    const chartWidth = 560;
    const chartHeight = 190;
    const padX = 34;
    const padY = 22;
    const innerW = chartWidth - padX * 2;
    const innerH = chartHeight - padY * 2;

    const points = chronological.map((item, idx) => {
        const score = Math.min(100, Math.max(0, Number(item.overallScore) || 0));
        const x = chronological.length === 1
            ? padX + innerW / 2
            : padX + (idx / (chronological.length - 1)) * innerW;
        const y = padY + innerH - (score / 100) * innerH;
        return {
            x,
            y,
            score,
            date: new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
            qCount: (item.questions || []).length
        };
    });

    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`
        : '';

    const latestScore = points.length > 0 ? points[points.length - 1].score : 0;
    const prevScore = points.length > 1 ? points[points.length - 2].score : null;
    const delta = prevScore !== null ? latestScore - prevScore : null;

    // Aggregate Skill & Fluency metrics across history
    const allQuestions = history.flatMap((h) => h.questions || []);
    const answeredQuestions = allQuestions.filter((q) => {
        const ans = (q.userAnswer || '').trim().toLowerCase();
        return ans && ans !== 'question skipped by candidate.' && ans !== 'time ran out. no answer provided.';
    });

    const avgAccuracy = history.length > 0
        ? Math.round(history.reduce((sum, h) => sum + (Number(h.overallScore) || 0), 0) / history.length)
        : 0;
    const avgFillers = answeredQuestions.length > 0
        ? answeredQuestions.reduce((sum, q) => sum + (Number(q.fillerWords) || 0), 0) / answeredQuestions.length
        : 0;
    const fluencyScore = answeredQuestions.length > 0
        ? Math.max(40, Math.min(100, Math.round(100 - avgFillers * 12)))
        : 0;
    const completionRate = allQuestions.length > 0
        ? Math.round((answeredQuestions.length / allQuestions.length) * 100)
        : 0;
    const avgIntegrity = history.length > 0
        ? Math.round(history.reduce((sum, h) => sum + (h.proctoring?.integrityScore ?? 100), 0) / history.length)
        : 100;

    const skillBars = [
        { label: 'Technical Accuracy', value: avgAccuracy, color: '#6366f1' },
        { label: 'Fluency & Clarity', value: fluencyScore, color: '#10b981' },
        { label: 'Answer Completion', value: completionRate, color: '#38bdf8' },
        { label: 'Session Integrity', value: history.length > 0 ? avgIntegrity : 0, color: '#a855f7' }
    ];

    return (
        <div className="dash-analytics-grid">
            {/* Left: Score Progression Line Chart */}
            <div className="glass-panel dash-chart-card">
                <div className="dash-chart-header">
                    <div>
                        <div className="dash-chart-title">
                            <TrendingUp size={19} color="#6366f1" />
                            <span>Score Progression Trend</span>
                        </div>
                        <p className="dash-chart-sub">
                            Last {chronological.length} completed mock {chronological.length === 1 ? 'session' : 'sessions'}
                        </p>
                    </div>
                    {delta !== null && (
                        <span className={`dash-delta-pill ${delta >= 0 ? 'up' : 'down'}`}>
                            {delta >= 0 ? `+${delta}%` : `${delta}%`} vs last
                        </span>
                    )}
                </div>

                {points.length === 0 ? (
                    <div className="dash-empty-box" style={{ padding: '2.25rem 1rem' }}>
                        <Sparkles size={28} opacity={0.4} style={{ marginBottom: '0.5rem' }} />
                        <p style={{ margin: 0, fontSize: '0.9rem' }}>
                            Complete at least 1 interview to unlock your score progression graph.
                        </p>
                    </div>
                ) : (
                    <div className="dash-svg-wrap">
                        <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="dash-trend-svg" role="img" aria-label="Interview Score Trend">
                            <defs>
                                <linearGradient id="dashTrendGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.42" />
                                    <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
                                </linearGradient>
                            </defs>

                            {[0, 50, 100].map((tick) => {
                                const y = padY + innerH - (tick / 100) * innerH;
                                return (
                                    <g key={tick}>
                                        <line
                                            x1={padX}
                                            y1={y}
                                            x2={chartWidth - padX}
                                            y2={y}
                                            stroke="currentColor"
                                            strokeOpacity="0.12"
                                            strokeDasharray="4 4"
                                        />
                                        <text
                                            x={padX - 8}
                                            y={y + 4}
                                            textAnchor="end"
                                            fontSize="10"
                                            fill="currentColor"
                                            opacity="0.55"
                                        >
                                            {tick}%
                                        </text>
                                    </g>
                                );
                            })}

                            {points.length > 1 && (
                                <path d={areaPath} fill="url(#dashTrendGrad)" />
                            )}
                            {points.length > 1 && (
                                <path
                                    d={linePath}
                                    fill="none"
                                    stroke="#8b5cf6"
                                    strokeWidth="3"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            )}

                            {points.map((pt, idx) => {
                                const isHovered = hoveredIndex === idx;
                                return (
                                    <g
                                        key={idx}
                                        onMouseEnter={() => setHoveredIndex(idx)}
                                        onMouseLeave={() => setHoveredIndex(null)}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        <circle
                                            cx={pt.x}
                                            cy={pt.y}
                                            r={isHovered ? 7 : 5}
                                            fill="#10b981"
                                            stroke="#ffffff"
                                            strokeWidth="2"
                                        />
                                        <text
                                            x={pt.x}
                                            y={chartHeight - 4}
                                            textAnchor="middle"
                                            fontSize="10"
                                            fill="currentColor"
                                            opacity="0.65"
                                        >
                                            {pt.date}
                                        </text>
                                        {isHovered && (
                                            <g>
                                                <rect
                                                    x={Math.min(chartWidth - 108, Math.max(8, pt.x - 48))}
                                                    y={Math.max(4, pt.y - 38)}
                                                    width="96"
                                                    height="26"
                                                    rx="6"
                                                    fill="#0f172a"
                                                    stroke="#8b5cf6"
                                                    strokeWidth="1"
                                                />
                                                <text
                                                    x={Math.min(chartWidth - 60, Math.max(56, pt.x))}
                                                    y={Math.max(21, pt.y - 21)}
                                                    textAnchor="middle"
                                                    fontSize="11"
                                                    fontWeight="700"
                                                    fill="#f8fafc"
                                                >
                                                    {pt.score}% ({pt.qCount}Q)
                                                </text>
                                            </g>
                                        )}
                                    </g>
                                );
                            })}
                        </svg>
                    </div>
                )}
            </div>

            {/* Right: Skill-Wise Breakdown */}
            <div className="glass-panel dash-chart-card">
                <div className="dash-chart-header">
                    <div>
                        <div className="dash-chart-title">
                            <BarChart3 size={19} color="#10b981" />
                            <span>Skill &amp; Fluency Breakdown</span>
                        </div>
                        <p className="dash-chart-sub">Aggregated across all sessions</p>
                    </div>
                    <ShieldCheck size={18} color="#a855f7" />
                </div>

                <div className="dash-skill-bars">
                    {skillBars.map((item) => (
                        <div key={item.label} className="dash-skill-row">
                            <div className="dash-skill-meta">
                                <span>{item.label}</span>
                                <strong style={{ color: item.color }}>{item.value}%</strong>
                            </div>
                            <div className="dash-skill-track">
                                <div
                                    className="dash-skill-fill"
                                    style={{ width: `${item.value}%`, background: item.color }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default PerformanceTrendChart;
