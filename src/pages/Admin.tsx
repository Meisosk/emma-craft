import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Grid,
  useTheme,
  Button,
  ToggleButton,
  ToggleButtonGroup,
  Tabs,
  Tab,
  Stack,
  Chip,
  IconButton,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import { alpha } from "@mui/material/styles";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { supabase } from "../lib/supabase";
import { useAuth } from "../hooks/useAuth";
import {
  EventRow,
  getProductStats,
  groupViewsByDay,
  visitorEventsOnly,
} from "../lib/analytics";
import { getProducts } from "../lib/products";
import { getOrderRequests } from "../lib/orderRequests";
import { useNavigate } from "react-router-dom";
import OrderRequests from "../components/OrderRequests";
import { OrderRequest, Product } from "../types";

interface PageViewRow {
  path: string;
  referrer: string | null;
  session_id: string | null;
  created_at: string;
}

type RangeOption = "today" | "week" | "month" | "all";

type Area = "visits" | "events" | "products";

const AREAS: Area[] = ["visits", "events", "products"];

type VisitsData = { views: PageViewRow[]; loadedAt: number };

type EventsData = { events: EventRow[]; views: PageViewRow[]; loadedAt: number };

type ProductsData = EventsData & {
  products: Product[];
  orders: OrderRequest[];
};

const DAY = 24 * 60 * 60 * 1000;

function rangeCutoff(range: RangeOption, now: number) {
  switch (range) {
    case "today": {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      return start.getTime();
    }
    case "week":
      return now - 7 * DAY;
    case "month":
      return now - 30 * DAY;
    case "all":
    default:
      return 0;
  }
}

const inRange = (createdAt: string, cutoff: number) =>
  new Date(createdAt).getTime() >= cutoff;

async function fetchViews() {
  const { data, error } = await supabase
    .from("page_views")
    .select("path, referrer, session_id, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as PageViewRow[];
}

async function fetchEvents() {
  const { data, error } = await supabase
    .from("events")
    .select("event_name, path, metadata, session_id, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as EventRow[];
}

async function fetchEventsData(): Promise<EventsData> {
  const [events, views] = await Promise.all([fetchEvents(), fetchViews()]);
  return { events, views, loadedAt: Date.now() };
}

async function fetchProductsData(): Promise<ProductsData> {
  const [eventsData, products, orders] = await Promise.all([
    fetchEventsData(),
    getProducts(),
    getOrderRequests(),
  ]);
  return { ...eventsData, products, orders };
}

const PRODUCT_STAT_COLUMNS = [
  { key: "clicks", label: "Details page opens" },
  { key: "addedToCart", label: "Added to cart" },
  { key: "unitsRequested", label: "Units requested" },
] as const;

function RefreshButton(props: {
  label: string;
  onClick: () => void;
  disabled: boolean;
}) {
  const { label, onClick, disabled } = props;
  return (
    <IconButton
      aria-label={label}
      title={label}
      size="small"
      onClick={onClick}
      disabled={disabled}
    >
      <RefreshIcon fontSize="small" />
    </IconButton>
  );
}

function SectionHeading(props: {
  id?: string;
  title: string;
  children: ReactNode;
}) {
  const { id, title, children } = props;
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: "center", justifyContent: "space-between" }}
    >
      <Typography id={id} variant="h6">
        {title}
      </Typography>
      {children}
    </Stack>
  );
}

