import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  CheckCircle2,
  Code2,
  Cpu,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';

export type SimulatorId = 'robot-maze' | 'binary-logic' | 'algorithm-lab';

interface InteractiveSimulatorsProps {
  initialSimulator?: SimulatorId;
}

export const InteractiveSimulators: React.FC<InteractiveSimulatorsProps> = ({
  initialSimulator = 'robot-maze',
}) => {
  const [activeSim, setActiveSim] = useState<SimulatorId>(initialSimulator);

  useEffect(() => {
    setActiveSim(initialSimulator);
  }, [initialSimulator]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#7C3AED] mb-1">
            Логарифм Лаборатори · Кодчилолын идэвхтэй дадлага
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#172033]">
            Интерактив симуляторууд
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
            Бүх ангийн сурагчдад зориулсан блок кодчилол, хоёртын тоолол, логик
            хаалга болон алгоритмын хурдыг турших симулятор.
          </p>
        </div>

        {/* Segmented Simulator Switcher (Blue/Purple Gradient Theme) */}
        <div className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveSim('robot-maze')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeSim === 'robot-maze'
                ? 'bg-gradient-to-r from-[#06B6D4] to-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-[#172033] hover:bg-slate-50'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            Робот замчлал (4–5)
          </button>
          <button
            type="button"
            onClick={() => setActiveSim('binary-logic')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeSim === 'binary-logic'
                ? 'bg-gradient-to-r from-blue-600 to-[#7C3AED] text-white shadow-sm'
                : 'text-slate-600 hover:text-[#172033] hover:bg-slate-50'
            }`}
          >
            <Cpu className="w-4 h-4" />
            Хоёртын логик (6–7)
          </button>
          <button
            type="button"
            onClick={() => setActiveSim('algorithm-lab')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeSim === 'algorithm-lab'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-sm'
                : 'text-slate-600 hover:text-[#172033] hover:bg-slate-50'
            }`}
          >
            <Code2 className="w-4 h-4" />
            Алгоритм O(log n) (8–9)
          </button>
        </div>
      </div>

      {activeSim === 'robot-maze' && <RobotMazeSimulator />}
      {activeSim === 'binary-logic' && <BinaryLogicSimulator />}
      {activeSim === 'algorithm-lab' && <AlgorithmLabSimulator />}
    </div>
  );
};

// ============================================================================
// 1. Robot Maze Simulator (Grades 4-5)
// ============================================================================
type RobotCmd = 'FORWARD' | 'LEFT' | 'RIGHT' | 'REPEAT_2_FWD';

const MAZE_SIZE = 6;
const WALLS = new Set(['1,1', '1,2', '3,1', '3,3', '3,4', '4,1', '2,4']);
const CRYSTALS = new Set(['0,2', '2,2', '4,4']);
const GOAL = { r: 5, c: 5 };

const DIR_VECTORS = [
  { dr: -1, dc: 0, label: 'Хойд', arrow: '▲' },
  { dr: 0, dc: 1, label: 'Зүүн (Баруун тийш)', arrow: '▶' },
  { dr: 1, dc: 0, label: 'Өмнө', arrow: '▼' },
  { dr: 0, dc: -1, label: 'Баруун (Зүүн тийш)', arrow: '◀' },
];

