import { useId, useState } from "react";
import {
  Alert,
  Box,
  Stack,
  Button,
  Autocomplete,
  Checkbox,
  Chip,
  FormControlLabel,
  IconButton,
  Switch,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import { PhotosField, PhotosFieldValue, TextField } from "sosk-ui-lib";
import { ProductInput } from "../types";

type SizeRow = { size: string; price: number | undefined };

export type ProductFormValues = {
  name: string;
  description: string;
  sizes: SizeRow[];
  stock: number;
  tags: string[];
  photos: PhotosFieldValue;
  requiresPhotos: boolean;
  requiresDescription: boolean;
  isActive: boolean;
};

export type ProductPayload = ProductInput;

type ProductFormProps = {
  initialValues?: Partial<ProductFormValues>;
  existingTags?: string[];
  onSubmit: (payload: ProductPayload) => Promise<void> | void;
  onCancel?: () => void;
  submitLabel?: string;
};

const emptyValues: ProductFormValues = {
  name: "",
  description: "",
  sizes: [{ size: "", price: undefined }],
  stock: 1,
  tags: [],
  photos: { items: [], mainUrl: null },
  requiresPhotos: false,
  requiresDescription: false,
  isActive: true,
};

function sizeProblems(rows: SizeRow[]) {
  const names = rows.map(({ size }) => size.trim().toLowerCase());
  const nameProblem = (name: string, i: number) => {
    if (rows.length === 1) return undefined;
    if (!name) return "Size is required.";
    if (names.indexOf(name) < i) return "This size is already listed.";
  };
  return rows.map(({ price }, i) => ({
    size: nameProblem(names[i], i),
    price:
      price === undefined || price < 0 ? "Valid price is required." : undefined,
  }));
}

export function ProductForm(props: ProductFormProps) {
  const {
    initialValues,
    existingTags = [],
    onSubmit,
    onCancel,
    submitLabel = "Save product",
  } = props;
  const [values, setValues] = useState<ProductFormValues>({
    ...emptyValues,
    ...initialValues,
  });
  const [errors, setErrors] = useState<
    Partial<Record<keyof ProductFormValues, string>>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const requirementsId = useId();

  const setField = <K extends keyof ProductFormValues>(
    key: K,
    value: ProductFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const setSizeRow = (index: number, changes: Partial<SizeRow>) =>
    setField(
      "sizes",
      values.sizes.map((row, i) => (i === index ? { ...row, ...changes } : row))
    );

  const validate = (): boolean => {
    const next: Partial<Record<keyof ProductFormValues, string>> = {};

    if (!values.name.trim()) next.name = "Name is required.";
    if (values.stock < 0) next.stock = "Stock cannot be negative.";
    if (sizeProblems(values.sizes).some(({ size, price }) => size || price)) {
      next.sizes = "Check the sizes and prices.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    setSubmitting(true);
    setSaveError(null);
    const { items, mainUrl } = values.photos;
    try {
      const payload: ProductPayload = {
        name: values.name,
        description: values.description || undefined,
        sizes: values.sizes.map(({ size, price = 0 }) => ({
          size: size.trim(),
          price,
        })),
        stock: values.stock,
        tags: values.tags,
        photos: {
          items: items.map(({ url, file }) => file ?? url),
          mainProductImgIdx: items.findIndex(({ url }) => url === mainUrl),
        },
        requiresPhotos: values.requiresPhotos,
        requiresDescription: values.requiresDescription,
        isActive: values.isActive,
        saleCount: 0,
      };
      await onSubmit(payload);
    } catch (err) {
      console.error("Failed to save product:", err);
      setSaveError(
        "Sorry, the product couldn't be saved. Please try again in a moment."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const problems = errors.sizes ? sizeProblems(values.sizes) : [];

  return (
    <Box>
      <Box sx={{ padding: 2 }}>
        <Stack spacing={2}>
          <TextField
            size="small"
            label="Product name"
            value={values.name}
            onChange={(e) => setField("name", e.target.value)}
            error={Boolean(errors.name)}
            helperText={errors.name}
            disabled={submitting}
            required
          />

          <TextField
            size="small"
            label="Description"
            value={values.description}
            onChange={(e) => setField("description", e.target.value)}
            multiline
            minRows={3}
            disabled={submitting}
          />

          <Autocomplete
            multiple
            freeSolo
            size="small"
            options={existingTags}
            value={values.tags}
            onChange={(_, newTags) => setField("tags", newTags)}
            disabled={submitting}
            renderValue={(tagValue, getItemProps) =>
              tagValue.map((tag, index) => {
                const { key, ...itemProps } = getItemProps({ index });
                return (
                  <Chip key={key} label={tag} size="small" {...itemProps} />
                );
              })
            }
            renderInput={(params) => (
              <TextField
                {...params}
                label="Tags"
                placeholder="Type and press enter"
                disabled={submitting}
              />
            )}
          />

          {values.sizes.map((row, i) => (
            <Stack
              key={i}
              role="group"
              aria-label={`Size ${i + 1}`}
              direction="row"
              spacing={2}
              useFlexGap
              sx={{ "& label": { lineHeight: "24px" } }}
            >
              <TextField
                size="small"
                label="Size"
                value={row.size}
                onChange={(e) => setSizeRow(i, { size: e.target.value })}
                placeholder="e.g. 8 in, 6-10 in, 12 x 14 in"
                error={Boolean(problems[i]?.size)}
                helperText={problems[i]?.size}
                disabled={submitting}
                required={values.sizes.length > 1}
              />
              <TextField
                size="small"
                label="Price"
                price
                value={row.price}
                onChange={(price) => setSizeRow(i, { price })}
                error={Boolean(problems[i]?.price)}
                helperText={problems[i]?.price}
                disabled={submitting}
                required
              />
              {values.sizes.length > 1 && (
                <IconButton
                  aria-label={`Remove size ${i + 1}`}
                  onClick={() =>
                    setField(
                      "sizes",
                      values.sizes.filter((_, index) => index !== i)
                    )
                  }
                  disabled={submitting}
                  sx={{ alignSelf: "flex-start", mt: "31px" }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              )}
            </Stack>
          ))}
          <Button
            size="small"
            startIcon={<AddIcon />}
            onClick={() =>
              setField("sizes", [
                ...values.sizes,
                { size: "", price: undefined },
              ])
            }
            disabled={submitting}
            sx={{ alignSelf: "flex-start" }}
          >
            Add another size
          </Button>

          <TextField
            size="small"
            label="Stock"
            type="number"
            value={values.stock}
            onChange={(e) => setField("stock", Number(e.target.value))}
            error={Boolean(errors.stock)}
            helperText={errors.stock}
            disabled={submitting}
            slotProps={{ htmlInput: { min: 0, step: "1" } }}
            required
          />

          <PhotosField
            value={values.photos}
            onChange={(photos) => setField("photos", photos)}
            onBusyChange={setAddingPhotos}
            helperText="Star the main photo, the one shown in the shop and the cart."
            disabled={submitting}
          />

          <Stack
            role="group"
            aria-labelledby={requirementsId}
            direction="row"
            sx={{ alignItems: "center", flexWrap: "wrap", columnGap: 2 }}
          >
            <Typography
              id={requirementsId}
              sx={{ width: { xs: "100%", sm: "auto" } }}
            >
              Customers must add:
            </Typography>
            <FormControlLabel
              control={
                <Checkbox
                  checked={values.requiresPhotos}
                  onChange={(e) => setField("requiresPhotos", e.target.checked)}
                  disabled={submitting}
                />
              }
              label="Photos"
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={values.requiresDescription}
                  onChange={(e) =>
                    setField("requiresDescription", e.target.checked)
                  }
                  disabled={submitting}
                />
              }
              label="Description"
            />
          </Stack>

          <FormControlLabel
            control={
              <Switch
                checked={values.isActive}
                onChange={(e) => setField("isActive", e.target.checked)}
                disabled={submitting}
              />
            }
            label="Active (visible in store)"
          />

          {saveError && <Alert severity="error">{saveError}</Alert>}
        </Stack>
      </Box>
      <Stack
        direction="row"
        spacing={2}
        sx={{
          justifyContent: "flex-end",
          pt: 1,
          borderTop: 2,
          borderColor: "divider",
          p: 2,
        }}
      >
        {onCancel && (
          <Button
            variant="outlined"
            onClick={onCancel}
            disabled={submitting}
            color="inherit"
          >
            Cancel
          </Button>
        )}
        <Button
          onClick={handleSubmit}
          disabled={submitting || addingPhotos}
          variant="contained"
        >
          {submitLabel}
        </Button>
      </Stack>
    </Box>
  );
}

export default ProductForm;
