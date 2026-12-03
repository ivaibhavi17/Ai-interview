import { useEffect, useRef } from 'react';

const FORMULA_LIBRARY = [
  // Coding & Computer Science
  'O(n log n)',
  'O(1) Space',
  'const dp = new Array(n).fill(0);',
  'binarySearch(arr, target);',
  'async function evaluateAI() { ... }',
  'const [state, setState] = useState();',
  'git commit -m "feat: AI interview"',
  'std::vector<TreeNode*> nodes;',
  'class GraphNode { val, neighbors }',
  '[...prevResults, currentResult]',
  'def quick_sort(arr):',
  'Promise.all([fetch1, fetch2])',
  'matrix[row][col] = Math.max(...)',
  '01101001 01101110 01110100',
  'map.set(key, val);',
  'return { success: true, score: 98 };',
  'O(V + E) // BFS / DFS',
  'lambda x, y: x * y + b',
  
  // Mathematics, Physics & Data Science
  'f(x) = ∫ e^(-x²) dx',
  '∑_{i=1}^n i = n(n+1) / 2',
  'E = mc²',
  'P(A | B) = P(B|A) P(A) / P(B)',
  'softmax(z_i) = e^(z_i) / ∑ e^(z_j)',
  'd/dx [sin(x)] = cos(x)',
  '∇f(x, y) = [ ∂f/∂x, ∂f/∂y ]',
  'det(A - λI) = 0',
  'lim_{x→0} sin(x) / x = 1',
  'sin²(θ) + cos²(θ) = 1',
  'σ(x) = 1 / (1 + e^-x)',
  '√x² + y² + z²',
  'argmax_{w} L(w; X, y)',
  'A^T A x = A^T b',
  'x = (-b ± √b² - 4ac) / 2a',
  'E[X] = ∑ x P(X = x)',
  'Var(X) = E[X²] - (E[X])²',
];

const COLOR_PALETTE = [
  'rgba(168, 85, 247, ', // Purple
  'rgba(99, 102, 241, ',  // Indigo
  'rgba(56, 189, 248, ',  // Cyan
  'rgba(16, 185, 129, ',  // Emerald
  'rgba(244, 114, 182, ', // Pink
  'rgba(251, 191, 36, ',  // Amber
];