export default function Admin() {
  const { user, signOut } = useAuth();
  const theme = useTheme();
  const navigate = useNavigate();
  const [visitsData, setVisitsData] = useState<VisitsData | null>(null);
  const [eventsData, setEventsData] = useState<EventsData | null>(null);
  const [productsData, setProductsData] = useState<ProductsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState<Record<Area, boolean>>({
    visits: false,
    events: false,
    products: false,
  });
  const [range, setRange] = useState<RangeOption>("month");
  const [tab, setTab] = useState<"orders" | "stats">("orders");

  const loadArea = useCallback((area: Area) => {
    const load = {
      visits: () =>
        fetchViews().then((views) =>
          setVisitsData({ views, loadedAt: Date.now() })
        ),
      events: () => fetchEventsData().then(setEventsData),
      products: () => fetchProductsData().then(setProductsData),
    }[area];
    return load()
      .catch((err) => console.error(`Failed to load ${area}:`, err))
      .finally(() => setRefreshing((prev) => ({ ...prev, [area]: false })));
  }, []);

  useEffect(() => {
    Promise.all(AREAS.map(loadArea)).then(() => setLoading(false));
  }, [loadArea]);

  function refresh(area: Area) {
    setRefreshing((prev) => ({ ...prev, [area]: true }));
    loadArea(area);
  }

  const views = useMemo(() => visitsData?.views ?? [], [visitsData]);
  const now = visitsData?.loadedAt ?? 0;

  const filteredViews = useMemo(() => {
    const cutoff = rangeCutoff(range, now);
    return views.filter((v) => inRange(v.created_at, cutoff));
  }, [views, range, now]);

  const filteredEvents = useMemo(() => {
    if (!eventsData) return [];
    const cutoff = rangeCutoff(range, eventsData.loadedAt);
    return visitorEventsOnly(eventsData.events, eventsData.views).filter((e) =>
      inRange(e.created_at, cutoff)
    );
  }, [eventsData, range]);

  const productStats = useMemo(() => {
    if (!productsData) return [];
    const cutoff = rangeCutoff(range, productsData.loadedAt);
    return getProductStats(
      visitorEventsOnly(productsData.events, productsData.views).filter((e) =>
        inRange(e.created_at, cutoff)
      ),
      productsData.orders.filter((o) => inRange(o.createdAt, cutoff)),
      productsData.products
    );
  }, [productsData, range]);

  const totalsByPath = filteredViews.reduce<Record<string, number>>(
    (acc, v) => {
      acc[v.path] = (acc[v.path] ?? 0) + 1;
      return acc;
    },
    {}
  );

  const uniqueSessions = new Set(
    filteredViews.map((v) => v.session_id).filter(Boolean)
  ).size;

  // Kept as a fixed 24h stat regardless of the selected range
  const last24h = useMemo(() => {
    return views.filter((v) => now - new Date(v.created_at).getTime() < DAY)
      .length;
  }, [views, now]);

  const referrerCounts = filteredViews.reduce<Record<string, number>>(
    (acc, v) => {
      let source = "Direct";
      if (v.referrer) {
        try {
          source = new URL(v.referrer).hostname;
        } catch {
          source = "Direct";
        }
      }
      acc[source] = (acc[source] ?? 0) + 1;
      return acc;
    },
    {}
  );

  const eventCounts = filteredEvents.reduce<Record<string, number>>(
    (acc, e) => {
      acc[e.event_name] = (acc[e.event_name] ?? 0) + 1;
      return acc;
    },
    {}
  );

  function getEasternHour(iso: string): number {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hour: "numeric",
      hour12: false,
    }).formatToParts(new Date(iso));
    const hourPart = parts.find((p) => p.type === "hour")?.value ?? "0";
    return parseInt(hourPart, 10) % 24; // some locales return "24" for midnight
  }

  function formatHourLabel(hour: number): string {
    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 === 0 ? 12 : hour % 12;
    return `${displayHour} ${period}`;
  }

  function groupViewsByHour(views: PageViewRow[]) {
    const currentEasternHour = getEasternHour(new Date().toISOString());
    const counts = new Array(currentEasternHour + 1).fill(0);
    for (const v of views) {
      const hour = getEasternHour(v.created_at);
      if (hour <= currentEasternHour) counts[hour] += 1;
    }
    return counts.map((views, hour) => ({
      date: formatHourLabel(hour),
      views,
    }));
  }

  const dailyViews =
    range === "today"
      ? groupViewsByHour(filteredViews)
      : groupViewsByDay(filteredViews);

  const referrerChartData = Object.entries(referrerCounts).map(
    ([name, value]) => ({ name, value })
  );
  const pathChartData = Object.entries(totalsByPath).map(([name, value]) => ({
    name,
    value,
  }));

  // Pull chart colors from the active theme so charts follow palette.ts automatically
  const chartColors = [
    theme.palette.primary.main,
    theme.palette.secondary.main,
    theme.palette.success.main,
    theme.palette.warning.main,
    theme.palette.info.main,
  ];

  return (
    <Box sx={{ maxWidth: 900, mx: "auto", mt: 10, px: 2 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          mb: 1,
        }}
      >
        <Box>
          <Typography variant="h5">Admin</Typography>
          <Typography sx={{ color: "text.secondary" }}>
            Signed in as {user?.email}
          </Typography>
        </Box>

        <Box
          sx={{
            display: "flex",
            gap: 1,
          }}
        >
          <Button
            variant="contained"
            size="small"
            sx={{ fontWeight: 700 }}
            onClick={() => navigate("/")}
          >
            Home
          </Button>

          <Button variant="outlined" size="small" onClick={signOut}>
            Sign out
          </Button>
        </Box>
      </Box>

      <Tabs
        value={tab}
        onChange={(_, next: "orders" | "stats") => setTab(next)}
        sx={{ borderBottom: 1, borderColor: "divider", mt: 2 }}
      >
        <Tab label="Order requests" value="orders" />
        <Tab label="Visitor stats" value="stats" />
      </Tabs>

      {tab === "orders" ? (
        <OrderRequests />
      ) : (
        <>
          <Box
            sx={{
              display: "flex",
              justifyContent: "flex-end",
              alignItems: "center",
              gap: 1,
              mt: 2,
              mb: 2,
            }}
          >
            <ToggleButtonGroup
              value={range}
              exclusive
              size="small"
              onChange={(_, next: RangeOption | null) => {
                if (next) setRange(next);
              }}
            >
              <ToggleButton value="today">Today</ToggleButton>
              <ToggleButton value="week">This week</ToggleButton>
              <ToggleButton value="month">Last month</ToggleButton>
              <ToggleButton value="all">All time</ToggleButton>
            </ToggleButtonGroup>
            <RefreshButton
              label="Refresh visits"
              onClick={() => refresh("visits")}
              disabled={loading || refreshing.visits}
            />
          </Box>

          {loading ? (
            <Typography>Loading analytics...</Typography>
          ) : (
            <>
              {/* Summary cards */}
              <Grid container spacing={2} sx={{ mt: 2 }}>
                <Grid size={4}>
                  <Paper sx={{ p: 2, textAlign: "center" }}>
                    <Typography variant="h4">{filteredViews.length}</Typography>
                    <Typography color="text.secondary">Total views</Typography>
                  </Paper>
                </Grid>
                <Grid size={4}>
                  <Paper sx={{ p: 2, textAlign: "center" }}>
                    <Typography variant="h4">{uniqueSessions}</Typography>
                    <Typography color="text.secondary">Unique sessions</Typography>
                  </Paper>
                </Grid>
                <Grid size={4}>
                  <Paper sx={{ p: 2, textAlign: "center" }}>
                    <Typography variant="h4">{last24h}</Typography>
                    <Typography color="text.secondary">Last 24h</Typography>
                  </Paper>
                </Grid>
              </Grid>

              {/* Views over time */}
              <Paper sx={{ mt: 3, p: 2 }}>
                <Typography variant="h6" sx={{ mb: 2 }}>
                  {range === "today" ? "Views by hour (EST)" : "Views over time"}
                </Typography>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={dailyViews}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={theme.palette.divider}
                    />
                    <XAxis dataKey="date" stroke={theme.palette.text.secondary} />
                    <YAxis
                      allowDecimals={false}
                      stroke={theme.palette.text.secondary}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: theme.palette.background.paper,
                        border: `1px solid ${theme.palette.divider}`,
                        color: theme.palette.text.primary,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="views"
                      stroke={theme.palette.primary.main}
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </Paper>

              <Grid container spacing={2} sx={{ mt: 1 }}>
                {/* Views by page */}
                <Grid size={6}>
                  <Paper sx={{ p: 2 }}>
                    <Typography variant="h6" sx={{ mb: 2 }}>
                      Views by page
                    </Typography>
                    <ResponsiveContainer width="100%" height={250}>
                      <BarChart data={pathChartData}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke={theme.palette.divider}
                        />
                        <XAxis
                          dataKey="name"
                          stroke={theme.palette.text.secondary}
                        />
                        <YAxis
                          allowDecimals={false}
                          stroke={theme.palette.text.secondary}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: theme.palette.background.paper,
                            border: `1px solid ${theme.palette.divider}`,
                            color: theme.palette.text.primary,
                          }}
                        />
                        <Bar dataKey="value" fill={theme.palette.secondary.main} />
                      </BarChart>
                    </ResponsiveContainer>
                  </Paper>
                </Grid>

                {/* Referrer breakdown */}
                <Grid size={6}>
                  <Paper sx={{ p: 2 }}>
                    <Typography variant="h6" sx={{ mb: 2 }}>
                      Referrers
                    </Typography>
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={referrerChartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          label
                        >
                          {referrerChartData.map((_, i) => (
                            <Cell
                              key={i}
                              fill={chartColors[i % chartColors.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: theme.palette.background.paper,
                            border: `1px solid ${theme.palette.divider}`,
                            color: theme.palette.text.primary,
                          }}
                        />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </Paper>
                </Grid>
              </Grid>

              {/* Events table */}
              <Paper
                component="section"
                aria-labelledby="events-heading"
                sx={{ mt: 2, p: 2 }}
              >
                <SectionHeading id="events-heading" title="Events">
                  <RefreshButton
                    label="Refresh events"
                    onClick={() => refresh("events")}
                    disabled={refreshing.events}
                  />
                </SectionHeading>
                {Object.keys(eventCounts).length === 0 ? (
                  <Typography color="text.secondary">
                    No events tracked yet.
                  </Typography>
                ) : (
                  <Table>
                    <TableHead>
                      <TableRow
                        sx={{
                          backgroundColor: theme.palette.primary.main,
                        }}
                      >
                        <TableCell
                          sx={{
                            color: theme.palette.primary.contrastText,
                            fontWeight: 600,
                          }}
                        >
                          Event
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{
                            color: theme.palette.primary.contrastText,
                            fontWeight: 600,
                          }}
                        >
                          Count
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {Object.entries(eventCounts).map(([name, count], i) => (
                        <TableRow
                          key={name}
                          sx={{
                            backgroundColor:
                              i % 2 === 0
                                ? "transparent"
                                : theme.palette.action.hover,
                            "&:hover": {
                              backgroundColor: theme.palette.action.selected,
                            },
                          }}
                        >
                          <TableCell sx={{ borderColor: theme.palette.divider }}>
                            {name}
                          </TableCell>
                          <TableCell
                            align="right"
                            sx={{ borderColor: theme.palette.divider }}
                          >
                            {count}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Paper>

              <Paper
                component="section"
                aria-labelledby="product-stats-heading"
                sx={{ mt: 2, p: 2 }}
              >
                <SectionHeading id="product-stats-heading" title="Products">
                  <RefreshButton
                    label="Refresh products"
                    onClick={() => refresh("products")}
                    disabled={refreshing.products}
                  />
                </SectionHeading>
                {productStats.length === 0 ? (
                  <Typography color="text.secondary">
                    No product activity yet.
                  </Typography>
                ) : (
                  <Table>
                    <TableHead>
                      <TableRow
                        sx={{ backgroundColor: theme.palette.primary.main }}
                      >
                        <TableCell
                          sx={{
                            color: theme.palette.primary.contrastText,
                            fontWeight: 600,
                          }}
                        >
                          Product
                        </TableCell>
                        {PRODUCT_STAT_COLUMNS.map((column) => (
                          <TableCell
                            key={column.key}
                            align="center"
                            sx={{
                              color: theme.palette.primary.contrastText,
                              fontWeight: 600,
                            }}
                          >
                            {column.label}
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {productStats.map((row, i) => (
                        <TableRow
                          key={row.productId}
                          sx={{
                            backgroundColor:
                              i % 2 === 0
                                ? "transparent"
                                : theme.palette.action.hover,
                            "&:hover": {
                              backgroundColor: theme.palette.action.selected,
                            },
                          }}
                        >
                          <TableCell sx={{ borderColor: theme.palette.divider }}>
                            <Stack
                              direction="row"
                              spacing={1}
                              sx={{ alignItems: "center" }}
                            >
                              <span>{row.name}</span>
                              {row.deleted && (
                                <Chip
                                  label="Deleted"
                                  size="small"
                                  sx={{
                                    bgcolor: alpha(theme.palette.error.main, 0.12),
                                    color: theme.palette.error.dark,
                                  }}
                                />
                              )}
                            </Stack>
                          </TableCell>
                          {PRODUCT_STAT_COLUMNS.map((column) => (
                            <TableCell
                              key={column.key}
                              align="center"
                              sx={{ borderColor: theme.palette.divider }}
                            >
                              {row[column.key]}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Paper>
            </>
          )}
        </>
      )}

      <button onClick={signOut} style={{ marginTop: 24 }}>
        Sign out
      </button>
    </Box>
  );
}
