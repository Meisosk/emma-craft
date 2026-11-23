import { useCallback, useEffect, useState } from "react";
import {
  createMarketDate,
  deleteMarketDate,
  getUpcomingMarketDates,
  MarketDate,
  MarketDateInput,
  sortMarketDates,
  updateMarketDate,
} from "../lib/marketDates";
import { DB_ERROR } from "../lib/dbError";

export function useMarketDates() {
  const [marketDates, setMarketDates] = useState<MarketDate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMarketDates = useCallback(async () => {
    try {
      setMarketDates(await getUpcomingMarketDates());
      setError(null);
    } catch (err) {
      console.error(err);
      setError(DB_ERROR);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchMarketDates();
  }, [fetchMarketDates]);

  const add = async (input: MarketDateInput) => {
    const created = await createMarketDate(input);
    setMarketDates((prev) => sortMarketDates([...prev, created]));
  };

  const edit = async (id: string, input: MarketDateInput) => {
    const updated = await updateMarketDate(id, input);
    setMarketDates((prev) =>
      sortMarketDates(prev.map((m) => (m.id === id ? updated : m)))
    );
  };

  const remove = async (id: string) => {
    await deleteMarketDate(id);
    setMarketDates((prev) => prev.filter((m) => m.id !== id));
  };

  return { marketDates, loading, error, add, edit, remove };
}
