import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  Link,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { itemKey, itemLabel } from "../lib/cart";
import { getOrderPhotos } from "../lib/orderPhotos";
import {
  emailFailed,
  getOrderRequests,
  ORDER_STATUSES,
  updateOrderRequestStatus,
} from "../lib/orderRequests";
import { OrderPhoto, OrderRequest, OrderStatus } from "../types";
import OrderPhotos from "./OrderPhotos";
import StatusChip from "./StatusChip";

type Filter = "open" | OrderStatus | "all";

const CLOSED: OrderStatus[] = ["delivered", "canceled"];

const matchesFilter = (request: OrderRequest, filter: Filter) =>
  filter === "all" ||
  (filter === "open"
    ? !CLOSED.includes(request.status)
    : request.status === filter);

const formatDate = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

export default function OrderRequests() {
  const [requests, setRequests] = useState<OrderRequest[]>([]);
  const [photos, setPhotos] = useState<OrderPhoto[]>([]);
  const [photosError, setPhotosError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [updateError, setUpdateError] = useState(false);
  const [filter, setFilter] = useState<Filter>("open");
  const [search, setSearch] = useState("");

  const filters: { value: Filter; label: string }[] = [
    { value: "open", label: "Open" },
    ...ORDER_STATUSES.filter((option) => option.value !== "canceled"),
    { value: "all", label: "All" },
  ];
  const term = search.trim().toLowerCase();
  const searched = requests.filter((request) =>
    request.customerName.toLowerCase().includes(term)
  );
  const countFor = (value: Filter) =>
    searched.filter((request) => matchesFilter(request, value)).length;
  const visible = searched.filter((request) => matchesFilter(request, filter));

  async function changeStatus(request: OrderRequest, status: OrderStatus) {
    const setStatus = (value: OrderStatus) =>
      setRequests((prev) =>
        prev.map((r) => (r.id === request.id ? { ...r, status: value } : r))
      );
    setUpdateError(false);
    setStatus(status);
    try {
      await updateOrderRequestStatus(request.id, status);
    } catch (err) {
      console.error("Failed to update order status:", err);
      setStatus(request.status);
      setUpdateError(true);
    }
  }

  const loadRequests = useCallback(
    () =>
      getOrderRequests()
        .then((rows) => {
          setRequests(rows);
          setError(false);
        })
        .catch((err) => {
          console.error("Failed to load order requests:", err);
          setError(true);
        })
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        }),
    []
  );

  const loadPhotos = useCallback(
    () =>
      getOrderPhotos()
        .then((loaded) => {
          setPhotos(loaded);
          setPhotosError(false);
        })
        .catch((err) => {
          console.error("Failed to load order photos:", err);
          setPhotosError(true);
        }),
    []
  );

  useEffect(() => {
    loadRequests();
    loadPhotos();
  }, [loadRequests, loadPhotos]);

  function refresh() {
    setRefreshing(true);
    setUpdateError(false);
    loadRequests();
    loadPhotos();
  }

  return (
    <Paper component="section" aria-labelledby="order-requests-title" sx={{ mt: 2, p: 2 }}>
      <Stack
        direction="row"
        useFlexGap
        sx={{
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1.5,
          mb: 1.5,
        }}
      >
        <Typography id="order-requests-title" variant="h6">
          Order requests
        </Typography>
        <Stack
          direction="row"
          spacing={1}
          sx={{
            alignItems: "center",
            justifyContent: "flex-end",
            ml: "auto",
            width: { xs: requests.length > 0 ? "100%" : "auto", sm: "auto" },
          }}
        >
          {requests.length > 0 && (
            <TextField
              type="search"
              size="small"
              placeholder="Search by name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ flex: { xs: 1, sm: "none" }, width: { sm: 280 } }}
              slotProps={{
                htmlInput: { "aria-label": "Search orders by name" },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
          )}
          <IconButton
            aria-label="Refresh order requests"
            title="Refresh order requests"
            size="small"
            onClick={refresh}
            disabled={loading || refreshing}
          >
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Stack>
      {loading ? (
        <Typography color="text.secondary">Loading order requests...</Typography>
      ) : error ? (
        <Alert severity="error">Order requests couldn't be loaded.</Alert>
      ) : requests.length === 0 ? (
        <Typography color="text.secondary">No order requests yet.</Typography>
      ) : (
        <>
          {updateError && (
            <Alert
              severity="error"
              onClose={() => setUpdateError(false)}
              sx={{ mb: 2 }}
            >
              The status couldn't be saved. Please try again.
            </Alert>
          )}
          {photosError && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              Customers' photos couldn't be loaded. They're also in the emails.
            </Alert>
          )}
          <Stack
            role="group"
            aria-label="Show orders"
            direction="row"
            useFlexGap
            spacing={1}
            sx={{ flexWrap: "wrap", mb: 2 }}
          >
            {filters.map((option) => (
              <Chip
                key={option.value}
                label={`${option.label} ${countFor(option.value)}`}
                aria-pressed={filter === option.value}
                variant={filter === option.value ? "filled" : "outlined"}
                color={filter === option.value ? "primary" : "default"}
                onClick={() => setFilter(option.value)}
              />
            ))}
          </Stack>
          {visible.length === 0 && (
            <Typography color="text.secondary">No orders here.</Typography>
          )}
          <Stack component="ul" spacing={2} sx={{ listStyle: "none", m: 0, p: 0 }}>
            {visible.map((request) => (
              <Box
                component="li"
                key={request.id}
                sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 2 }}
              >
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1}
                  sx={{ justifyContent: "space-between", alignItems: { sm: "flex-start" } }}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 600 }}>
                      {request.customerName}
                    </Typography>
                    <Typography variant="body2">
                      <Link href={`mailto:${request.customerEmail}`}>
                        {request.customerEmail}
                      </Link>
                      {request.customerPhone && (
                        <>
                          {" · "}
                          <Link href={`tel:${request.customerPhone}`}>
                            {request.customerPhone}
                          </Link>
                        </>
                      )}
                    </Typography>
                  </Box>
                  <Stack spacing={0.5} sx={{ alignItems: { sm: "flex-end" } }}>
                    <Typography variant="body2" color="text.secondary">
                      {formatDate(request.createdAt)}
                    </Typography>
                    <StatusChip
                      status={request.status}
                      onChange={(status) => changeStatus(request, status)}
                    />
                    {emailFailed(request) && (
                      <Chip
                        size="small"
                        variant="outlined"
                        icon={<WarningAmberIcon />}
                        label="Email not sent"
                        sx={{
                          px: 0.75,
                          "& .MuiChip-label": { px: 1 },
                          "& .MuiChip-icon": { color: "warning.dark" },
                        }}
                        title="This request was saved, but the email to Emma failed"
                      />
                    )}
                  </Stack>
                </Stack>

                {request.note && (
                  <Typography
                    variant="body2"
                    sx={{ mt: 1, whiteSpace: "pre-wrap", color: "text.secondary" }}
                  >
                    “{request.note}”
                  </Typography>
                )}

                <Divider sx={{ my: 1.5 }} />

                <Stack spacing={0.5}>
                  {request.items.map((item) => (
                    <Box key={itemKey(item)}>
                      <Stack
                        direction="row"
                        spacing={2}
                        sx={{ justifyContent: "space-between" }}
                      >
                        <Typography variant="body2">
                          {item.quantity} × {item.name}
                          {item.size && (
                            <Typography
                              component="span"
                              variant="body2"
                              color="text.secondary"
                            >
                              {" "}
                              ({item.size})
                            </Typography>
                          )}
                        </Typography>
                        <Typography variant="body2">
                          ${item.lineTotal.toFixed(2)}
                        </Typography>
                      </Stack>
                      <OrderPhotos
                        name={itemLabel(item)}
                        photos={photos.filter(
                          (photo) =>
                            photo.orderId === request.id &&
                            itemKey(photo) === itemKey(item)
                        )}
                      />
                    </Box>
                  ))}
                  <Stack
                    direction="row"
                    sx={{ justifyContent: "space-between", pt: 0.5 }}
                  >
                    <Typography sx={{ fontWeight: 600 }}>Total</Typography>
                    <Typography sx={{ fontWeight: 600 }}>
                      ${request.total.toFixed(2)}
                    </Typography>
                  </Stack>
                </Stack>
              </Box>
            ))}
          </Stack>
        </>
      )}
    </Paper>
  );
}
