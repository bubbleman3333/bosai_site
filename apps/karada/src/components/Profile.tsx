import { LIMITS, type Sex } from '../lib/body.ts';
import type { Profile } from '../lib/storage.ts';
import { NumField, Seg } from './ui.tsx';

export type Need = 'sex' | 'age' | 'height' | 'weight';
export type ProfileProps = { profile: Profile; setProfile: (p: Profile) => void };

/** 基本情報（性別・年齢・身長・体重）。すべてのタブで同じ値を使う */
export function ProfileFields({ profile, setProfile, need, ageLabel = '年齢', name }: ProfileProps & { need: Need[]; ageLabel?: string; name: string }) {
  const set = (k: keyof Profile, v: unknown) => setProfile({ ...profile, [k]: v });
  return (
    <div class="profile-grid">
      {need.includes('sex') && (
        <Seg
          label="性別"
          name={`${name}-sex`}
          value={profile.sex}
          options={[
            { v: 'f' as Sex, label: '女性' },
            { v: 'm' as Sex, label: '男性' },
          ]}
          onChange={(v) => set('sex', v)}
        />
      )}
      {need.includes('age') && <NumField label={ageLabel} unit="歳" value={profile.age} onChange={(v) => set('age', v === null ? null : Math.floor(v))} min={1} max={LIMITS.age.max} step={1} digits={0} testId={`${name}-age`} />}
      {need.includes('height') && <NumField label="身長" unit="cm" value={profile.height} onChange={(v) => set('height', v)} min={100} max={LIMITS.height.max} step={0.5} testId={`${name}-height`} />}
      {need.includes('weight') && <NumField label="体重" unit="kg" value={profile.weight} onChange={(v) => set('weight', v)} min={20} max={LIMITS.weight.max} step={0.1} testId={`${name}-weight`} />}
    </div>
  );
}
