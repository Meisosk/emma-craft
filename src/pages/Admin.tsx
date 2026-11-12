import { useEffect, useMemo, useState } from "react";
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
} from "@mui/material";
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
import { groupViewsByDay } from "../lib/analytics";
import { useNavigate } from "react-router-dom";
import OrderRequests from "../components/OrderRequests";

interface PageViewRow {
  path: string;
  referrer: string | null;
  session_id: string | null;
  created_at: string;
}

interface EventRow {
  event_name: string;
  path: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

type RangeOption = "today" | "week" | "month" | "all";

export default function Admin() {
  const { user, signOut } = useAuth();
  const theme = useTheme();
  const navigate = useNavigate();
  const [views, setViews] = useState<PageViewRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<RangeOption>("month");
  const [tab, setTab] = useState<"orders" | "stats">("orders");

  useEffect(() => {
    Promise.all([
      supabase
        .from("page_views")
        .select("path, referrer, session_id, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("events")
        .select("event_name, path, metadata, created_at")
        .order("created_at", { ascending: false }),
    ]).then(([viewsRes, eventsRes]) => {
      if (viewsRes.error) console.error(viewsRes.error);
      else setViews(viewsRes.data ?? []);

      if (eventsRes.error) console.error(eventsRes.error);
      else setEvents(eventsRes.data ?? []);

      setLoading(false);
    });
  }, []);

  const [now] = useState(() => Date.now());

  // Cutoff timestamp for the selected range; "all" returns 0 so everything passes
  const rangeCutoff = useMemo(() => {
    switch (range) {
      case "today": {
        const start = new Date(now);
        start.setHours(0, 0, 0, 0);
        return start.getTime();
      }
      case "week":
        return now - 7 * 24 * 60 * 60 * 1000;
      case "month":
        return now - 30 * 24 * 60 * 60 * 1000;
      case "all":
      default:
        return 0;
    }
  }, [range, now]);

  const filteredViews = useMemo(
    () => views.filter((v) => new Date(v.created_at).getTime() >= rangeCutoff),
    [views, rangeCutoff]
  );

  const filteredEvents = useMemo(
    () => events.filter((e) => new Date(e.created_at).getTime() >= rangeCutoff),
    [events, rangeCutoff]
  );

  const productClickCounts = filteredEvents
    .filter((e) => e.event_name === "product_click")
    .reduce<Record<string, number>>((acc, e) => {
      const label =
        (e.metadata?.label as string | undefined) ??
        (e.metadata?.productId as string | undefined) ??
        "Unknown product";
      acc[label] = (acc[label] ?? 0) + 1;
      return acc;
    }, {});

  const productClickChartData = Object.entries(productClickCounts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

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
    return views.filter(
      (v) => now - new Date(v.created_at).getTime() < 24 * 60 * 60 * 1000
    ).length;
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
          <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2, mb: 2 }}>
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
              <Paper sx={{ mt: 2, p: 2 }}>
                <Typography variant="h6">Events</Typography>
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

              <Paper sx={{ mt: 2, p: 2 }}>
                <Typography variant="h6">Product clicks</Typography>
                {productClickChartData.length === 0 ? (
                  <Typography color="text.secondary">
                    No product clicks yet.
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
                        <TableCell
                          align="right"
                          sx={{
                            color: theme.palette.primary.contrastText,
                            fontWeight: 600,
                          }}
                        >
                          Clicks
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {productClickChartData.map((row, i) => (
                        <TableRow
                          key={row.name}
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
                            {row.name}
                          </TableCell>
                          <TableCell
                            align="right"
                            sx={{ borderColor: theme.palette.divider }}
                          >
                            {row.value}
                          </TableCell>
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
