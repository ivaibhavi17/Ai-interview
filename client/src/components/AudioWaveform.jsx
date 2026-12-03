export default function AudioWaveform({ active = false, color = '#a855f7', barCount = 12 }) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        height: '24px',
        padding: '0 4px',
      }}
    >
      {Array.from({ length: barCount }).map((_, idx) => {
        const delays = [0.1, 0.3, 0.5, 0.2, 0.6, 0.4, 0.7, 0.25, 0.55, 0.15, 0.45, 0.65];
        const delay = delays[idx % delays.length];
        return (
          <span
            key={idx}
            style={{
              display: 'block',
              width: '3px',
              height: active ? '100%' : '20%',
              backgroundColor: color,
              borderRadius: '3px',
              transition: 'height 0.3s ease, background-color 0.3s ease',
              animation: active ? `waveBar 1.2s ease-in-out infinite alternate ${delay}s` : 'none',
              boxShadow: active ? `0 0 8px ${color}` : 'none',
            }}
          />
        );
      })}
    </div>
  );
}
