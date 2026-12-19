import { Award, CheckCircle2, Gift } from 'lucide-react';
import { ACHIEVEMENTS, DAILY_REWARDS, MISSIONS } from '../game/data/progression';
import { canClaimDailyReward, getMetricValue, getTodayIsoDate } from '../game/storage';
import { PlayerSaveData } from '../game/types';
import { ModalFrame } from './ModalFrame';

interface MissionsModalProps {
  save: PlayerSaveData;
  initialTab: 'daily' | 'missions';
  onClaimDaily: () => void;
  onClaimMission: (id: string, cash: number, xp: number) => void;
  onClaimAchievement: (id: string, cash: number, xp: number) => void;
  onClose: () => void;
}

export function MissionsAndDailyModal({
  save,
  initialTab,
  onClaimDaily,
  onClaimMission,
  onClaimAchievement,
  onClose,
}: MissionsModalProps) {
  const today = getTodayIsoDate();
  const canClaimToday = canClaimDailyReward(save, today);
  const nextStreakDay = (save.dailyRewardStreak % 7) + 1;

  return (
    <ModalFrame
      title={initialTab === 'daily' ? 'Daily Login Rewards' : 'Missions & Achievements'}
      subtitle="Complete racing goals and claim daily streaks to fund supercar upgrades"
      cash={save.cash}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
    >
      <div className="space-y-7">
        {/* Daily Rewards Section */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-2xl text-white flex items-center gap-2">
              <Gift className="w-5 h-5 text-amber-400" />
              7-Day Login Streak ({save.dailyRewardStreak}/7 Claimed)
            </h3>
            <button
              onClick={onClaimDaily}
              disabled={!canClaimToday}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                canClaimToday
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                  : 'bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              {canClaimToday ? `Claim Day ${nextStreakDay} Reward` : 'Today Claimed'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {DAILY_REWARDS.map((r) => {
              const claimed = r.day <= (save.dailyRewardStreak % 7 === 0 && !canClaimToday ? 7 : save.dailyRewardStreak % 7);
              const isNext = r.day === nextStreakDay && canClaimToday;

              return (
                <div
                  key={r.day}
                  className={`p-3 rounded-lg border text-center ${
                    isNext
                      ? 'bg-amber-500/15 border-amber-400'
                      : claimed
                        ? 'bg-emerald-500/10 border-emerald-500/40'
                        : 'bg-slate-900/75 border-slate-800'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase text-slate-400">Day {r.day}</div>
                  <div className="font-mono-num text-base font-bold text-amber-400 my-1">
                    ${r.cash.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {claimed ? 'Claimed' : isNext ? 'Ready Now' : 'Locked'}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Missions Section */}
        <section>
          <h3 className="font-display font-bold text-2xl text-white mb-3 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-sky-400" />
            Active Missions
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {MISSIONS.map((m) => {
              const current = getMetricValue(save, m.metric);
              const pct = Math.min(100, Math.round((current / m.target) * 100));
              const claimed = save.claimedMissionIds.includes(m.id);
              const ready = current >= m.target && !claimed;

              return (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-400 mb-0.5">
                      <span className="font-semibold text-sky-400">{m.isDaily ? 'Daily' : 'Career'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        {Math.min(current, m.target)}/{m.target}
                      </span>
                    </div>
                    <div className="font-semibold text-sm text-white">{m.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{m.description}</div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden mt-2">
                      <div className="h-full bg-sky-400" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <button
                    onClick={() => onClaimMission(m.id, m.rewardCash, m.rewardXp)}
                    disabled={!ready}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold shrink-0 ${
                      claimed
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                        : ready
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {claimed ? 'Claimed' : `+$${m.rewardCash.toLocaleString()}`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Achievements Section */}
        <section>
          <h3 className="font-display font-bold text-2xl text-white mb-3 flex items-center gap-2">
            <Award className="w-5 h-5 text-purple-400" />
            Career Achievements
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ACHIEVEMENTS.map((a) => {
              const current = getMetricValue(save, a.metric);
              const pct = Math.min(100, Math.round((current / a.target) * 100));
              const claimed = save.claimedAchievementIds.includes(a.id);
              const ready = current >= a.target && !claimed;

              return (
                <div
                  key={a.id}
                  className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-400 mb-0.5">
                      <span className="font-mono-num">
                        {Math.min(current, a.target)}/{a.target}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-purple-400 font-semibold">+{a.rewardXp} XP</span>
                    </div>
                    <div className="font-semibold text-sm text-white">{a.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{a.description}</div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden mt-2">
                      <div className="h-full bg-purple-400" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <button
                    onClick={() => onClaimAchievement(a.id, a.rewardCash, a.rewardXp)}
                    disabled={!ready}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold shrink-0 ${
                      claimed
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                        : ready
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {claimed ? 'Unlocked' : `+$${a.rewardCash.toLocaleString()}`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </ModalFrame>
  );
}