const RobotMazeSimulator: React.FC = () => {
  const [queue, setQueue] = useState<RobotCmd[]>([
    'FORWARD',
    'FORWARD',
    'RIGHT',
    'REPEAT_2_FWD',
  ]);
  const [robot, setRobot] = useState({ r: 0, c: 0, dir: 1 });
  const [collected, setCollected] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<'idle' | 'running' | 'won' | 'crash'>('idle');
  const [message, setMessage] = useState(
    'Командууд нэмээд "Ажиллуулах" товчийг дарна уу.'
  );
  const timerRef = useRef<number | null>(null);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => stopTimer(), []);

  const resetRobot = () => {
    stopTimer();
    setRobot({ r: 0, c: 0, dir: 1 });
    setCollected(new Set());
    setStatus('idle');
    setMessage('Робот эхлэлийн (0,0) байрлалд ирлээ.');
  };

  const addCmd = (cmd: RobotCmd) => {
    if (queue.length >= 16 || status === 'running') return;
    setQueue((prev) => [...prev, cmd]);
  };

  const runQueue = () => {
    resetRobot();
    const expanded: ('FORWARD' | 'LEFT' | 'RIGHT')[] = [];
    queue.forEach((cmd) => {
      if (cmd === 'REPEAT_2_FWD') {
        expanded.push('FORWARD', 'FORWARD');
      } else {
        expanded.push(cmd);
      }
    });

    if (expanded.length === 0) {
      setMessage('Эхлээд дор хаяж нэг команд нэмнэ үү.');
      return;
    }

    setStatus('running');
    setMessage('Робот алгоритмыг гүйцэтгэж байна...');

    let step = 0;
    let cur = { r: 0, c: 0, dir: 1 };
    const found = new Set<string>();

    timerRef.current = window.setInterval(() => {
      if (step >= expanded.length) {
        stopTimer();
        if (cur.r === GOAL.r && cur.c === GOAL.c) {
          setStatus('won');
          setMessage(
            `Баяр хүргэе! Барианд амжилттай хүрч ${found.size}/3 болор цуглууллаа.`
          );
        } else {
          setStatus('idle');
          setMessage(
            'Командууд дууслаа. Барианд хүрэхийн тулд дахин оролдоорой.'
          );
        }
        return;
      }

      const act = expanded[step];
      step++;

      if (act === 'LEFT') {
        cur = { ...cur, dir: (cur.dir + 3) % 4 };
      } else if (act === 'RIGHT') {
        cur = { ...cur, dir: (cur.dir + 1) % 4 };
      } else {
        const vec = DIR_VECTORS[cur.dir];
        const nr = cur.r + vec.dr;
        const nc = cur.c + vec.dc;
        const key = `${nr},${nc}`;
        if (
          nr < 0 ||
          nr >= MAZE_SIZE ||
          nc < 0 ||
          nc >= MAZE_SIZE ||
          WALLS.has(key)
        ) {
          stopTimer();
          setStatus('crash');
          setMessage(
            'Анхаар! Робот хана эсвэл хязгаар мөргөлөө. Дахин засна уу.'
          );
          return;
        }
        cur = { ...cur, r: nr, c: nc };
        if (CRYSTALS.has(key)) {
          found.add(key);
          setCollected(new Set(found));
        }
      }

      setRobot(cur);
      if (cur.r === GOAL.r && cur.c === GOAL.c) {
        stopTimer();
        setStatus('won');
        setMessage(
          `Амжилттай! Робот барианд хүрч ${found.size}/3 болор цуглууллаа.`
        );
      }
    }, 320);
  };

  const cmdLabel = (cmd: RobotCmd) => {
    switch (cmd) {
      case 'FORWARD':
        return 'Урагш 1 алхам';
      case 'LEFT':
        return 'Зүүн эргэх';
      case 'RIGHT':
        return 'Баруун эргэх';
      case 'REPEAT_2_FWD':
        return '2x [Урагш алх]';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Interactive Stage (Left 7 cols) */}
      <div className="lg:col-span-7 arena-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#172033]">
              6×6 Робот Лабиринт Талбар
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Цэнхэр роботыг шар одтой бариа (5,5) руу хүргээрэй
            </p>
          </div>
          <div className="font-mono tabular-nums text-xs font-bold text-[#06B6D4]">
            Болор: {collected.size} / 3
          </div>
        </div>

        <div className="grid grid-cols-6 gap-2 max-w-md mx-auto">
          {Array.from({ length: MAZE_SIZE * MAZE_SIZE }).map((_, idx) => {
            const r = Math.floor(idx / MAZE_SIZE);
            const c = idx % MAZE_SIZE;
            const key = `${r},${c}`;
            const isRobot = robot.r === r && robot.c === c;
            const isWall = WALLS.has(key);
            const isGoal = GOAL.r === r && GOAL.c === c;
            const hasCrystal = CRYSTALS.has(key) && !collected.has(key);

            return (
              <div
                key={key}
                className={`aspect-square rounded-xl border flex items-center justify-center text-lg font-bold transition-colors ${
                  isRobot
                    ? 'bg-gradient-to-br from-[#7C3AED] to-[#06B6D4] border-transparent text-white shadow-md shadow-violet-500/30'
                    : isWall
                    ? 'bg-slate-700 border-slate-800 text-slate-300'
                    : isGoal
                    ? 'bg-amber-50 border-amber-300 text-[#F59E0B]'
                    : 'bg-[#F8FAFC] border-slate-200 text-slate-400'
                }`}
              >
                {isRobot ? (
                  <span aria-label="Робот">{DIR_VECTORS[robot.dir].arrow}</span>
                ) : isWall ? (
                  <span className="text-xs font-mono">#</span>
                ) : isGoal ? (
                  <Sparkles className="w-5 h-5" />
                ) : hasCrystal ? (
                  <span className="text-[#06B6D4] text-base">◆</span>
                ) : (
                  <span className="text-[10px] font-mono opacity-40">
                    {r},{c}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Status feedback bar */}
        <div
          className={`rounded-xl px-4 py-3 text-sm border flex items-center gap-2.5 ${
            status === 'won'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-medium'
              : status === 'crash'
              ? 'bg-rose-50 border-rose-200 text-rose-800 font-medium'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          {status === 'won' && <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />}
          <span>{message}</span>
        </div>
      </div>

      {/* Control & Concept Deck (Right 5 cols) */}
      <div className="lg:col-span-5 arena-card rounded-2xl p-6 space-y-5">
        <div>
          <h3 className="font-display text-lg font-bold text-[#172033] mb-1">
            Командын блокууд
          </h3>
          <p className="text-xs text-slate-500">
            Дарааллыг угсрахын тулд доорх блокууд дээр дарна уу (дээд тал нь 16).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => addCmd('FORWARD')}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-800 text-xs sm:text-sm font-semibold hover:bg-cyan-100 cursor-pointer"
          >
            <ArrowUp className="w-4 h-4 shrink-0" />
            Урагш явах
          </button>
          <button
            type="button"
            onClick={() => addCmd('REPEAT_2_FWD')}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-violet-50 border border-violet-200 text-[#7C3AED] text-xs sm:text-sm font-semibold hover:bg-violet-100 cursor-pointer"
          >
            <RotateCw className="w-4 h-4 shrink-0" />
            2x Давтах
          </button>
          <button
            type="button"
            onClick={() => addCmd('LEFT')}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs sm:text-sm font-semibold hover:bg-blue-100 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            Зүүн эргэх
          </button>
          <button
            type="button"
            onClick={() => addCmd('RIGHT')}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-pink-50 border border-pink-200 text-pink-700 text-xs sm:text-sm font-semibold hover:bg-pink-100 cursor-pointer"
          >
            <RotateCw className="w-4 h-4 shrink-0" />
            Баруун эргэх
          </button>
        </div>

        {/* Assembled Program Queue */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Угсарсан алгоритм ({queue.length}/16)</span>
            <button
              type="button"
              onClick={() => setQueue([])}
              className="text-rose-600 hover:text-rose-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Цэвэрлэх
            </button>
          </div>
          <div className="min-h-[140px] max-h-[210px] overflow-y-auto rounded-xl bg-[#F8FAFC] border border-slate-200 p-2.5 space-y-1.5">
            {queue.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">
                Командын жагсаалт хоосон байна
              </p>
            ) : (
              queue.map((cmd, idx) => (
                <div
                  key={`${cmd}-${idx}`}
                  className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-[#172033]"
                >
                  <span className="font-mono tabular-nums font-medium">
                    {idx + 1}. {cmdLabel(cmd)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQueue((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label="Устгах"
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={runQueue}
            disabled={status === 'running'}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl btn-gradient-primary font-semibold text-sm disabled:opacity-50 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Ажиллуулах
          </button>
          <button
            type="button"
            onClick={resetRobot}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#172033] text-sm font-medium hover:border-[#7C3AED] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Эхлүүлэх
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. Binary & Logic Gate Simulator (Grades 6-7)
// ============================================================================
const BIT_WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1];

const BinaryLogicSimulator: React.FC = () => {
  const [bits, setBits] = useState<number[]>([0, 1, 0, 0, 1, 1, 0, 0]);
  const [inputA, setInputA] = useState<0 | 1>(1);
  const [inputB, setInputB] = useState<0 | 1>(0);
  const [gateType, setGateType] = useState<'AND' | 'OR' | 'XOR' | 'NAND'>('AND');

  const decimalValue = bits.reduce(
    (sum, b, i) => sum + b * BIT_WEIGHTS[i],
    0
  );
  const hexValue = decimalValue.toString(16).toUpperCase().padStart(2, '0');
  const asciiChar =
    decimalValue >= 32 && decimalValue <= 126
      ? String.fromCharCode(decimalValue)
      : 'Тусгай тэмдэгт';

  const toggleBit = (index: number) => {
    setBits((prev) => prev.map((b, i) => (i === index ? (b === 1 ? 0 : 1) : b)));
  };

  const gateOutput = (() => {
    if (gateType === 'AND') return inputA & inputB;
    if (gateType === 'OR') return inputA | inputB;
    if (gateType === 'XOR') return inputA ^ inputB;
    return inputA & inputB ? 0 : 1;
  })();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* 8-Bit Binary Board */}
      <div className="lg:col-span-7 arena-card rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#172033]">
              8-Битийн Хоёртын Тооллын Самбар
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Бит бүрийг дарж 0 болон 1 төлөвийг өөрчилнө үү
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setBits([0, 1, 0, 0, 1, 1, 0, 0])}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-[#7C3AED] cursor-pointer"
            >
              'L' үсэг (76)
            </button>
            <button
              type="button"
              onClick={() => setBits([0, 0, 0, 0, 0, 0, 0, 0])}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-[#7C3AED] cursor-pointer"
            >
              Тэглэх
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
          {bits.map((bit, idx) => (
            <button
              key={BIT_WEIGHTS[idx]}
              type="button"
              onClick={() => toggleBit(idx)}
              className={`rounded-xl p-3 border text-center transition-all cursor-pointer ${
                bit === 1
                  ? 'bg-gradient-to-br from-[#7C3AED] to-[#06B6D4] border-transparent text-white shadow-md shadow-violet-500/25'
                  : 'bg-[#F8FAFC] border-slate-200 text-slate-500 hover:border-slate-300'
              }`}
            >
              <span
                className={`block text-[11px] font-mono mb-1 ${
                  bit === 1 ? 'text-cyan-100' : 'text-slate-400'
                }`}
              >
                {BIT_WEIGHTS[idx]}
              </span>
              <span className="block font-mono text-2xl font-bold tabular-nums">
                {bit}
              </span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="rounded-xl bg-cyan-50/70 border border-cyan-200 p-4">
            <p className="text-xs text-slate-600">Аравтын тоо (Decimal)</p>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-cyan-700 mt-1">
              {decimalValue}
            </p>
          </div>
          <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-4">
            <p className="text-xs text-slate-600">Арван зургаатын (Hex)</p>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-blue-700 mt-1">
              0x{hexValue}
            </p>
          </div>
          <div className="rounded-xl bg-violet-50/70 border border-violet-200 p-4">
            <p className="text-xs text-slate-600">ASCII тэмдэгт</p>
            <p className="font-mono text-2xl font-extrabold text-[#7C3AED] mt-1">
              {asciiChar}
            </p>
          </div>
        </div>
      </div>

      {/* Logic Gate Circuit Simulator */}
      <div className="lg:col-span-5 arena-card rounded-2xl p-6 space-y-5">
        <div>
          <h3 className="font-display text-xl font-bold text-[#172033]">
            Логик Хаалганы Хэлхээ
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Процессорын үндсэн логик үйлдлийг туршина уу
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['AND', 'OR', 'XOR', 'NAND'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGateType(g)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                gateType === g
                  ? 'bg-gradient-to-r from-blue-600 to-[#7C3AED] text-white'
                  : 'bg-[#F8FAFC] border border-slate-200 text-slate-700 hover:border-blue-300'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-5 flex items-center justify-between gap-4">
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setInputA((p) => (p === 1 ? 0 : 1))}
              className={`w-24 px-3 py-2 rounded-lg border font-mono text-sm font-bold cursor-pointer ${
                inputA === 1
                  ? 'bg-cyan-50 border-cyan-400 text-cyan-800'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              Оролт A: {inputA}
            </button>
            <button
              type="button"
              onClick={() => setInputB((p) => (p === 1 ? 0 : 1))}
              className={`block w-24 px-3 py-2 rounded-lg border font-mono text-sm font-bold cursor-pointer ${
                inputB === 1
                  ? 'bg-cyan-50 border-cyan-400 text-cyan-800'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              Оролт B: {inputB}
            </button>
          </div>

          <div className="px-4 py-3 rounded-xl border border-violet-200 bg-violet-50 font-mono font-extrabold text-[#7C3AED] text-sm">
            {gateType}
          </div>

          <div
            className={`w-24 px-3 py-4 rounded-xl border text-center font-mono ${
              gateOutput === 1
                ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                : 'bg-white border-slate-200 text-slate-500'
            }`}
          >
            <span className="block text-[11px]">Гаралт</span>
            <span className="text-2xl font-extrabold">{gateOutput}</span>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {gateType === 'AND' &&
            'AND: Хоёр оролт хоёулаа 1 байх үед л гаралт 1 болно.'}
          {gateType === 'OR' && 'OR: Аль нэг оролт 1 байвал гаралт 1 болно.'}
          {gateType === 'XOR' &&
            'XOR: Хоёр оролт хоорондоо ялгаатай үед л гаралт 1 болно.'}
          {gateType === 'NAND' &&
            'NAND: Хоёр оролт хоёулаа 1 үед 0, бусад үед 1 болно.'}
        </p>
      </div>
    </div>
  );
};

// ============================================================================
// 3. Algorithm & O(log n) Lab (Grades 8-9)
// ============================================================================
const generateRandomArray = (len = 12) =>
  Array.from({ length: len }, () => Math.floor(Math.random() * 85) + 15);

const AlgorithmLabSimulator: React.FC = () => {
  const [algo, setAlgo] = useState<'bubble' | 'insertion' | 'binary'>('bubble');
  const [arr, setArr] = useState<number[]>(() => generateRandomArray(12));
  const [activeIndices, setActiveIndices] = useState<number[]>([]);
  const [foundIndex, setFoundIndex] = useState<number | null>(null);
  const [targetValue, setTargetValue] = useState<number>(50);
  const [stepsCount, setStepsCount] = useState(0);
  const [speedMs, setSpeedMs] = useState(260);
  const [running, setRunning] = useState(false);
  const [statusText, setStatusText] = useState(
    'Алгоритмаа сонгоод "Ажиллуулах" товчийг дарна уу.'
  );
  const timerRef = useRef<number | null>(null);

  const stop = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRunning(false);
  };

  useEffect(() => () => stop(), []);

  const shuffleNew = () => {
    stop();
    const next = generateRandomArray(12);
    if (algo === 'binary') {
      next.sort((a, b) => a - b);
      setTargetValue(next[Math.floor(Math.random() * next.length)]);
    }
    setArr(next);
    setActiveIndices([]);
    setFoundIndex(null);
    setStepsCount(0);
    setStatusText('Шинэ массив бэлэн боллоо.');
  };

  const selectAlgo = (nextAlgo: 'bubble' | 'insertion' | 'binary') => {
    stop();
    setAlgo(nextAlgo);
    setActiveIndices([]);
    setFoundIndex(null);
    setStepsCount(0);
    if (nextAlgo === 'binary') {
      const sorted = [...arr].sort((a, b) => a - b);
      setArr(sorted);
      setTargetValue(sorted[Math.floor(sorted.length * 0.65)]);
      setStatusText('Хоёртын хайлтад зориулж массивыг эрэмбэллээ.');
    } else {
      setStatusText('Эрэмбэлэлтийн алгоритм эхлүүлэхэд бэлэн.');
    }
  };

  const runAlgorithm = () => {
    stop();
    setFoundIndex(null);
    setStepsCount(0);
    setRunning(true);

    if (algo === 'binary') {
      const sorted = [...arr].sort((a, b) => a - b);
      setArr(sorted);
      let low = 0;
      let high = sorted.length - 1;
      let steps = 0;

      timerRef.current = window.setInterval(() => {
        if (low > high) {
          stop();
          setActiveIndices([]);
          setStatusText(`${targetValue} тоо массивт олдсонгүй (${steps} алхам).`);
          return;
        }
        const mid = Math.floor((low + high) / 2);
        steps++;
        setStepsCount(steps);
        setActiveIndices([low, mid, high]);
        setStatusText(
          `Алхам ${steps}: Дунд индекс [${mid}] = ${sorted[mid]} утгыг шалгаж байна.`
        );

        if (sorted[mid] === targetValue) {
          stop();
          setFoundIndex(mid);
          setStatusText(
            `Олдлоо! ${targetValue} утга индекс [${mid}] дээр ердөө ${steps} алхмаар олдлоо (O log n).`
          );
        } else if (sorted[mid] < targetValue) {
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }, speedMs);
      return;
    }

    const frames: { data: number[]; pair: number[] }[] = [];
    const copy = [...arr];
    if (algo === 'bubble') {
      for (let i = 0; i < copy.length; i++) {
        for (let j = 0; j < copy.length - i - 1; j++) {
          frames.push({ data: [...copy], pair: [j, j + 1] });
          if (copy[j] > copy[j + 1]) {
            [copy[j], copy[j + 1]] = [copy[j + 1], copy[j]];
            frames.push({ data: [...copy], pair: [j, j + 1] });
          }
        }
      }
    } else {
      for (let i = 1; i < copy.length; i++) {
        const key = copy[i];
        let j = i - 1;
        while (j >= 0 && copy[j] > key) {
          frames.push({ data: [...copy], pair: [j, j + 1] });
          copy[j + 1] = copy[j];
          j--;
        }
        copy[j + 1] = key;
        frames.push({ data: [...copy], pair: [j + 1] });
      }
    }

    let idx = 0;
    timerRef.current = window.setInterval(() => {
      if (idx >= frames.length) {
        stop();
        setActiveIndices([]);
        setStatusText(`Эрэмбэлэлт ${frames.length} алхмаар амжилттай дууслаа!`);
        return;
      }
      const frame = frames[idx];
      setArr(frame.data);
      setActiveIndices(frame.pair);
      idx++;
      setStepsCount(idx);
      setStatusText(`Харьцуулалт болон шилжилт: ${idx} / ${frames.length}`);
    }, Math.max(40, Math.floor(speedMs * 0.45)));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 arena-card rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#172033]">
              Алгоритмын Гүйцэтгэл Дүрслэгч
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">{statusText}</p>
          </div>
          <div className="font-mono tabular-nums text-xs font-bold text-[#7C3AED]">
            Нийт алхам: {stepsCount}
          </div>
        </div>

        {/* Bar Chart Visualization */}
        <div className="h-64 rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 flex items-end justify-between gap-2">
          {arr.map((val, idx) => {
            const isFound = foundIndex === idx;
            const isActive = activeIndices.includes(idx);
            return (
              <div
                key={idx}
                className="flex-1 flex flex-col items-center justify-end h-full gap-1.5"
              >
                <span className="font-mono tabular-nums text-[11px] text-slate-600 font-semibold">
                  {val}
                </span>
                <div
                  style={{ height: `${val}%` }}
                  className={`w-full rounded-t-lg transition-colors ${
                    isFound
                      ? 'bg-[#10B981]'
                      : isActive
                      ? 'bg-[#06B6D4]'
                      : 'bg-gradient-to-t from-blue-600 to-[#7C3AED]'
                  }`}
                />
                <span className="font-mono tabular-nums text-[10px] text-slate-400">
                  {idx}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Controls */}
      <div className="lg:col-span-4 arena-card rounded-2xl p-6 space-y-5">
        <div>
          <h3 className="font-display text-lg font-bold text-[#172033] mb-2">
            Алгоритм сонгох
          </h3>
          <div className="space-y-2">
            {[
              { id: 'bubble', label: 'Bubble Sort — O(n²)' },
              { id: 'insertion', label: 'Insertion Sort — O(n²)' },
              { id: 'binary', label: 'Binary Search — O(log n)' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  selectAlgo(item.id as 'bubble' | 'insertion' | 'binary')
                }
                className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  algo === item.id
                    ? 'bg-violet-50 border-[#7C3AED] text-[#7C3AED]'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {algo === 'binary' && (
          <div>
            <label className="block text-xs text-slate-600 mb-1.5 font-medium">
              Хайх тоо (Target):{' '}
              <span className="font-mono font-bold text-[#7C3AED]">
                {targetValue}
              </span>
            </label>
            <select
              value={targetValue}
              onChange={(e) => setTargetValue(Number(e.target.value))}
              className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-sm text-[#172033]"
            >
              {arr.map((v, i) => (
                <option key={`${v}-${i}`} value={v}>
                  {v} (индекс {i})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="flex items-center justify-between text-xs text-slate-600 mb-1.5 font-medium">
            <span>Алхмын хугацаа:</span>
            <span className="font-mono tabular-nums font-bold text-[#7C3AED]">
              {speedMs} мс
            </span>
          </label>
          <input
            type="range"
            min={80}
            max={600}
            step={40}
            value={speedMs}
            onChange={(e) => setSpeedMs(Number(e.target.value))}
            className="w-full accent-[#7C3AED]"
          />
        </div>

        <div className="flex flex-wrap gap-2.5">
          {running ? (
            <button
              type="button"
              onClick={stop}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F59E0B] text-white font-semibold text-sm cursor-pointer"
            >
              <Pause className="w-4 h-4" />
              Зогсоох
            </button>
          ) : (
            <button
              type="button"
              onClick={runAlgorithm}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl btn-gradient-primary font-semibold text-sm cursor-pointer"
            >
              <Play className="w-4 h-4" />
              Ажиллуулах
            </button>
          )}
          <button
            type="button"
            onClick={shuffleNew}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#172033] text-sm font-medium hover:border-[#7C3AED] cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            Шинэчлэх
          </button>
        </div>
      </div>
    </div>
  );
};
