// File: src/hooks/useStagedStatus.ts
import { useEffect, useState } from "react";

/**
 * 待機中の段階表示フック。
 * active の間、stages を intervalMs ごとに進めて表示し (最終段階で止まる)、
 * 経過秒数も返す。サーバー側の本当の進捗が取れない処理で、
 * 「止まっていないこと」を伝えるための目安表示に使う。
 */
export function useStagedStatus(
  active: boolean,
  stages: string[],
  intervalMs = 6000,
): { stage: string; stageIndex: number; elapsedSec: number } {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!active) {
      setElapsedSec(0);
      return;
    }
    const startedAt = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [active]);

  const stageIndex = Math.min(
    Math.max(stages.length - 1, 0),
    Math.floor((elapsedSec * 1000) / intervalMs),
  );

  return { stage: stages[stageIndex] ?? "", stageIndex, elapsedSec };
}
