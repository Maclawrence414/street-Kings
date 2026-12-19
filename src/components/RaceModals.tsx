import { ArrowRight, Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { DRIVERS } from '../game/data/drivers';
import { TRACKS } from '../game/data/tracks';
import { RaceResultSummary, SeriesProgress } from '../game/types';
import { DriverPortrait } from './DriverPortrait';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onQuitToMenu: () => void;
}

export function PauseModal({ onResume, onRestart, onQuitToMenu }: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/85"
      role="dialog"
      aria-modal="true"
      aria-label="Race Paused"
    >
      <div className="w-full max-w-sm rounded-xl bg-[#0f1623] border border-slate-700/80 p-6 text-center shadow-2xl">
        <h2 className="font-display font-extrabold italic text-4xl text-white uppercase tracking-wide mb-1">
          Race Paused
        </h2>
        <p className="text-xs text-slate-400 mb-6">Press Esc or P to resume driving</p>

        <div className="flex flex-col gap-3">
          <button
            onClick={onResume}
            className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" /> Resume Race
          </button>
          <button
            onClick={onRestart}
            className="w-full py-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Restart Event
          </button>
          <button
            onClick={onQuitToMenu}
            className="w-full py-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" /> Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface RaceResultModalProps {
  result: RaceResultSummary;
  series: SeriesProgress | null;
  onPlayAgain: () => void;
  onNextSeriesRace: () => void;
  onMainMenu: () => void;
}

export function RaceResultModal({
  result,
  series,
  onPlayAgain,
  onNextSeriesRace,
  onMainMenu,
}: RaceResultModalProps) {
  const track = TRACKS.find((t) => t.id === result.trackId) ?? TRACKS[0];
  const podiumTop3 = result.standings.slice(0, 3);
  const podiumOrder = [podiumTop3[1], podiumTop3[0], podiumTop3[2]].filter(Boolean);
  const hasNextSeries = Boolean(series && !result.seriesFinished);

  const headline = result.eliminatedOut
    ? 'ELIMINATED'
    : result.won
      ? 'VICTORY!'
      : result.position <= 3
        ? `FINISHED #${result.position}`
        : `FINISHED #${result.position}`;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-slate-950/88"
      role="dialog"
      aria-modal="true"
      aria-label="Race Results"
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto custom-scroll rounded-xl bg-[#0f1623] border border-slate-700/80 p-5 sm:p-7 shadow-2xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              {track.name} · {result.modeId === 'timeTrial' ? 'Time Trial' : `Place #${result.position} of ${result.totalRacers}`}
            </div>
            <h2
              className={`font-display font-extrabold italic text-4xl sm:text-5xl tracking-wide mt-0.5 ${
                result.won ? 'text-amber-400' : result.position <= 3 && !result.eliminatedOut ? 'text-sky-400' : 'text-rose-400'
              }`}
            >
              {headline}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {result.leveledUpTo > result.leveledUpFrom && (
              <div className="px-3.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 text-xs font-bold">
                LEVEL UP! Lv.{result.leveledUpFrom} → Lv.{result.leveledUpTo}
              </div>
            )}
            <div className="px-4 py-2 rounded-lg bg-amber-500/15 border border-amber-400/50 text-right">
              <div className="text-[10px] font-bold uppercase text-amber-300">Total Cash Earned</div>
              <div className="font-mono-num text-xl font-extrabold text-amber-400">
                +${result.totalCashEarned.toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* Animated Victory Podium (when multiplayer/AI racers present) */}
        {podiumTop3.length > 1 && (
          <div className="grid grid-cols-3 gap-3 items-end my-5 pt-2">
            {podiumOrder.map((entry) => {
              const driver = DRIVERS.find((d) => d.id === entry.driverId) ?? DRIVERS[0];
              const heightClass =
                entry.position === 1 ? 'h-24 bg-amber-500/20 border-amber-400/60' : entry.position === 2 ? 'h-16 bg-slate-800/80 border-slate-600' : 'h-12 bg-orange-950/50 border-orange-700/50';

              return (
                <div key={entry.id} className="flex flex-col items-center text-center">
                  <DriverPortrait driver={driver} size={entry.position === 1 ? 64 : 52} />
                  <div className="text-xs font-bold text-white mt-1.5 truncate max-w-full">
                    {entry.name}
                  </div>
                  <div
                    className={`w-full mt-1.5 rounded-t-lg border flex flex-col items-center justify-center ${heightClass}`}
                  >
                    <span className="font-display font-extrabold text-2xl text-white">
                      #{entry.position}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Reward & Telemetry Breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
          <MetricBox label="Race Time" value={`${result.raceTimeSec.toFixed(2)}s`} />
          <MetricBox label="Peak Speed" value={`${result.topSpeedKmh} km/h`} />
          <MetricBox label="Coins Grabbed" value={`${result.coinsCollected} (+$${result.coinBonusCash.toLocaleString()})`} />
          <MetricBox label="XP Gained" value={`+${result.xpEarned} XP`} />
        </div>

        {/* Series Standings Banner (Championship / Tournament) */}
        {series && (
          <div className="p-3.5 rounded-lg bg-slate-900 border border-amber-500/35 mb-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-200">
              <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                {series.mode === 'championship' ? 'Championship' : 'Tournament'} Round{' '}
                <strong>{series.roundIndex + 1}/3</strong> · Your Points:{' '}
                <strong className="font-mono-num text-amber-400">{result.seriesPlayerPoints ?? series.playerPoints}</strong>
              </span>
            </div>
            {result.seriesStatusText && (
              <span className={`text-xs font-bold ${result.seriesWon ? 'text-emerald-400' : result.seriesFinished ? 'text-rose-300' : 'text-sky-300'}`}>
                {result.seriesStatusText}
              </span>
            )}
          </div>
        )}

        {/* Standings Table */}
        <div className="rounded-lg border border-slate-800 overflow-hidden mb-5">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="py-2 px-3">Pos</th>
                <th className="py-2 px-3">Racer</th>
                <th className="py-2 px-3 text-right">Coins</th>
                <th className="py-2 px-3 text-right">Time / Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {result.standings.map((s) => (
                <tr key={s.id} className={s.isPlayer ? 'bg-amber-500/10 text-white font-semibold' : 'text-slate-300'}>
                  <td className="py-2 px-3 font-mono-num">#{s.position}</td>
                  <td className="py-2 px-3">{s.name}</td>
                  <td className="py-2 px-3 text-right font-mono-num">{s.coinsCollected}</td>
                  <td className="py-2 px-3 text-right font-mono-num">
                    {s.eliminated ? 'ELIMINATED' : `${s.finishTimeSec.toFixed(2)}s`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            onClick={onMainMenu}
            className="px-5 py-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm flex items-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" /> Main Menu
          </button>

          {hasNextSeries ? (
            <button
              data-start="true"
              onClick={onNextSeriesRace}
              className="px-7 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold italic text-xl flex items-center gap-2 cursor-pointer"
            >
              NEXT SERIES RACE <ArrowRight className="w-5 h-5" />
            </button>
          ) : (
            <button
              data-start="true"
              onClick={onPlayAgain}
              className="px-7 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold italic text-xl flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" /> RACE AGAIN
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function MetricBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="font-mono-num text-sm sm:text-base font-bold text-white mt-0.5">{value}</div>
    </div>
  );
}