export default function AnimatedBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    // Particle nodes for subtle constellation background
    const particleCount = Math.min(Math.floor(width / 30), 30);
    const particles = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      radius: Math.random() * 2 + 1,
      alpha: Math.random() * 0.3 + 0.1,
    }));

    // Floating Formula objects
    const formulaCount = Math.min(Math.floor(width / 70), 22);
    
    const createFormulaItem = (startY = null) => {
      const text = FORMULA_LIBRARY[Math.floor(Math.random() * FORMULA_LIBRARY.length)];
      const colorPrefix = COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];
      const fontSize = Math.floor(Math.random() * 5) + 12; // 12px to 16px
      const isCode = text.includes(';') || text.includes('{') || text.includes('const') || text.includes('let') || text.includes('def') || text.includes('return');
      const isMath = text.includes('∫') || text.includes('∑') || text.includes('√') || text.includes('±') || text.includes('λ');
      
      return {
        text,
        colorPrefix,
        x: Math.random() * (width - 150) + 20,
        y: startY !== null ? startY : Math.random() * height,
        speedY: Math.random() * 0.4 + 0.25, // Upward floating speed
        swaySpeed: Math.random() * 0.015 + 0.005,
        swayAmplitude: Math.random() * 30 + 10,
        initialX: 0, // set during render
        font: `${isCode ? '500' : '400'} ${fontSize}px ${isCode ? "'JetBrains Mono', 'Fira Code', 'Courier New', monospace" : isMath ? "'Cambria Math', 'Times New Roman', serif" : "system-ui, sans-serif"}`,
        fontSize,
        alpha: 0,
        maxAlpha: Math.random() * 0.25 + 0.2, // subtle 0.2 - 0.45 opacity
        fadeInSpeed: Math.random() * 0.005 + 0.003,
        fadeOutSpeed: Math.random() * 0.005 + 0.003,
        lifeState: 'fadeIn', // 'fadeIn' | 'alive' | 'fadeOut'
        rotation: (Math.random() - 0.5) * 0.08, // subtle tilt angle
        seed: Math.random() * 1000,
      };
    };

    const formulas = Array.from({ length: formulaCount }, () => createFormulaItem());

    let time = 0;

    const render = () => {
      time += 1;
      ctx.clearRect(0, 0, width, height);

      // 1. Draw Constellation Background Nodes
      for (let i = 0; i < particles.length; i++) {
        const p1 = particles[i];
        p1.x += p1.vx;
        p1.y += p1.vy;

        if (p1.x < 0 || p1.x > width) p1.vx *= -1;
        if (p1.y < 0 || p1.y > height) p1.vy *= -1;

        ctx.beginPath();
        ctx.arc(p1.x, p1.y, p1.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(168, 85, 247, ${p1.alpha})`;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 110) {
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            const opacity = (1 - dist / 110) * 0.12;
            ctx.strokeStyle = `rgba(139, 92, 246, ${opacity})`;
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
      }

      // 2. Draw Floating Math & Code Formulas with Smooth Fade In/Out
      for (let i = 0; i < formulas.length; i++) {
        const f = formulas[i];

        // Move upward
        f.y -= f.speedY;

        // Gentle horizontal sway
        const swayX = Math.sin(time * f.swaySpeed + f.seed) * f.swayAmplitude;
        const currentX = f.x + swayX;

        // Opacity lifecycle control (Invisible -> Fade In -> Floating -> Fade Out -> Invisible)
        if (f.lifeState === 'fadeIn') {
          f.alpha += f.fadeInSpeed;
          if (f.alpha >= f.maxAlpha) {
            f.alpha = f.maxAlpha;
            f.lifeState = 'alive';
          }
        } else if (f.lifeState === 'alive') {
          // If close to top of screen (top 15%), trigger fadeOut
          if (f.y < height * 0.15) {
            f.lifeState = 'fadeOut';
          }
        } else if (f.lifeState === 'fadeOut') {
          f.alpha -= f.fadeOutSpeed;
          if (f.alpha <= 0) {
            f.alpha = 0;
            // Respawn formula at bottom
            formulas[i] = createFormulaItem(height + Math.random() * 40 + 20);
            continue;
          }
        }

        // Respawn if drifted off top edge
        if (f.y < -30) {
          formulas[i] = createFormulaItem(height + Math.random() * 40 + 20);
          continue;
        }

        // Render Formula Text with glow and optional rotation
        ctx.save();
        ctx.translate(currentX, f.y);
        ctx.rotate(f.rotation);
        ctx.font = f.font;
        ctx.fillStyle = `${f.colorPrefix}${f.alpha})`;
        ctx.shadowColor = `${f.colorPrefix}${f.alpha * 0.8})`;
        ctx.shadowBlur = 8;
        ctx.fillText(f.text, 0, 0);
        ctx.restore();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0, overflow: 'hidden' }}>
      {/* Soft Ambient Floating Orbs in Background */}
      <div
        style={{
          position: 'absolute',
          top: '-15%',
          left: '10%',
          width: '500px',
          height: '500px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(99, 102, 241, 0.14) 0%, rgba(99, 102, 241, 0) 70%)',
          filter: 'blur(55px)',
          animation: 'floatOrb 14s ease-in-out infinite alternate',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-10%',
          right: '5%',
          width: '550px',
          height: '550px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(168, 85, 247, 0.12) 0%, rgba(168, 85, 247, 0) 70%)',
          filter: 'blur(65px)',
          animation: 'floatOrb 18s ease-in-out infinite alternate-reverse',
        }}
      />
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
    </div>
  );
}
