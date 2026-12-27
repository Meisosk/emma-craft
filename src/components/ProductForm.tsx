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
  Switch,
  Typography,
} from "@mui/material";
import { PhotosField, PhotosFieldValue, TextField } from "sosk-ui-lib";
import { ProductInput } from "../types";

export type ProductFormValues = {
  name: string;
  description: string;
  price: number | undefined;
  stock: number;
  tags: string[];
  size: string;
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
  price: undefined,
  stock: 1,
  tags: [],
  size: "",
  photos: { items: [], mainUrl: null },
  requiresPhotos: false,
  requiresDescription: false,
  isActive: true,
};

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

  const validate = (): boolean => {
    const next: Partial<Record<keyof ProductFormValues, string>> = {};

    if (!values.name.trim()) next.name = "Name is required.";
    if (values.price === undefined || values.price < 0) {
      next.price = "Valid price is required.";
    }
    if (values.stock < 0) next.stock = "Stock cannot be negative.";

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
        price: values.price ?? 0,
        stock: values.stock,
        tags: values.tags,
        size: values.size?.trim() || null,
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

          <Stack direction="row" spacing={2}>
            <TextField
              size="small"
              label="Price"
              price
              value={values?.price}
              onChange={(price) => setField("price", price)}
              error={Boolean(errors.price)}
              helperText={errors.price}
              disabled={submitting}
              required
            />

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
          </Stack>

          <TextField
            size="small"
            label="Size"
            value={values.size}
            onChange={(e) => setField("size", e.target.value)}
            placeholder="e.g. 8 in, 6-10 in, 12 x 14 in"
            disabled={submitting}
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
