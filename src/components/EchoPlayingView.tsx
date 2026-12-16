import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Ear,
  Hand,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ECHO_BEAT_OFFSETS,
  ECHO_LEVEL_CONFIG,
  generateNextEchoRhythm,
  getEchoRhythmHands,
  type EchoBeatCell,
  type EchoDifficultyLevel,
  type EchoRhythm,
} from '../data/echoPlayingRhythms';
import {
  playMetronomeClick,
  triggerRudimentAudioStep,
} from '../utils/acousticDrumSynth';

type EchoPhase = 'idle' | 'count-in' | 'listen' | 'your-turn' | 'completed';

interface BeatCellSvgProps {
  cell: EchoBeatCell;
  beatNumber: number;
  hands: Array<'R' | 'L'>;
  isActiveBeat: boolean;
  activeHitIndex: number | null;
  color: string;
  glow: string;
  borderColor: string;
}

function BeatCellSvg({
  cell,
  beatNumber,
  hands,
  isActiveBeat,
  activeHitIndex,
  color,
  glow,
  borderColor,
}: BeatCellSvgProps) {
  const stroke = isActiveBeat ? '#ffffff' : color;
  const fill = isActiveBeat ? '#ffffff' : color;

  const renderHandLabel = (x: number, hitIdx: number, fontSize = 10.5) => {
    const hand = hands[hitIdx];
    if (!hand) return null;
    const isHitNow = isActiveBeat && activeHitIndex === hitIdx;
    const handColor =
      hand === 'R'
        ? isHitNow
          ? '#38bdf8'
          : '#7dd3fc'
        : isHitNow
          ? '#fb7185'
          : '#fda4af';

    return (
      <text
        x={x}
        y="92"
        textAnchor="middle"
        fill={handColor}
        fontSize={isHitNow ? fontSize + 2 : fontSize}
        fontWeight="900"
      >
        {hand}
      </text>
    );
  };

  return (
    <div
      className="relative flex flex-col items-center justify-center rounded-2xl transition-all duration-100 select-none py-2 px-1 sm:py-3 sm:px-1.5"
      style={{
        border: isActiveBeat ? `2px solid ${borderColor}` : '2px solid transparent',
        backgroundColor: isActiveBeat ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
        boxShadow: isActiveBeat
          ? `0 0 24px ${glow}, inset 0 0 12px rgba(255,255,255,0.06)`
          : 'none',
      }}
    >
      <svg viewBox="0 0 100 98" className="w-full max-w-[185px] h-32 sm:h-36 overflow-visible">
        {/* Staff middle line */}
        <line
          x1="0"
          y1="54"
          x2="100"
          y2="54"
          stroke="rgba(148, 163, 184, 0.3)"
          strokeWidth="1.5"
        />

        {/* Semínima */}
        {cell === 'quarter' && (
          <g>
            <line x1="54.5" y1="15" x2="54.5" y2="53" stroke={stroke} strokeWidth="2.6" />
            <ellipse
              cx="49"
              cy="54"
              rx="7.2"
              ry="5.2"
              transform="rotate(-18 49 54)"
              fill={fill}
            />
            <text
              x="49"
              y="74"
              textAnchor="middle"
              fill={isActiveBeat ? '#ffffff' : '#94a3b8'}
              fontSize="11.5"
              fontWeight="800"
            >
              {beatNumber}
            </text>
            {renderHandLabel(49, 0)}
          </g>
        )}

        {/* Colcheias */}
        {cell === '8ths' && (
          <g>
            <rect x="31" y="13" width="44" height="5" rx="1" fill={fill} />
            {[28, 70].map((cx, i) => (
              <g key={i}>
                <line x1={cx + 4.5} y1="14" x2={cx + 4.5} y2="53" stroke={stroke} strokeWidth="2.5" />
                <ellipse
                  cx={cx}
                  cy="54"
                  rx="6.6"
                  ry="4.8"
                  transform={`rotate(-18 ${cx} 54)`}
                  fill={fill}
                />
              </g>
            ))}
            <text x="28" y="74" textAnchor="middle" fill={isActiveBeat ? '#ffffff' : '#94a3b8'} fontSize="11" fontWeight="800">
              {beatNumber}
            </text>
            <text x="70" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="11" fontWeight="700">
              &amp;
            </text>
            {renderHandLabel(28, 0)}
            {renderHandLabel(70, 1)}
          </g>
        )}

        {/* Contratempo (pausa de colcheia + colcheia) */}
        {cell === 'rest8_8' && (
          <g>
            <circle cx="26" cy="42" r="3.4" fill={fill} opacity={isActiveBeat ? 0.95 : 0.7} />
            <path
              d="M27 44 C31 44, 34 41, 36 37 L30 59"
              fill="none"
              stroke={stroke}
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity={isActiveBeat ? 0.95 : 0.7}
            />
            <line x1="72.5" y1="15" x2="72.5" y2="53" stroke={stroke} strokeWidth="2.5" />
            <path
              d="M72.5 15 C81 20, 84 27, 80 34"
              fill="none"
              stroke={stroke}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <ellipse
              cx="68"
              cy="54"
              rx="6.6"
              ry="4.8"
              transform={`rotate(-18 68 54)`}
              fill={fill}
            />
            <text x="68" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="11" fontWeight="700">
              &amp;
            </text>
            {renderHandLabel(68, 0)}
          </g>
        )}

        {/* Semicolcheias (4) */}
        {cell === '16ths' && (
          <g>
            <rect x="19" y="12" width="65" height="4.5" rx="1" fill={fill} />
            <rect x="19" y="19" width="65" height="4.5" rx="1" fill={fill} />
            {[16, 37, 58, 79].map((cx, i) => (
              <g key={i}>
                <line x1={cx + 4.5} y1="13" x2={cx + 4.5} y2="53" stroke={stroke} strokeWidth="2.4" />
                <ellipse
                  cx={cx}
                  cy="54"
                  rx="6.2"
                  ry="4.5"
                  transform={`rotate(-18 ${cx} 54)`}
                  fill={fill}
                />
              </g>
            ))}
            <text x="16" y="74" textAnchor="middle" fill={isActiveBeat ? '#ffffff' : '#94a3b8'} fontSize="11" fontWeight="800">
              {beatNumber}
            </text>
            <text x="37" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="11" fontWeight="700">
              e
            </text>
            <text x="58" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="11" fontWeight="700">
              &amp;
            </text>
            <text x="79" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="11" fontWeight="700">
              a
            </text>
            {renderHandLabel(16, 0)}
            {renderHandLabel(37, 1)}
            {renderHandLabel(58, 2)}
            {renderHandLabel(79, 3)}
          </g>
        )}

        {/* Colcheia + 2 Semicolcheias */}
        {cell === '8_16_16' && (
          <g>
            <rect x="21" y="12" width="63" height="4.5" rx="1" fill={fill} />
            <rect x="59" y="19" width="25" height="4.5" rx="1" fill={fill} />
            {[18, 56, 79].map((cx, i) => (
              <g key={i}>
                <line x1={cx + 4.5} y1="13" x2={cx + 4.5} y2="53" stroke={stroke} strokeWidth="2.4" />
                <ellipse
                  cx={cx}
                  cy="54"
                  rx="6.2"
                  ry="4.5"
                  transform={`rotate(-18 ${cx} 54)`}
                  fill={fill}
                />
              </g>
            ))}
            <text x="18" y="74" textAnchor="middle" fill={isActiveBeat ? '#ffffff' : '#94a3b8'} fontSize="11" fontWeight="800">
              {beatNumber}
            </text>
            <text x="56" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="11" fontWeight="700">
              &amp;
            </text>
            <text x="79" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="11" fontWeight="700">
              a
            </text>
            {renderHandLabel(18, 0)}
            {renderHandLabel(56, 1)}
            {renderHandLabel(79, 2)}
          </g>
        )}

        {/* 2 Semicolcheias + Colcheia */}
        {cell === '16_16_8' && (
          <g>
            <rect x="21" y="12" width="63" height="4.5" rx="1" fill={fill} />
            <rect x="21" y="19" width="25" height="4.5" rx="1" fill={fill} />
            {[18, 41, 79].map((cx, i) => (
              <g key={i}>
                <line x1={cx + 4.5} y1="13" x2={cx + 4.5} y2="53" stroke={stroke} strokeWidth="2.4" />
                <ellipse
                  cx={cx}
                  cy="54"
                  rx="6.2"
                  ry="4.5"
                  transform={`rotate(-18 ${cx} 54)`}
                  fill={fill}
                />
              </g>
            ))}
            <text x="18" y="74" textAnchor="middle" fill={isActiveBeat ? '#ffffff' : '#94a3b8'} fontSize="11" fontWeight="800">
              {beatNumber}
            </text>
            <text x="41" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="11" fontWeight="700">
              e
            </text>
            <text x="79" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="11" fontWeight="700">
              &amp;
            </text>
            {renderHandLabel(18, 0)}
            {renderHandLabel(41, 1)}
            {renderHandLabel(79, 2)}
          </g>
        )}

        {/* Síncopa (semicolcheia + colcheia + semicolcheia) */}
        {cell === 'syncopa' && (
          <g>
            <rect x="21" y="12" width="63" height="4.5" rx="1" fill={fill} />
            {/* Partial 16th hooks on first and last notes */}
            <rect x="21" y="19" width="12" height="4.5" rx="1" fill={fill} />
            <rect x="72" y="19" width="12" height="4.5" rx="1" fill={fill} />
            {[18, 44, 79].map((cx, i) => (
              <g key={i}>
                <line x1={cx + 4.5} y1="13" x2={cx + 4.5} y2="53" stroke={stroke} strokeWidth="2.4" />
                <ellipse
                  cx={cx}
                  cy="54"
                  rx="6.2"
                  ry="4.5"
                  transform={`rotate(-18 ${cx} 54)`}
                  fill={fill}
                />
              </g>
            ))}
            <text x="18" y="74" textAnchor="middle" fill={isActiveBeat ? '#ffffff' : '#94a3b8'} fontSize="11" fontWeight="800">
              {beatNumber}
            </text>
            <text x="44" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="11" fontWeight="700">
              e
            </text>
            <text x="79" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="11" fontWeight="700">
              a
            </text>
            {renderHandLabel(18, 0)}
            {renderHandLabel(44, 1)}
            {renderHandLabel(79, 2)}
          </g>
        )}

        {/* Tercina (3) */}
        {cell === 'triplet' && (
          <g>
            <text
              x="51"
              y="9"
              textAnchor="middle"
              fill={isActiveBeat ? '#ffffff' : color}
              fontSize="11.5"
              fontWeight="900"
            >
              3
            </text>
            <rect x="22" y="14" width="60" height="4.8" rx="1" fill={fill} />
            {[19, 48, 77].map((cx, i) => (
              <g key={i}>
                <line x1={cx + 4.5} y1="15" x2={cx + 4.5} y2="53" stroke={stroke} strokeWidth="2.4" />
                <ellipse
                  cx={cx}
                  cy="54"
                  rx="6.2"
                  ry="4.5"
                  transform={`rotate(-18 ${cx} 54)`}
                  fill={fill}
                />
              </g>
            ))}
            <text x="19" y="74" textAnchor="middle" fill={isActiveBeat ? '#ffffff' : '#94a3b8'} fontSize="10.5" fontWeight="800">
              {beatNumber}
            </text>
            <text x="48" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="10.5" fontWeight="700">
              la
            </text>
            <text x="77" y="74" textAnchor="middle" fill={isActiveBeat ? '#e2e8f0' : '#64748b'} fontSize="10.5" fontWeight="700">
              le
            </text>
            {renderHandLabel(19, 0)}
            {renderHandLabel(48, 1)}
            {renderHandLabel(77, 2)}
          </g>
        )}

        {/* Sextina (6) */}
        {cell === 'sextuplet' && (
          <g>
            <text
              x="52"
              y="9"
              textAnchor="middle"
              fill={isActiveBeat ? '#ffffff' : color}
              fontSize="11.5"
              fontWeight="900"
            >
              6
            </text>
            <rect x="13" y="14" width="79" height="4" rx="1" fill={fill} />
            <rect x="13" y="20" width="79" height="4" rx="1" fill={fill} />
            {[10, 25, 40, 55, 70, 85].map((cx, i) => (
              <g key={i}>
                <line x1={cx + 3.5} y1="15" x2={cx + 3.5} y2="53" stroke={stroke} strokeWidth="2" />
                <ellipse
                  cx={cx}
                  cy="54"
                  rx="4.8"
                  ry="3.6"
                  transform={`rotate(-18 ${cx} 54)`}
                  fill={fill}
                />
                {renderHandLabel(cx, i, 8.8)}
              </g>
            ))}
            <text x="50" y="74" textAnchor="middle" fill={isActiveBeat ? '#ffffff' : '#94a3b8'} fontSize="10" fontWeight="800">
              {beatNumber} (sextina)
            </text>
          </g>
        )}

        {/* Fusas (8) */}
        {cell === '32nds' && (
          <g>
            <rect x="11" y="11" width="81" height="3.4" rx="0.8" fill={fill} />
            <rect x="11" y="16" width="81" height="3.4" rx="0.8" fill={fill} />
            <rect x="11" y="21" width="81" height="3.4" rx="0.8" fill={fill} />
            {[8, 19.5, 31, 42.5, 54, 65.5, 77, 88.5].map((cx, i) => (
              <g key={i}>
                <line x1={cx + 2.8} y1="12" x2={cx + 2.8} y2="53" stroke={stroke} strokeWidth="1.7" />
                <ellipse
                  cx={cx}
                  cy="54"
                  rx="3.9"
                  ry="3"
                  transform={`rotate(-18 ${cx} 54)`}
                  fill={fill}
                />
                {renderHandLabel(cx, i, 7.6)}
              </g>
            ))}
            <text x="50" y="74" textAnchor="middle" fill={isActiveBeat ? '#ffffff' : '#94a3b8'} fontSize="10" fontWeight="800">
              {beatNumber} (fusas)
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

interface AnimatedPadHandsProps {
  activeHand: 'R' | 'L' | null;
  hitSeq: number;
}

function AnimatedPadHands({ activeHand, hitSeq }: AnimatedPadHandsProps) {
  const isLeftHit = activeHand === 'L';
  const isRightHit = activeHand === 'R';

  return (
    <div className="hidden md:flex relative bg-gradient-to-b from-[#0d1020] to-[#080a14] border border-white/10 rounded-2xl p-3 sm:p-4 flex-col items-center justify-center overflow-hidden">
      <div className="relative w-full max-w-[360px] aspect-[540/380] rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-black">
        {/* Real pad background from video */}
        <img
          src="/echo/pad-bg.webp"
          alt="Pad de estudo"
          className="w-full h-full object-cover object-center select-none pointer-events-none"
        />

        {/* Overlay SVG for realistic perspective drumsticks + shadows + impact */}
        <svg
          viewBox="0 0 360 250"
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        >
          <defs>
            <linearGradient id="woodStickL" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#6b4423" />
              <stop offset="45%" stopColor="#a87648" />
              <stop offset="85%" stopColor="#cfa273" />
              <stop offset="100%" stopColor="#b08052" />
            </linearGradient>
            <linearGradient id="woodStickR" x1="1" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#6b4423" />
              <stop offset="45%" stopColor="#a87648" />
              <stop offset="85%" stopColor="#cfa273" />
              <stop offset="100%" stopColor="#b08052" />
            </linearGradient>
            <filter id="stickBlurShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.2" />
            </filter>
          </defs>

          {/* Realistic pad shadows matching video lighting */}
          <line
            x1="48"
            y1="235"
            x2={isLeftHit ? '122' : '128'}
            y2={isLeftHit ? '104' : '138'}
            stroke="rgba(15, 10, 5, 0.36)"
            strokeWidth={isLeftHit ? '9' : '11'}
            strokeLinecap="round"
            filter="url(#stickBlurShadow)"
          />
          <line
            x1="312"
            y1="235"
            x2={isRightHit ? '234' : '226'}
            y2={isRightHit ? '104' : '138'}
            stroke="rgba(15, 10, 5, 0.36)"
            strokeWidth={isRightHit ? '9' : '11'}
            strokeLinecap="round"
            filter="url(#stickBlurShadow)"
          />

          {/* Impact ripples */}
          {isLeftHit && (
            <circle
              key={`l-${hitSeq}`}
              cx="126"
              cy="96"
              r="18"
              fill="rgba(251, 113, 133, 0.2)"
              stroke="#fb7185"
              strokeWidth="2.2"
            />
          )}
          {isRightHit && (
            <circle
              key={`r-${hitSeq}`}
              cx="234"
              cy="96"
              r="18"
              fill="rgba(56, 189, 248, 0.2)"
              stroke="#38bdf8"
              strokeWidth="2.2"
            />
          )}

          {/* Left Drumstick (perspective from bottom-left) */}
          <g
            style={{
              transformOrigin: '-10px 240px',
              transform: isLeftHit
                ? 'rotate(5deg) translate(2px, 4px)'
                : 'rotate(-9deg) translate(-2px, -8px)',
              transition: 'transform 45ms ease-out',
            }}
          >
            <polygon
              points="-18,225 4,242 126,95 121,91"
              fill="url(#woodStickL)"
              stroke="#4a2e16"
              strokeWidth="0.6"
            />
            <ellipse
              cx="125"
              cy="91"
              rx="6.2"
              ry="4.8"
              transform="rotate(-48 125 91)"
              fill="#9e7147"
              stroke="#5b3a1c"
              strokeWidth="0.8"
            />
          </g>

          {/* Right Drumstick (perspective from bottom-right) */}
          <g
            style={{
              transformOrigin: '370px 240px',
              transform: isRightHit
                ? 'rotate(-5deg) translate(-2px, 4px)'
                : 'rotate(9deg) translate(2px, -8px)',
              transition: 'transform 45ms ease-out',
            }}
          >
            <polygon
              points="378,225 356,242 234,95 239,91"
              fill="url(#woodStickR)"
              stroke="#4a2e16"
              strokeWidth="0.6"
            />
            <ellipse
              cx="235"
              cy="91"
              rx="6.2"
              ry="4.8"
              transform="rotate(48 235 91)"
              fill="#9e7147"
              stroke="#5b3a1c"
              strokeWidth="0.8"
            />
          </g>
        </svg>
      </div>
    </div>
  );
}

export default function EchoPlayingView() {
  const [level, setLevel] = useState<EchoDifficultyLevel>('iniciante');
  const [rhythms, setRhythms] = useState<EchoRhythm[]>(() => [
    generateNextEchoRhythm(1, 'iniciante'),
  ]);
  const [rhythmIdx, setRhythmIdx] = useState(0);
  const [bpm, setBpm] = useState(110);
  const [isPlaying, setIsPlaying] = useState(false);
  const [phase, setPhase] = useState<EchoPhase>('idle');
  const [activeBeat, setActiveBeat] = useState<number | null>(null);
  const [activeHitIndex, setActiveHitIndex] = useState<number | null>(null);
  const [activeHand, setActiveHand] = useState<'R' | 'L' | null>(null);
  const [hitSeq, setHitSeq] = useState(0);
  const [clickEnabled, setClickEnabled] = useState(true);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const snareForteRef = useRef<AudioBuffer | null>(null);
  const snareLeveRef = useRef<AudioBuffer | null>(null);
  const timerIdRef = useRef<number | null>(null);
  const uiTimeoutsRef = useRef<number[]>([]);
  const handResetTimeoutRef = useRef<number | null>(null);

  const stateRef = useRef({
    bpm,
    level,
    rhythmIdx,
    rhythms,
    clickEnabled,
    phase: 'count-in' as EchoPhase,
    beatInBar: 0,
    nextBeatTime: 0,
  });

  useEffect(() => {
    stateRef.current.bpm = bpm;
  }, [bpm]);

  useEffect(() => {
    stateRef.current.level = level;
  }, [level]);

  useEffect(() => {
    stateRef.current.clickEnabled = clickEnabled;
  }, [clickEnabled]);

  const ensureRhythmAt = (idx: number): EchoRhythm => {
    const list = stateRef.current.rhythms;
    if (idx < list.length) return list[idx];
    const nextList = [...list];
    while (nextList.length <= idx) {
      const prev = nextList[nextList.length - 1];
      nextList.push(
        generateNextEchoRhythm(nextList.length + 1, stateRef.current.level, prev?.beats)
      );
    }
    stateRef.current.rhythms = nextList;
    setRhythms(nextList);
    return nextList[idx];
  };

  const handleSelectLevel = (nextLevel: EchoDifficultyLevel) => {
    if (nextLevel === level) return;
    const starter = [generateNextEchoRhythm(1, nextLevel)];
    stateRef.current.level = nextLevel;
    stateRef.current.rhythms = starter;
    stateRef.current.rhythmIdx = 0;
    setLevel(nextLevel);
    setRhythms(starter);
    setRhythmIdx(0);
    if (isPlaying) {
      void startPlayback(0);
    } else {
      setPhase('idle');
      setActiveBeat(null);
      setActiveHitIndex(null);
      setActiveHand(null);
    }
  };

  const ensureAudioBuffers = async () => {
    if (!audioCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (!snareForteRef.current) {
      try {
        const res = await fetch('/partituras/caixa-forte.wav');
        if (res.ok) {
          snareForteRef.current = await ctx.decodeAudioData(await res.arrayBuffer());
        }
      } catch {
        // Fallback to synth
      }
    }
    if (!snareLeveRef.current) {
      try {
        const res = await fetch('/partituras/caixa-leve.wav');
        if (res.ok) {
          snareLeveRef.current = await ctx.decodeAudioData(await res.arrayBuffer());
        }
      } catch {
        // Fallback to synth
      }
    }
    return ctx;
  };

  const clearScheduled = () => {
    if (timerIdRef.current !== null) {
      window.clearInterval(timerIdRef.current);
      timerIdRef.current = null;
    }
    uiTimeoutsRef.current.forEach((t) => window.clearTimeout(t));
    uiTimeoutsRef.current = [];
    if (handResetTimeoutRef.current !== null) {
      window.clearTimeout(handResetTimeoutRef.current);
      handResetTimeoutRef.current = null;
    }
  };

  const stopPlayback = (nextPhase: EchoPhase = 'idle') => {
    clearScheduled();
    setIsPlaying(false);
    setPhase(nextPhase);
    setActiveBeat(null);
    setActiveHitIndex(null);
    setActiveHand(null);
  };

  useEffect(() => {
    return () => {
      clearScheduled();
    };
  }, []);

  const pushUiTimeout = (tId: number) => {
    uiTimeoutsRef.current.push(tId);
    if (uiTimeoutsRef.current.length > 96) {
      uiTimeoutsRef.current = uiTimeoutsRef.current.slice(-48);
    }
  };

  const scheduleBeat = (
    ctx: AudioContext,
    schedPhase: EchoPhase,
    schedRhythmIdx: number,
    beatIdx: number,
    beatTime: number,
    beatDur: number
  ) => {
    const isDownbeat = beatIdx === 0;

    // Beat highlight UI update
    const beatDelayMs = Math.max(0, (beatTime - ctx.currentTime) * 1000);
    pushUiTimeout(
      window.setTimeout(() => {
        setPhase(schedPhase);
        setRhythmIdx(schedRhythmIdx);
        setActiveBeat(beatIdx);
        if (schedPhase !== 'listen') {
          setActiveHitIndex(null);
          setActiveHand(null);
        }
      }, beatDelayMs)
    );

    // Metronome click on beat start
    if (stateRef.current.clickEnabled || schedPhase === 'count-in') {
      playMetronomeClick(ctx, beatTime, isDownbeat);
    }

    // Schedule every subdivision hit in LISTEN phase
    if (schedPhase === 'listen') {
      const rhythm = ensureRhythmAt(schedRhythmIdx);
      const cell = rhythm.beats[beatIdx];
      const offsets = ECHO_BEAT_OFFSETS[cell];
      const handsMatrix = getEchoRhythmHands(rhythm.beats);
      const beatHands = handsMatrix[beatIdx];

      offsets.forEach((frac, hitIdx) => {
        const hitTime = beatTime + frac * beatDur;
        const hitHand = beatHands[hitIdx];
        const isOnBeat = frac === 0;

        triggerRudimentAudioStep({
          ctx,
          val: isOnBeat ? 2 : 1,
          accented: isOnBeat,
          stepDurationSec: beatDur / Math.max(1, offsets.length),
          clickEnabled: false,
          isBeatStart: isOnBeat,
          isDownbeat: isDownbeat && isOnBeat,
          snareForteBuffer: snareForteRef.current,
          snareLeveBuffer: snareLeveRef.current,
          scheduleTime: hitTime,
          instrument: 'snare',
        });

        const hitDelayMs = Math.max(0, (hitTime - ctx.currentTime) * 1000);
        pushUiTimeout(
          window.setTimeout(() => {
            setActiveHitIndex(hitIdx);
            setActiveHand(hitHand);
            setHitSeq((s) => s + 1);
            if (handResetTimeoutRef.current !== null) {
              window.clearTimeout(handResetTimeoutRef.current);
            }
            const holdMs = Math.max(30, Math.min(70, (beatDur / Math.max(1, offsets.length)) * 650));
            handResetTimeoutRef.current = window.setTimeout(() => {
              setActiveHand(null);
            }, holdMs);
          }, hitDelayMs)
        );
      });
    }
  };

  const startPlayback = async (startIdx = rhythmIdx) => {
    const ctx = await ensureAudioBuffers();
    clearScheduled();

    stateRef.current = {
      ...stateRef.current,
      rhythmIdx: startIdx,
      phase: 'count-in',
      beatInBar: 0,
      nextBeatTime: ctx.currentTime + 0.06,
    };

    setIsPlaying(true);
    setPhase('count-in');
    setActiveBeat(0);
    setActiveHitIndex(null);

    const lookaheadMs = 25;
    const scheduleAheadSec = 0.14;

    timerIdRef.current = window.setInterval(() => {
      const st = stateRef.current;
      const beatDur = 60 / st.bpm;

      while (st.nextBeatTime < ctx.currentTime + scheduleAheadSec) {
        scheduleBeat(ctx, st.phase, st.rhythmIdx, st.beatInBar, st.nextBeatTime, beatDur);

        st.nextBeatTime += beatDur;
        st.beatInBar += 1;

        if (st.beatInBar >= 4) {
          st.beatInBar = 0;
          if (st.phase === 'count-in') {
            st.phase = 'listen';
          } else if (st.phase === 'listen') {
            st.phase = 'your-turn';
          } else if (st.phase === 'your-turn') {
            st.rhythmIdx += 1;
            ensureRhythmAt(st.rhythmIdx);
            st.phase = 'listen';
          }
        }
      }
    }, lookaheadMs);
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback('idle');
    } else {
      const startAt = phase === 'completed' ? 0 : rhythmIdx;
      if (phase === 'completed') setRhythmIdx(0);
      void startPlayback(startAt);
    }
  };

  const handleSelectRhythm = (nextIdx: number) => {
    const clamped = Math.max(0, nextIdx);
    ensureRhythmAt(clamped);
    setRhythmIdx(clamped);
    if (isPlaying) {
      void startPlayback(clamped);
    } else {
      setPhase('idle');
      setActiveBeat(null);
      setActiveHitIndex(null);
      setActiveHand(null);
    }
  };

  const currentRhythm = rhythms[rhythmIdx] ?? rhythms[0];
  const currentHands = useMemo(
    () => getEchoRhythmHands(currentRhythm.beats),
    [currentRhythm]
  );

  return (
    <div className="bg-gradient-to-b from-[#0b0d1b] via-[#101329] to-[#0b0d1b] border border-indigo-500/35 rounded-3xl p-2.5 sm:p-7 shadow-2xl space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="text-center space-y-1.5">
        <h2 className="text-2xl sm:text-3xl font-black tracking-tight bg-gradient-to-r from-indigo-300 via-purple-300 to-sky-300 bg-clip-text text-transparent">
          Eco Rítmico
        </h2>
        <p className="text-sm font-bold text-slate-300">
          Ouça e repita!
        </p>
      </div>

      {/* 3 Difficulty Phases */}
      <div className="space-y-2">
        <div className="grid grid-cols-3 gap-2 max-w-md mx-auto">
          {(
            [
              { id: 'iniciante', activeClass: 'bg-emerald-500 text-black border-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.3)]' },
              { id: 'intermediario', activeClass: 'bg-amber-400 text-black border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.3)]' },
              { id: 'avancado', activeClass: 'bg-purple-500 text-white border-purple-400 shadow-[0_0_16px_rgba(168,85,247,0.35)]' },
            ] as const
          ).map((item) => {
            const isSelected = level === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectLevel(item.id)}
                className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-black border transition-all active:scale-95 ${
                  isSelected
                    ? item.activeClass
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                {ECHO_LEVEL_CONFIG[item.id].label}
              </button>
            );
          })}
        </div>
        <p className="text-center text-xs font-medium text-slate-400">
          {ECHO_LEVEL_CONFIG[level].description}
        </p>
      </div>

      {/* Rhythm Strip (4 beats: 2x2 large on mobile, 4-across on desktop) */}
      <div className="bg-black/35 border border-white/10 rounded-2xl p-2.5 sm:p-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4 items-center">
          {currentRhythm.beats.map((cell, idx) => (
            <BeatCellSvg
              key={`${currentRhythm.number}-${idx}`}
              cell={cell}
              beatNumber={idx + 1}
              hands={currentHands[idx]}
              isActiveBeat={
                (phase === 'listen' || phase === 'your-turn') && activeBeat === idx
              }
              activeHitIndex={activeBeat === idx ? activeHitIndex : null}
              color={currentRhythm.theme.note}
              glow={currentRhythm.theme.glow}
              borderColor={currentRhythm.theme.border}
            />
          ))}
        </div>
      </div>

      {/* Phase Status Banner */}
      <div className="flex flex-col items-center justify-center min-h-[56px] space-y-2">
        {phase === 'count-in' && (
          <>
            <div className="text-2xl sm:text-3xl font-black tracking-wide text-sky-300 animate-pulse">
              CONTAGEM
            </div>
            <div className="flex items-center gap-2">
              {[0, 1, 2, 3].map((b) => (
                <span
                  key={b}
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                    activeBeat === b
                      ? 'bg-sky-400 text-black scale-110 shadow-[0_0_14px_rgba(56,189,248,0.65)]'
                      : 'bg-white/10 text-slate-400'
                  }`}
                >
                  {b + 1}
                </span>
              ))}
            </div>
          </>
        )}

        {phase === 'listen' && (
          <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-2xl bg-indigo-500/15 border border-indigo-400/40 text-indigo-200 text-xl sm:text-2xl font-black tracking-wider">
            <Ear size={22} className="text-indigo-300" />
            <span>OUÇA</span>
          </div>
        )}

        {phase === 'your-turn' && (
          <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 text-xl sm:text-2xl font-black tracking-wider shadow-[0_0_24px_rgba(16,185,129,0.25)]">
            <Hand size={22} className="text-emerald-300" />
            <span>SUA VEZ!</span>
          </div>
        )}

        {phase === 'completed' && (
          <div className="text-lg sm:text-xl font-black text-amber-300">
            Sessão finalizada! Clique em Tocar para continuar.
          </div>
        )}
      </div>

      {/* Animated Practice Pad + Sticks */}
      <AnimatedPadHands activeHand={activeHand} hitSeq={hitSeq} />

      {/* Controls: Play, Rhythm Nav, Click, BPM (1-by-1) */}
      <div className="bg-black/40 border border-white/10 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectRhythm(rhythmIdx - 1)}
            disabled={rhythmIdx === 0}
            className="h-11 w-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white flex items-center justify-center active:scale-95"
            title="Ritmo anterior"
          >
            <ChevronLeft size={20} />
          </button>

          <button
            type="button"
            onClick={handleTogglePlay}
            className={`h-11 px-7 rounded-xl font-black text-sm flex items-center gap-2 transition-all active:scale-95 ${
              isPlaying
                ? 'bg-red-500 hover:bg-red-400 text-white shadow-[0_0_18px_rgba(239,68,68,0.35)]'
                : 'bg-gradient-to-r from-indigo-500 to-sky-400 hover:from-indigo-400 hover:to-sky-300 text-black shadow-[0_0_18px_rgba(99,102,241,0.35)]'
            }`}
          >
            {isPlaying ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
            <span>{isPlaying ? 'PARAR' : 'TOCAR'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectRhythm(rhythmIdx + 1)}
            className="h-11 w-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white flex items-center justify-center active:scale-95"
            title="Próximo ritmo"
          >
            <ChevronRight size={20} />
          </button>

          <button
            type="button"
            onClick={() => {
              stopPlayback('idle');
              setRhythmIdx(0);
            }}
            className="h-11 px-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 active:scale-95"
            title="Voltar ao Ritmo 1"
          >
            <RotateCcw size={14} />
            <span>Início</span>
          </button>

          <button
            type="button"
            onClick={() => setClickEnabled((v) => !v)}
            className={`h-11 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors active:scale-95 ${
              clickEnabled
                ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200'
                : 'bg-zinc-800 border-zinc-700 text-zinc-400'
            }`}
            title="Ligar/desligar metrônomo"
          >
            {clickEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>Click</span>
          </button>
        </div>

        {/* Fine-grained BPM Slider + (- / +) */}
        <div className="flex flex-col sm:flex-row items-center gap-3 max-w-md mx-auto pt-1">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setBpm((b) => Math.max(40, b - 1))}
              className="w-9 h-9 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-black text-base active:scale-95"
              title="Diminuir 1 BPM"
            >
              -
            </button>
            <span className="text-sm font-black text-indigo-300 tabular-nums min-w-[78px] text-center">
              {bpm} BPM
            </span>
            <button
              type="button"
              onClick={() => setBpm((b) => Math.min(200, b + 1))}
              className="w-9 h-9 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-black text-base active:scale-95"
              title="Aumentar 1 BPM"
            >
              +
            </button>
          </div>
          <input
            type="range"
            min={40}
            max={200}
            step={1}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            className="w-full accent-indigo-400 cursor-pointer"
            aria-label="Ajustar BPM do Eco Rítmico"
          />
        </div>
      </div>
    </div>
  );
}
