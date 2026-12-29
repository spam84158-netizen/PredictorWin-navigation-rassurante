import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAccount } from "@/hooks/use-account";
import {
  addRounds,
  clearRounds,
  deleteRound,
  listRounds,
  listRuns,
  saveRun,
  type StoredRound,
  type StoredRun,
} from "@/lib/rounds.functions";
import { ENGINE_VERSION, type GameId } from "@/lib/engine/games";

export type RunSummary = StoredRun["summary"];

/**
 * Tours et analyses d'un jeu. Avec un compte, tout est enregistré dans l'espace privé ;
 * sans compte, les données restent le temps de la visite.
 */
export function useGameData(game: GameId) {
  const { user } = useAccount();
  const client = useQueryClient();
  const list = useServerFn(listRounds);
  const add = useServerFn(addRounds);
  const remove = useServerFn(deleteRound);
  const clear = useServerFn(clearRounds);
  const runsFn = useServerFn(listRuns);
  const save = useServerFn(saveRun);
  const roundsKey = ["rounds", game, user?.id];
  const runsKey = ["runs", game, user?.id];
  const roundsQ = useQuery({ queryKey: roundsKey, queryFn: () => list({ data: { game } }), enabled: !!user });
  const runsQ = useQuery({ queryKey: runsKey, queryFn: () => runsFn({ data: { game } }), enabled: !!user });
  const [local, setLocal] = useState<StoredRound[]>([]);
  const [localRuns, setLocalRuns] = useState<StoredRun[]>([]);
  const counter = useRef(0);
  const refreshRounds = () => client.invalidateQueries({ queryKey: ["rounds", game] });
  const addM = useMutation({ mutationFn: add, onSuccess: refreshRounds });
  const removeM = useMutation({ mutationFn: remove, onSuccess: refreshRounds });
  const clearM = useMutation({ mutationFn: clear, onSuccess: refreshRounds });
  const saveM = useMutation({
    mutationFn: save,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["runs"] });
    },
  });
  const persisted = !!user;

  const addRoundsFn = useCallback(
    async (rounds: { value: number; at: number | null }[], source: "manual" | "import") => {
      if (rounds.length === 0) return;
      if (persisted) await addM.mutateAsync({ data: { game, source, rounds } });
      else setLocal((prev) => [...prev, ...rounds.map((r) => ({ id: --counter.current, value: r.value, at: r.at, source }))].slice(-500));
    },
    [persisted, addM, game],
  );
  const removeRound = useCallback(
    async (id: number) => {
      if (persisted) await removeM.mutateAsync({ data: { id } });
      else setLocal((prev) => prev.filter((r) => r.id !== id));
    },
    [persisted, removeM],
  );
  const clearAll = useCallback(async () => {
    if (persisted) await clearM.mutateAsync({ data: { game } });
    else setLocal([]);
  }, [persisted, clearM, game]);
  const recordRun = useCallback(
    async (sampleSize: number, summary: RunSummary, keepLocal: boolean) => {
      if (persisted && !keepLocal) {
        try {
          await saveM.mutateAsync({ data: { game, sampleSize, summary } });
        } catch (error) {
          setLocalRuns((prev) => {
            if (prev.some((run) => run.summary["analysisId"] === summary["analysisId"])) return prev;
            return [
              { id: --counter.current, game, computedAt: Date.now(), sampleSize, engineVersion: ENGINE_VERSION, summary },
              ...prev,
            ].slice(0, 30);
          });
          throw error;
        }
      } else {
        setLocalRuns((prev) =>
          [{ id: --counter.current, game, computedAt: Date.now(), sampleSize, engineVersion: ENGINE_VERSION, summary }, ...prev].slice(0, 30),
        );
      }
    },
    [persisted, saveM, game],
  );

  const retryPendingRuns = useCallback(async () => {
    if (!persisted || localRuns.length === 0) return;
    for (const run of localRuns) {
      try {
        await saveM.mutateAsync({
          data: { game, sampleSize: run.sampleSize, summary: run.summary },
        });
        setLocalRuns((prev) =>
          prev.filter((item) => item.summary["analysisId"] !== run.summary["analysisId"]),
        );
      } catch {
        // Keep the run visible in the session history until the connection is restored.
      }
    }
  }, [persisted, localRuns, saveM.mutateAsync]);

  useEffect(() => {
    if (!persisted) return;
    const retry = () => { void retryPendingRuns(); };
    window.addEventListener("online", retry);
    if (navigator.onLine) retry();
    return () => window.removeEventListener("online", retry);
  }, [persisted, retryPendingRuns]);

  return {
    persisted,
    loading: persisted && roundsQ.isPending,
    error: roundsQ.isError || runsQ.isError,
    busy: addM.isPending || removeM.isPending || clearM.isPending,
    rounds: persisted ? (roundsQ.data ?? []) : local,
    runs: [...localRuns, ...(persisted ? (runsQ.data ?? []) : [])].sort((a, b) => b.computedAt - a.computedAt),
    addRounds: addRoundsFn,
    removeRound,
    clearAll,
    recordRun,
    refreshRounds: async () => {
      const refreshed = await roundsQ.refetch();
      if (refreshed.error) throw refreshed.error;
      return refreshed.data ?? [];
    },
    retry: () => {
      void roundsQ.refetch();
      void runsQ.refetch();
    },
  };
}
