import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { ArrowRight, X } from 'lucide-react';
import { createFujiSunriseScene } from './fujiSceneBuilder';
import { BrandMark } from '../BrandMark';

interface JtjThreeIntroProps {
  /** Called after the smooth exit animation finishes when clicking ENTER JTJ */
  onEnter: () => void;
  /** Optional close handler (e.g. "Back to About" during replay) */
  onClose?: () => void;
  /** Optional member first name for a subtle personalized dawn greeting */
  welcomeName?: string;
  /** Label override for the primary enter button (defaults to "ENTER JTJ") */
  enterLabel?: string;
  /** Label for the top-right dismiss button */
  skipLabel?: string;
}

/** Detects software WebGL renderers strictly from the GPU renderer string. */
function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return true;
  }
}

export function JtjThreeIntro({
  onEnter,
  onClose,
  welcomeName,
  enterLabel = 'ENTER JTJ',
  skipLabel = 'Skip intro',
}: JtjThreeIntroProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [canvasReady, setCanvasReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  // Refs shared with the isolated Three.js render loop (zero React re-renders tear down WebGL)
  const pointerRef = useRef({ x: 0, y: 0 });
  const exitingRef = useRef(false);
  const exitStartRef = useRef(0);
  const onEnterRef = useRef(onEnter);
  const onCloseRef = useRef(onClose);
  const exitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onEnterRef.current = onEnter;
  }, [onEnter]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const triggerEnter = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    exitStartRef.current = performance.now();
    setIsExiting(true);

    if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    exitTimerRef.current = window.setTimeout(() => {
      onEnterRef.current();
    }, 560);
  }, []);

  const triggerClose = useCallback(() => {
    if (exitingRef.current) return;
    if (!onCloseRef.current) {
      triggerEnter();
      return;
    }
    exitingRef.current = true;
    exitStartRef.current = performance.now();
    setIsExiting(true);

    if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    exitTimerRef.current = window.setTimeout(() => {
      onCloseRef.current?.();
    }, 380);
  }, [triggerEnter]);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    };
  }, []);

  // Lock page scroll while full-screen 3D intro is active + keyboard navigation
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerClose();
      } else if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
        triggerEnter();
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [triggerClose, triggerEnter]);

  // Initialize Three.js WebGL scene once inside isolated mountRef container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    let sceneCtrl: ReturnType<typeof createFujiSunriseScene> | null = null;
    let frameId = 0;
    let disposed = false;

    const isSoftwareGl = detectSoftwareWebGL();

    try {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.pointerEvents = 'none';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      sceneCtrl = createFujiSunriseScene(renderer, width, height, isSoftwareGl);

      if (!isSoftwareGl) {
        renderer.compile(sceneCtrl.scene, sceneCtrl.camera);
      }

      // First frame draw immediately so Mount Fuji & sunrise appear instantly
      sceneCtrl.update(0, 0.016, 0.25, 0, 0, 0);
      renderer.render(sceneCtrl.scene, sceneCtrl.camera);
      setCanvasReady(true);
    } catch {
      setWebglFailed(true);
      return;
    }

    const activeRenderer = renderer;
    const activeScene = sceneCtrl;

    // Software WebGL pacing helper (waits for GPU fence before scheduling next draw)
    const afterDraw = (cb: () => void) => {
      const gl = activeRenderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    };

    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const delta = clock.getDelta();
      const elapsed = prefersReducedMotion ? 2.5 : clock.elapsedTime;
      // Gentle slow cinematic glide breathing over the lake toward Mount Fuji
      const cameraGlide = 0.22 + 0.5 * (0.5 + 0.5 * Math.sin(elapsed * 0.16 - Math.PI / 2));

      let exitProgress = 0;
      if (exitingRef.current) {
        exitProgress = Math.min(1, (performance.now() - exitStartRef.current) / 560);
      }

      activeScene.update(
        elapsed,
        prefersReducedMotion ? 0.016 : delta,
        cameraGlide,
        prefersReducedMotion ? 0 : pointerRef.current.x,
        prefersReducedMotion ? 0 : pointerRef.current.y,
        exitProgress,
      );
      activeRenderer.render(activeScene.scene, activeScene.camera);

      if (prefersReducedMotion) {
        frameId = window.setTimeout(tick, 220);
      } else if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    const handleResize = () => {
      if (disposed || !mountRef.current) return;
      const w = mountRef.current.clientWidth || window.innerWidth;
      const h = mountRef.current.clientHeight || window.innerHeight;
      activeRenderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      activeRenderer.setSize(w, h, false);
      activeScene.resize(w, h);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = -(e.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    activeRenderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      activeRenderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      activeScene.dispose();
      activeRenderer.dispose();
    };
  }, []);

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      data-testid="jtj-three-intro"
      className={`fixed inset-0 z-[9999] isolate overflow-y-auto overflow-x-hidden bg-[#182338] transition-opacity duration-500 ease-out ${
        isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="JTJ — Journey to Japan Introduction"
    >
      {/* Layer 0: Fixed background dawn sky + Three.js Mount Fuji & falling sakura petals */}
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, #182338 0%, #24344D 34%, #6F5E72 58%, #E9B9C2 76%, #F7EFE4 92%, #24344D 100%)',
        }}
        aria-hidden="true"
      />

      {webglFailed && (
        <div
          className="fixed inset-0 z-0 pointer-events-none flex items-end justify-center overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute right-[18%] top-[24%] w-44 h-44 rounded-full bg-[#FFF2DC]/75" />
          <svg
            viewBox="0 0 1440 460"
            className="w-full h-[58vh] object-cover"
            preserveAspectRatio="none"
          >
            <path
              d="M0,460 L0,360 Q280,310 520,255 Q640,210 692,118 L748,118 Q800,210 920,255 Q1160,310 1440,360 L1440,460 Z"
              fill="#24344D"
              fillOpacity="0.92"
            />
            <path
              d="M692,118 L748,118 Q774,162 802,190 Q762,178 738,196 Q718,176 692,192 Q666,174 638,188 Q666,162 692,118 Z"
              fill="#F7F3EA"
              fillOpacity="0.92"
            />
            <rect x="0" y="370" width="1440" height="90" fill="#1A263A" fillOpacity="0.88" />
          </svg>
        </div>
      )}

      {/* Isolated WebGL canvas mount strictly behind the HTML/CSS content overlay */}
      <div
        ref={mountRef}
        data-testid="jtj-three-canvas-host"
        className={`fixed inset-0 z-0 w-full h-full pointer-events-none transition-opacity duration-700 ease-out ${
          canvasReady && !webglFailed ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Layer 1: Atmospheric readability scrim (NO backdrop-blur over WebGL!) */}
      <div
        className="fixed inset-0 z-10 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 74% 64% at 50% 48%, rgba(16, 24, 38, 0.56) 0%, rgba(16, 24, 38, 0.28) 62%, rgba(16, 24, 38, 0.44) 100%), linear-gradient(180deg, rgba(16, 24, 38, 0.42) 0%, rgba(16, 24, 38, 0.14) 36%, rgba(16, 24, 38, 0.42) 70%, rgba(16, 24, 38, 0.68) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Layer 2: Properly layered HTML/CSS content overlay above Mount Fuji & sakura petals */}
      <div className="relative z-20 min-h-[100dvh] w-full flex flex-col">
        {/* Minimal top bar */}
        <header className="w-full shrink-0 flex items-center justify-between gap-4 px-5 sm:px-8 lg:px-12 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
          <div className="shrink-0">
            <BrandMark inverted />
          </div>

          {onClose ? (
            <button
              type="button"
              onClick={triggerClose}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-medium text-[#F7F3EA] bg-[#182338]/75 hover:bg-[#182338]/92 border border-[#F7F3EA]/28 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>{skipLabel}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={triggerEnter}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-medium text-[#F7F3EA] bg-[#182338]/75 hover:bg-[#182338]/92 border border-[#F7F3EA]/28 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{skipLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </header>

        {/* Subtle vertical Japanese motto on desktop flank */}
        <div
          className="hidden lg:flex fixed right-10 top-1/2 -translate-y-1/2 z-20 flex-col items-center pointer-events-none select-none"
          aria-hidden="true"
        >
          <span className="writing-vertical font-serif text-xs tracking-[0.32em] text-[#F7F3EA]/72">
            一つの夢、一つの旅
          </span>
        </div>

        {/* Centrally positioned editorial content — ALL copy visible immediately with subtle entrance animation */}
        <main className="flex-1 w-full flex flex-col items-center justify-center px-5 sm:px-8 lg:px-12 py-6 sm:py-10 pb-[max(2.25rem,env(safe-area-inset-bottom))]">
          <div className="w-full max-w-[820px] mx-auto text-center">
            {/* Eyebrow */}
            <div
              className="intro-rise flex flex-wrap items-center justify-center gap-x-3 gap-y-1"
              style={{ animationDelay: '60ms' }}
            >
              <span className="hidden sm:inline-block w-7 h-px bg-[#F2CBD3]/80" aria-hidden="true" />
              <p
                className="font-serif text-[11px] sm:text-xs font-semibold tracking-[0.26em] text-[#FCE3E7] uppercase"
                style={{ textShadow: '0 1px 12px rgba(10, 16, 28, 0.85)' }}
              >
                {welcomeName ? `ようこそ、${welcomeName}さん · ` : ''}JTJ — JOURNEY TO JAPAN
              </p>
              <span className="hidden sm:inline-block w-7 h-px bg-[#F2CBD3]/80" aria-hidden="true" />
            </div>

            {/* Primary Headline */}
            <h1
              className="intro-rise mt-3 sm:mt-4 font-serif text-[clamp(1.95rem,5.2vw,3.75rem)] font-semibold text-[#F7F3EA] leading-[1.12] tracking-tight text-balance"
              style={{
                animationDelay: '160ms',
                textShadow: '0 2px 24px rgba(10, 16, 28, 0.78), 0 1px 4px rgba(10, 16, 28, 0.6)',
              }}
            >
              One Dream. One Journey. Japan.{' '}
              <span className="inline-block align-baseline" aria-label="Japan">
                🇯🇵
              </span>
            </h1>

            {/* Opening Quote */}
            <p
              className="intro-rise mt-3 sm:mt-4 font-serif text-[15px] sm:text-[19px] text-[#FDF0F2] italic leading-[1.52] max-w-3xl mx-auto text-balance"
              style={{
                animationDelay: '280ms',
                textShadow: '0 2px 18px rgba(10, 16, 28, 0.78)',
              }}
            >
              &ldquo;Different backgrounds. Different journeys. One shared dream — Japan.&rdquo;
            </p>

            {/* Hairline sakura divider */}
            <div
              className="intro-rise my-5 sm:my-6 w-14 h-px bg-[#F2CBD3]/80 mx-auto"
              style={{ animationDelay: '360ms' }}
              aria-hidden="true"
            />

            {/* Supporting Community Statement */}
            <p
              className="intro-rise text-[14.5px] sm:text-[17px] text-[#F7F3EA] leading-[1.72] max-w-[58ch] mx-auto font-normal text-balance"
              style={{
                animationDelay: '440ms',
                textShadow: '0 2px 16px rgba(10, 16, 28, 0.8)',
              }}
            >
              &ldquo;From students learning their first Hiragana characters to MEXT applicants
              preparing for their future, and scholars who have already made it — JTJ brings
              everyone together.&rdquo;
            </p>

            {/* Tri-pillar Vow */}
            <p
              className="intro-rise mt-4 sm:mt-5 font-serif text-[13.5px] sm:text-base font-medium tracking-[0.055em] text-[#FCE3E7] text-balance"
              style={{
                animationDelay: '540ms',
                textShadow: '0 1px 14px rgba(10, 16, 28, 0.85)',
              }}
            >
              Learn Together. Prepare Together. Grow Together.
            </p>

            {/* Prominent ENTER JTJ Primary Button */}
            <div
              className="intro-rise mt-7 sm:mt-9 flex flex-col items-center justify-center gap-3"
              style={{ animationDelay: '640ms' }}
            >
              <button
                type="button"
                onClick={triggerEnter}
                data-testid="enter-jtj-button"
                className="group inline-flex items-center justify-center gap-3 min-h-[52px] px-9 sm:px-11 py-3.5 text-xs sm:text-[13.5px] font-semibold tracking-[0.2em] uppercase text-[#F7F3EA] bg-[#C83D35] hover:bg-[#AF312A] active:scale-[0.98] border border-[#F2CBD3]/60 rounded-lg transition-all cursor-pointer shadow-[0_10px_32px_rgba(12,18,30,0.52)] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2CBD3]"
              >
                <span>{enterLabel}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </div>
        </main>

        {/* Subtle bottom Japanese caption */}
        <footer className="w-full shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))] px-5 text-center pointer-events-none">
          <span
            className="font-serif text-[11px] tracking-[0.2em] text-[#F7F3EA]/72"
            style={{ textShadow: '0 1px 8px rgba(10, 16, 28, 0.65)' }}
          >
            日本への旅はここから
          </span>
        </footer>
      </div>

      {/* Layer 3: Warm rice-paper veil rendered ONLY during active exit transition */}
      {isExiting && (
        <div
          className="fixed inset-0 z-30 pointer-events-none bg-[#F7F3EA] transition-opacity duration-500 ease-out opacity-100"
          aria-hidden="true"
        />
      )}
    </div>,
    document.body,
  );
}
