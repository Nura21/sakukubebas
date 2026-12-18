import { ArrowLeft, ExternalLink } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { AppIcon } from '../components/AppIcons';
import { BottomSheet } from '../components/BottomSheet';
import { budgetService } from '../services/budgetService';
import type { OnboardingDraftItem, StarterPack } from '../types/budget';
import { formatNumberInput, parseRupiahInput } from '../utils/format';
import { BUCKET_NATURE_META } from '../utils/natureStyles';

interface OnboardingProps {
  onCompleted: (startTour: boolean) => void;
  /** When opened from Pengaturan -> Formula Anggaran */
  fromSettings?: {
    periodId: string;
    plannedIncome: number;
    currentPackId: string | null;
    onBackToSettings: () => void;
    onApplied: (toastMsg: string) => Promise<void>;
  };
}

const QUICK_PLAFON = [
  { label: '5 jt', value: 5_000_000 },
  { label: '8 jt', value: 8_000_000 },
  { label: '12 jt', value: 12_000_000 },
  { label: '15 jt', value: 15_000_000 },
];

export const Onboarding: React.FC<OnboardingProps> = ({ onCompleted, fromSettings }) => {
  const isSettingsMode = Boolean(fromSettings);
  const [step, setStep] = useState<1 | 2 | 3>(isSettingsMode ? 2 : 1);
  const [plannedIncome, setPlannedIncome] = useState<number>(fromSettings?.plannedIncome ?? 8_000_000);
  const [packs, setPacks] = useState<StarterPack[]>([]);
  const [selectedPackId, setSelectedPackId] = useState<string>(fromSettings?.currentPackId || 'pack_40_30_20_10');
  const [infoPack, setInfoPack] = useState<StarterPack | null>(null);
  const [draftItems, setDraftItems] = useState<OnboardingDraftItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    budgetService.getStarterPacks().then((loaded) => {
      setPacks(loaded);
      setSelectedPackId((prev) => (loaded.length > 0 && !loaded.some((p) => p.id === prev) ? loaded[0].id : prev));
    });
  }, []);

  const selectedPack = packs.find((p) => p.id === selectedPackId) ?? null;

  const buildDraftFromPack = (pack: StarterPack, income: number): OnboardingDraftItem[] =>
    pack.items.map((item, idx) => ({
      source_pack_item_id: item.id,
      name: item.default_name,
      icon: item.default_icon,
      color_hex: item.default_color_hex,
      bucket_nature_code: item.bucket_nature_code,
      allocated_amount: Math.round((income * item.default_percent) / 100),
      sort_order: item.sort_order || idx + 1,
    }));

  const handleGoToStep2 = (overrideIncome?: number) => {
    if (overrideIncome !== undefined) {
      setPlannedIncome(overrideIncome);
    }
    setStep(2);
  };

  const handleSkipAll = async () => {
    setSaving(true);
    try {
      const period = await budgetService.initPeriod({
        plannedIncome: 0,
        starterPackId: 'pack_custom',
      });
      await budgetService.seedFromStarterPack({
        periodId: period.id,
        starterPackId: 'pack_custom',
      });
      await budgetService.setSetting('has_completed_onboarding', '1');
      await budgetService.setSetting('has_seen_tour', '0');
      onCompleted(true);
    } finally {
      setSaving(false);
    }
  };

  const handleProceedFromStep2 = async (packOverride?: StarterPack) => {
    const targetPack = packOverride ?? selectedPack;
    if (!targetPack) return;

    if (targetPack.is_custom === 1) {
      setSaving(true);
      try {
        if (fromSettings) {
          await budgetService.seedFromStarterPack({
            periodId: fromSettings.periodId,
            starterPackId: targetPack.id,
            replaceExisting: true,
          });
          await fromSettings.onApplied('Formula Custom diterapkan — silakan atur kantongmu');
        } else {
          const period = await budgetService.initPeriod({
            plannedIncome,
            starterPackId: targetPack.id,
          });
          await budgetService.seedFromStarterPack({
            periodId: period.id,
            starterPackId: targetPack.id,
          });
          await budgetService.setSetting('has_completed_onboarding', '1');
          await budgetService.setSetting('has_seen_tour', '0');
          onCompleted(true);
        }
      } finally {
        setSaving(false);
      }
      return;
    }

    setSelectedPackId(targetPack.id);
    setDraftItems(buildDraftFromPack(targetPack, plannedIncome));
    setStep(3);
  };

  const handleFinishStep3 = async () => {
    if (!selectedPack) return;
    setSaving(true);
    try {
      if (fromSettings) {
        await budgetService.seedFromStarterPack({
          periodId: fromSettings.periodId,
          starterPackId: selectedPack.id,
          draftItems,
          replaceExisting: true,
        });
        await fromSettings.onApplied(`Formula ${selectedPack.name} berhasil diterapkan`);
      } else {
        const period = await budgetService.initPeriod({
          plannedIncome,
          starterPackId: selectedPack.id,
        });
        await budgetService.seedFromStarterPack({
          periodId: period.id,
          starterPackId: selectedPack.id,
          draftItems,
        });
        await budgetService.setSetting('has_completed_onboarding', '1');
        await budgetService.setSetting('has_seen_tour', '0');
        onCompleted(true);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={isSettingsMode ? 'flex flex-col pb-6' : 'min-h-[100dvh] flex flex-col'}
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--ink-primary)',
        paddingTop: isSettingsMode ? '0px' : 'calc(14px + var(--safe-top))',
        paddingBottom: isSettingsMode ? '16px' : 'calc(18px + var(--safe-bottom))',
      }}
    >
      <div
        className={
          isSettingsMode ? 'sb-container flex-1 flex flex-col' : 'sb-narrow-container flex-1 flex flex-col px-4'
        }
      >
        {/* ==================== SS 01: ONBOARDING 1/2 ==================== */}
        {step === 1 && !isSettingsMode && (
          <div className="flex-1 flex flex-col animate-fade-slide">
            <div className="flex items-center justify-between mb-5">
              <span
                className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
              >
                Langkah 1 dari 2
              </span>
              <button
                type="button"
                onClick={handleSkipAll}
                disabled={saving}
                className="text-xs font-semibold px-2 py-1 rounded-lg cursor-pointer hover:opacity-80"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Lewati
              </button>
            </div>

            <h1 className="text-[22px] font-extrabold leading-tight tracking-tight">Berapa pemasukan bulananmu?</h1>
            <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Angka ini menjadi acuan utama sisa anggaranmu setiap periode bulanan.
            </p>

            {/* Input Card */}
            <div className="sb-card p-4 mt-5">
              <label
                htmlFor="onboarding-income"
                className="block text-[10.5px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--ink-secondary)' }}
              >
                PEMASUKAN BULANAN
              </label>

              <div className="mt-2 flex items-center gap-1.5">
                <span className="text-base font-bold" style={{ color: 'var(--ink-secondary)' }}>
                  Rp
                </span>
                <input
                  id="onboarding-income"
                  type="text"
                  inputMode="numeric"
                  value={formatNumberInput(plannedIncome)}
                  onChange={(e) => setPlannedIncome(parseRupiahInput(e.target.value))}
                  placeholder="0"
                  className="currency-num w-full text-[22px] font-extrabold bg-transparent outline-none"
                  style={{ color: 'var(--ink-primary)' }}
                />
              </div>

              <div className="mt-3.5 flex flex-wrap gap-2">
                {QUICK_PLAFON.map((chip) => {
                  const active = plannedIncome === chip.value;
                  return (
                    <button
                      key={chip.value}
                      type="button"
                      onClick={() => setPlannedIncome(chip.value)}
                      className="text-xs font-bold px-3 py-1.5 rounded-full transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface-muted)',
                        color: active ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                        border: active ? '1px solid var(--accent-primary)' : '1px solid transparent',
                      }}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Privacy Banner */}
            <div
              className="mt-3.5 rounded-2xl p-3.5 border flex items-start gap-2.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="mt-0.5 shrink-0" style={{ color: 'var(--accent-primary)' }}>
                <AppIcon name="shield" size={16} />
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                <strong style={{ color: 'var(--accent-primary)' }}>Privasi terjaga:</strong> seluruh data anggaranmu
                tersimpan lokal di perangkat.
              </p>
            </div>

            <div className="mt-auto pt-8 space-y-2.5">
              <button
                type="button"
                onClick={() => handleGoToStep2()}
                className="sb-btn sb-btn-primary w-full rounded-2xl"
              >
                Lanjut Pilih Formula
              </button>
              <button
                type="button"
                onClick={() => handleGoToStep2(0)}
                className="w-full py-2.5 text-xs font-semibold text-center cursor-pointer hover:opacity-80"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Penghasilan tidak tetap — atur nanti saja
              </button>
            </div>
          </div>
        )}

        {/* ==================== SS 02: FORMULA ANGGARAN ==================== */}
        {step === 2 && (
          <div className="flex-1 flex flex-col animate-fade-slide">
            <div className="flex items-center justify-between mb-4">
              {isSettingsMode && fromSettings ? (
                <button type="button" onClick={fromSettings.onBackToSettings} className="sb-pill-back">
                  <ArrowLeft size={14} /> Pengaturan
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  <ArrowLeft size={15} /> Kembali
                </button>
              )}

              <span
                className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
              >
                {isSettingsMode ? 'Formula Anggaran' : 'Langkah 2 dari 2'}
              </span>
            </div>

            <h1 className="text-[22px] font-extrabold leading-tight tracking-tight">Pilih template kantongmu</h1>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Paket 1 &amp; 2 berbasis riset. Setelah dipilih, semua kategori tetap <strong>100% bebas diubah</strong>.
            </p>

            <div className="mt-4 space-y-3">
              {packs.map((pack) => {
                const selected = pack.id === selectedPackId;
                return (
                  <div
                    key={pack.id}
                    onClick={() => setSelectedPackId(pack.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedPackId(pack.id);
                      }
                    }}
                    className="sb-card sb-card-press p-4 cursor-pointer"
                    style={{
                      borderWidth: selected ? '1.8px' : '1px',
                      borderColor: selected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full"
                        style={{
                          backgroundColor: pack.is_custom === 1 ? 'var(--bg-surface-muted)' : 'var(--accent-soft)',
                          color: pack.is_custom === 1 ? 'var(--ink-secondary)' : 'var(--accent-primary)',
                        }}
                      >
                        {pack.research_badge}
                      </span>

                      <button
                        type="button"
                        aria-label={`Info riset ${pack.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setInfoPack(pack);
                        }}
                        className="w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer hover:opacity-80"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        <AppIcon name="info" size={16} />
                      </button>
                    </div>

                    <h2 className="mt-2.5 text-[15px] font-extrabold tracking-tight">{pack.name}</h2>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {pack.subtitle}
                    </p>

                    {pack.is_custom === 1 ? (
                      <div
                        className="mt-3 pt-2.5 border-t text-[11px] font-medium"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                      >
                        Mulai dari nol — bebas tentukan nama &amp; jatah sendiri
                      </div>
                    ) : (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {pack.items.map((item) => (
                          <span
                            key={item.id}
                            className="text-[10.5px] font-bold px-2.5 py-1 rounded-full"
                            style={{
                              backgroundColor: 'var(--bg-surface-muted)',
                              color: 'var(--ink-primary)',
                            }}
                          >
                            {item.default_name}{' '}
                            <span style={{ color: 'var(--accent-primary)' }}>{item.default_percent}%</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-auto pt-5">
              <button
                type="button"
                disabled={saving || !selectedPack}
                onClick={() => handleProceedFromStep2()}
                className="sb-btn sb-btn-primary w-full rounded-2xl disabled:opacity-50"
              >
                {selectedPack?.is_custom === 1
                  ? isSettingsMode
                    ? 'Terapkan Formula Custom'
                    : 'Mulai Layar Bersih'
                  : 'Lihat Preview & Terapkan'}
              </button>
            </div>
          </div>
        )}

        {/* ==================== STEP 3: PREVIEW & EDIT INLINE ==================== */}
        {step === 3 && selectedPack && (
          <div className="flex-1 flex flex-col animate-fade-slide">
            <div className="flex items-center justify-between mb-4">
              <button type="button" onClick={() => setStep(2)} className="sb-pill-back">
                <ArrowLeft size={14} /> Kembali
              </button>
              <span
                className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
              >
                Preview Kantong
              </span>
            </div>

            <h1 className="text-[22px] font-extrabold leading-tight tracking-tight">{selectedPack.name}</h1>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Langsung ubah nama atau nominal kalau mau—semuanya fleksibel.
            </p>

            <div className="mt-4 space-y-2.5">
              {draftItems.map((item, idx) => {
                const badge = item.bucket_nature_code ? BUCKET_NATURE_META[item.bucket_nature_code] : null;
                return (
                  <div key={item.source_pack_item_id ?? idx} className="sb-card p-3.5 flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: item.color_hex }}
                    >
                      <AppIcon name={item.icon} size={18} color="#FFFFFF" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        aria-label={`Nama kategori ${idx + 1}`}
                        value={item.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftItems((prev) => prev.map((row, i) => (i === idx ? { ...row, name: val } : row)));
                        }}
                        className="w-full text-[13.5px] font-bold bg-transparent outline-none truncate"
                        style={{ color: 'var(--ink-primary)' }}
                      />
                      <div className="flex items-center gap-1 mt-0.5">
                        <span className="text-xs font-extrabold" style={{ color: 'var(--status-savings)' }}>
                          Rp
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`Nominal ${item.name}`}
                          value={formatNumberInput(item.allocated_amount)}
                          onChange={(e) => {
                            const amount = parseRupiahInput(e.target.value);
                            setDraftItems((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, allocated_amount: amount } : row)),
                            );
                          }}
                          placeholder="0"
                          className="currency-num w-full text-xs font-extrabold bg-transparent outline-none"
                          style={{ color: 'var(--status-savings)' }}
                        />
                      </div>
                    </div>

                    {badge && (
                      <span
                        className="text-[10.5px] font-bold px-2.5 py-1 rounded-full shrink-0"
                        style={{ backgroundColor: badge.bg, color: badge.color }}
                      >
                        {badge.shortLabel}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-auto pt-6">
              <button
                type="button"
                disabled={saving}
                onClick={handleFinishStep3}
                className="sb-btn sb-btn-primary w-full rounded-2xl disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : isSettingsMode ? 'Terapkan Formula Anggaran' : 'Selesai & Mulai Pakai'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* SS 02C: Modal Info Riset (i) */}
      <BottomSheet
        open={Boolean(infoPack)}
        onClose={() => setInfoPack(null)}
        headerIcon={
          infoPack ? (
            <span
              className="inline-block text-[11px] font-bold px-2.5 py-1 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
            >
              {infoPack.research_badge}
            </span>
          ) : undefined
        }
      >
        {infoPack && (
          <div className="space-y-3.5">
            <h3 className="text-[16px] font-extrabold">{infoPack.name}</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              {infoPack.research_summary}
            </p>
            {infoPack.research_url && (
              <a
                href={infoPack.research_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold underline"
                style={{ color: 'var(--accent-primary)' }}
              >
                Lihat Referensi Sumber <ExternalLink size={13} />
              </a>
            )}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setInfoPack(null)}
                className="sb-btn sb-btn-primary w-full rounded-2xl"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
};
