import { supabase } from "./supabase";

export type MarketDate = {
  id: string;
  name: string;
  date: string;
  startTime?: string;
  endTime?: string;
  location: string;
  note?: string;
  link?: string;
};

export type MarketDateInput = Omit<MarketDate, "id">;

interface MarketDateRow {
  id: string;
  name: string;
  market_date: string;
  start_time: string | null;
  end_time: string | null;
  location: string;
  note: string | null;
  link: string | null;
}

const toMarketDate = (row: MarketDateRow): MarketDate => ({
  id: row.id,
  name: row.name,
  date: row.market_date,
  startTime: row.start_time?.slice(0, 5),
  endTime: row.end_time?.slice(0, 5),
  location: row.location,
  note: row.note ?? undefined,
  link: row.link ?? undefined,
});

const toRow = (input: MarketDateInput) => ({
  name: input.name.trim(),
  market_date: input.date,
  start_time: input.startTime || null,
  end_time: input.endTime || null,
  location: input.location.trim(),
  note: input.note?.trim() || null,
  link: input.link?.trim() || null,
});

const pad = (value: number) => String(value).padStart(2, "0");

export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function sortMarketDates(dates: MarketDate[]) {
  return [...dates].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.startTime ?? "99:99").localeCompare(b.startTime ?? "99:99")
  );
}

const parseDate = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export function marketDay(date: string) {
  const value = parseDate(date);
  return {
    weekday: value.toLocaleDateString("en-US", { weekday: "short" }),
    month: value.toLocaleDateString("en-US", { month: "short" }),
    day: String(value.getDate()),
  };
}

export function formatMarketDate(date: string, now = new Date()) {
  const value = parseDate(date);
  return value.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    ...(value.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}

const formatTime = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
};

export function formatTimeRange(start?: string, end?: string) {
  if (start && end) return `${formatTime(start)} – ${formatTime(end)}`;
  if (start) return `Starts at ${formatTime(start)}`;
  if (end) return `Until ${formatTime(end)}`;
  return null;
}

export async function getUpcomingMarketDates(now = new Date()) {
  const { data, error } = await supabase
    .from("market_dates")
    .select("*")
    .gte("market_date", todayISO(now))
    .order("market_date")
    .order("start_time");
  if (error) throw error;
  return (data as MarketDateRow[]).map(toMarketDate);
}

export async function createMarketDate(input: MarketDateInput) {
  const { data, error } = await supabase
    .from("market_dates")
    .insert(toRow(input))
    .select()
    .single();
  if (error) throw error;
  return toMarketDate(data as MarketDateRow);
}

export async function updateMarketDate(id: string, input: MarketDateInput) {
  const { data, error } = await supabase
    .from("market_dates")
    .update(toRow(input))
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return toMarketDate(data as MarketDateRow);
}

export async function deleteMarketDate(id: string) {
  const { error } = await supabase.from("market_dates").delete().eq("id", id);
  if (error) throw error;
}
