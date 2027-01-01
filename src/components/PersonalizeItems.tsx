import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  FormHelperText,
  Stack,
  Typography,
} from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import { PhotoAttachments, TextField, usePhotoAttachments } from "sosk-ui-lib";
import { useCart } from "../hooks/useCart";
import { itemKey, itemLabel } from "../lib/cart";
import { MAX_MESSAGE_PHOTOS, PRODUCTS_SECTION_ID } from "../lib/constants";
import {
  EMPTY_REQUEST,
  requestProblem,
  unitName,
  unitRequests,
} from "../lib/orderRequests";
import { CartItem, ItemRequest } from "../types";

type Update = (prev: ItemRequest) => ItemRequest;
type Photos = ItemRequest["photos"];

function RequestFields(props: {
  item: CartItem;
  title?: string;
  request: ItemRequest;
  problem: ReturnType<typeof requestProblem>;
  onChange: (update: Update) => void;
}) {
  const { item, title, request, problem, onChange } = props;
  const setPhotos = (update: (prev: Photos) => Photos) =>
    onChange((prev) => ({ ...prev, photos: update(prev.photos) }));
  const photos = usePhotoAttachments(MAX_MESSAGE_PHOTOS, {
    state: [request.photos, setPhotos],
    keepOriginal: true,
  });

  return (
    <Box role="group" aria-label={title ?? itemLabel(item)} data-problem={!!problem}>
      {title && (
        <Typography component="h3" sx={{ fontWeight: 600, mb: 1 }}>
          {title}
        </Typography>
      )}
      <Stack spacing={1.5}>
        <TextField
          size="small"
          label="How would you like this customized?"
          required={item.requiresDescription}
          error={problem?.text}
          fullWidth
          multiline
          minRows={2}
          value={request.text}
          onChange={(e) => {
            const text = e.target.value;
            onChange((prev) => ({ ...prev, text }));
          }}
          placeholder="Text, colors, a design idea..."
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
        <PhotoAttachments
          size="small"
          photos={photos}
          sending={false}
          required={item.requiresPhotos}
          error={problem?.photos}
        />
      </Stack>
      {problem && (
        <FormHelperText error role="alert">
          {problem.message}
        </FormHelperText>
      )}
    </Box>
  );
}

function ItemCard(props: { item: CartItem; checked: boolean }) {
  const { item, checked } = props;
  const { quantity } = item;
  const key = itemKey(item);
  const name = itemLabel(item);
  const { draft, setDraft } = useCart();

  const changeRequest = (index: number, update: Update) =>
    setDraft((prev) => {
      const next = [...(prev.requests[key] ?? [])];
      next[index] = update(next[index] ?? EMPTY_REQUEST);
      return { ...prev, requests: { ...prev.requests, [key]: next } };
    });

  const setAllSame = (allSame: boolean) =>
    setDraft((prev) => ({
      ...prev,
      allSame: { ...prev.allSame, [key]: allSame },
    }));

  return (
    <Stack
      component="li"
      aria-label={name}
      direction={{ xs: "column", sm: "row" }}
      spacing={{ xs: 1.5, sm: 3 }}
      sx={{
        p: { xs: 2, sm: 3 },
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        bgcolor: "background.surface",
      }}
    >
      <Box
        component={item.image ? "img" : "div"}
        {...(item.image && { src: item.image, alt: "" })}
        sx={{
          width: { xs: 88, sm: 160 },
          height: { xs: 88, sm: 160 },
          objectFit: "cover",
          borderRadius: 1,
          bgcolor: "background.tint",
          flexShrink: 0,
        }}
      />
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
          {quantity} × {name}
        </Typography>
        <Stack spacing={3}>
          {unitRequests(item, draft).map((request, i, units) => (
            <Box key={i}>
              <RequestFields
                item={item}
                title={
                  units.length > 1 ? unitName(name, i, units.length) : undefined
                }
                request={request}
                problem={checked ? requestProblem(item, request) : null}
                onChange={(update) => changeRequest(i, update)}
              />
              {i === 0 && quantity > 1 && (
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={!!draft.allSame[key]}
                      onChange={(e) => setAllSame(e.target.checked)}
                    />
                  }
                  label={`Make all ${quantity} the same`}
                  slotProps={{ typography: { variant: "body2" } }}
                  sx={{ mt: 1 }}
                />
              )}
            </Box>
          ))}
        </Stack>
      </Box>
    </Stack>
  );
}

export default function PersonalizeItems(props: { onContinue: () => void }) {
  const { onContinue } = props;
  const { items, draft } = useCart();
  const [checked, setChecked] = useState(false);
  const list = useRef<HTMLUListElement>(null);

  function handleContinue() {
    const complete = items.every((item) =>
      unitRequests(item, draft).every((request) => !requestProblem(item, request))
    );
    if (complete) {
      onContinue();
      return;
    }
    flushSync(() => setChecked(true));
    list.current
      ?.querySelector("[data-problem=true]")
      ?.scrollIntoView({ block: "center" });
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Button
          component={RouterLink}
          to={`/#${PRODUCTS_SECTION_ID}`}
          startIcon={<ChevronLeftIcon />}
          sx={{
            ml: -0.75,
            mb: 1,
            fontWeight: 600,
            letterSpacing: 0,
            textTransform: "none",
          }}
        >
          Back to shop
        </Button>
        <Typography variant="h2" component="h1">
          Personalize your items
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          Tell Emma what you'd like for each item. Add photos, describe it, or
          both.
        </Typography>
      </Box>
      <Stack
        component="ul"
        ref={list}
        aria-label="Your items"
        spacing={2}
        sx={{ listStyle: "none", m: 0, p: 0 }}
      >
        {items.map((item) => (
          <ItemCard key={itemKey(item)} item={item} checked={checked} />
        ))}
      </Stack>
      <Button
        variant="contained"
        size="large"
        onClick={handleContinue}
        sx={{ alignSelf: { sm: "flex-end" }, minWidth: { sm: 240 } }}
      >
        Continue
      </Button>
    </Stack>
  );
}
