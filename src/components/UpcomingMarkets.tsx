import { useId, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  IconButton,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { ConfirmDialog, TitledDialog } from "sosk-ui-lib";
import { useAuth } from "../hooks/useAuth";
import { useMarketDates } from "../hooks/useMarketDates";
import {
  formatMarketDate,
  formatTimeRange,
  MarketDate,
  marketDay,
} from "../lib/marketDates";
import MarketDateForm from "./MarketDateForm";

type Editing = { mode: "add" } | { mode: "edit"; market: MarketDate };

const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

const dayPartSx = {
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
} as const;

function MarketItem(props: {
  market: MarketDate;
  canManage: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { market, canManage, onEdit, onRemove } = props;
  const day = marketDay(market.date);
  const times = formatTimeRange(market.startTime, market.endTime);

  return (
    <Box
      component="li"
      sx={{
        display: "flex",
        gap: 2,
        p: 2,
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        bgcolor: "background.surface",
      }}
    >
      <Box
        aria-hidden
        sx={{
          flex: "none",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: 64,
          height: 72,
          borderRadius: 1,
          bgcolor: "background.tint",
          color: "primary.main",
          lineHeight: 1.1,
        }}
      >
        <Box component="span" sx={dayPartSx}>
          {day.weekday}
        </Box>
        <Box component="span" sx={{ fontSize: 26, fontWeight: 700 }}>
          {day.day}
        </Box>
        <Box component="span" sx={{ fontSize: 13, fontWeight: 600 }}>
          {day.month}
        </Box>
      </Box>
      <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="h6" component="h3">
          {market.name}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {formatMarketDate(market.date)}
        </Typography>
        {times && (
          <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
            <ScheduleIcon fontSize="small" sx={{ color: "text.secondary" }} />
            <Typography variant="body2">{times}</Typography>
          </Stack>
        )}
        <Stack direction="row" spacing={0.75} sx={{ alignItems: "flex-start" }}>
          <PlaceOutlinedIcon fontSize="small" sx={{ color: "text.secondary" }} />
          <Typography variant="body2">{market.location}</Typography>
        </Stack>
        {market.note && (
          <Typography variant="body2" color="text.secondary">
            {market.note}
          </Typography>
        )}
        {market.link && (
          <Link
            href={market.link}
            target="_blank"
            rel="noopener noreferrer"
            variant="body2"
            sx={{ fontWeight: 600, alignSelf: "flex-start" }}
          >
            Event details
            <Box component="span" sx={visuallyHidden}>
              {" "}for {market.name} (opens in a new tab)
            </Box>
          </Link>
        )}
      </Stack>
      {canManage && (
        <Stack sx={{ flex: "none" }}>
          <IconButton size="small" aria-label={`Edit ${market.name}`} onClick={onEdit}>
            <EditOutlinedIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" aria-label={`Remove ${market.name}`} onClick={onRemove}>
            <DeleteOutlinedIcon fontSize="small" />
          </IconButton>
        </Stack>
      )}
    </Box>
  );
}

export default function UpcomingMarkets() {
  const headingId = useId();
  const { effectiveUser } = useAuth();
  const { marketDates, loading, error, add, edit, remove } = useMarketDates();
  const [editing, setEditing] = useState<Editing>({ mode: "add" });
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [removing, setRemoving] = useState<MarketDate | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  const isAdmin = !!effectiveUser;

  if (!isAdmin && (loading || error || marketDates.length === 0)) return null;

  const openForm = (next: Editing) => {
    setEditing(next);
    setFormKey((key) => key + 1);
    setFormOpen(true);
  };
  const closeForm = () => setFormOpen(false);

  return (
    <Container
      component="section"
      maxWidth="lg"
      aria-labelledby={headingId}
      sx={{ py: { xs: 5, md: 6.5 } }}
    >
      <Stack
        direction="row"
        useFlexGap
        sx={{
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          pb: 1.75,
          mb: 3,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Box>
          <Typography id={headingId} variant="h3" component="h2">
            Upcoming markets
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Come say hi and see my work in person.
          </Typography>
        </Box>
        {isAdmin && (
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={() => openForm({ mode: "add" })}
          >
            Add market date
          </Button>
        )}
      </Stack>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { md: "minmax(0, 5fr) minmax(0, 7fr)" },
          alignItems: "start",
          gap: { xs: 3, md: 5 },
        }}
      >
        <Box
          component="img"
          src="/market-table.svg"
          alt=""
          sx={{
            display: "block",
            width: "100%",
            maxWidth: { xs: 300, md: "none" },
            height: "auto",
            justifySelf: "center",
          }}
        />
        <Box>
          {isAdmin && error && <Alert severity="error">{error}</Alert>}
          {isAdmin && !error && !loading && marketDates.length === 0 && (
            <Typography color="text.secondary">
              No upcoming markets. Add one so visitors know where to find you.
              This section stays hidden from visitors until there's a date.
            </Typography>
          )}

          {marketDates.length > 0 && (
            <Stack component="ul" spacing={2} sx={{ m: 0, p: 0, listStyle: "none" }}>
              {marketDates.map((market) => (
                <MarketItem
                  key={market.id}
                  market={market}
                  canManage={isAdmin}
                  onEdit={() => openForm({ mode: "edit", market })}
                  onRemove={() => {
                    setRemoving(market);
                    setRemoveOpen(true);
                  }}
                />
              ))}
            </Stack>
          )}
        </Box>
      </Box>

      <TitledDialog
        open={formOpen}
        onClose={closeForm}
        title={editing.mode === "edit" ? "Edit market date" : "Add market date"}
      >
        <MarketDateForm
          key={formKey}
          initialValues={editing.mode === "edit" ? editing.market : undefined}
          onCancel={closeForm}
          onSubmit={async (input) => {
            if (editing.mode === "edit") await edit(editing.market.id, input);
            else await add(input);
            closeForm();
          }}
        />
      </TitledDialog>

      <ConfirmDialog
        open={removeOpen}
        onClose={() => setRemoveOpen(false)}
        onConfirm={async () => {
          if (removing) await remove(removing.id);
        }}
        title="Remove market date"
        message={
          removing && (
            <>
              Remove <strong>{removing.name}</strong> on{" "}
              {formatMarketDate(removing.date)}?
            </>
          )
        }
        confirmLabel="Remove"
        errorMessage="Sorry, the market date couldn't be removed. Please try again."
      />
    </Container>
  );
}
