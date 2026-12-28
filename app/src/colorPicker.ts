type EyeDropperClass = new () => { open: () => Promise<{ sRGBHex: string }> };

export async function pickScreenColor(showToast: (message: string, color?: string) => void) {
  const { EyeDropper } = window as unknown as { EyeDropper?: EyeDropperClass };
  if (!EyeDropper) return showToast("Windows can't pick colors here");
  const picked = await new EyeDropper().open().catch(() => null);
  if (!picked) return;
  const hex = picked.sRGBHex.toUpperCase();
  await navigator.clipboard.writeText(hex).catch(() => undefined);
  showToast(`${hex} copied`, hex);
}
