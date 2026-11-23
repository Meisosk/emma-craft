import { useState, type FormEvent } from "react";
import { Alert, Box, Button, Stack } from "@mui/material";
import { TextField } from "sosk-ui-lib";
import { MarketDateInput, todayISO } from "../lib/marketDates";

type MarketDateFormValues = {
  name: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  note: string;
  link: string;
};

type Errors = Partial<Record<keyof MarketDateFormValues, string>>;

const emptyValues: MarketDateFormValues = {
  name: "",
  date: "",
  startTime: "",
  endTime: "",
  location: "",
  note: "",
  link: "",
};

function validate(values: MarketDateFormValues): Errors {
  const errors: Errors = {};
  if (!values.name.trim()) errors.name = "Market name is required.";
  if (!values.date) errors.date = "Date is required.";
  else if (values.date < todayISO()) errors.date = "Pick today or a later date.";
  if (values.startTime && values.endTime && values.endTime <= values.startTime) {
    errors.endTime = "End time must be after the start time.";
  }
  if (!values.location.trim()) errors.location = "Location is required.";
  if (values.link.trim() && !/^https?:\/\/\S+$/i.test(values.link.trim())) {
    errors.link = "Enter a full web address starting with https://";
  }
  return errors;
}

export default function MarketDateForm(props: {
  initialValues?: MarketDateInput;
  onSubmit: (input: MarketDateInput) => Promise<void>;
  onCancel: () => void;
}) {
  const { initialValues, onSubmit, onCancel } = props;
  const [values, setValues] = useState<MarketDateFormValues>(
    initialValues
      ? {
          name: initialValues.name,
          date: initialValues.date,
          startTime: initialValues.startTime ?? "",
          endTime: initialValues.endTime ?? "",
          location: initialValues.location,
          note: initialValues.note ?? "",
          link: initialValues.link ?? "",
        }
      : emptyValues
  );
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const field = (key: keyof MarketDateFormValues) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) => {
      setValues((prev) => ({ ...prev, [key]: e.target.value }));
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    },
    error: Boolean(errors[key]),
    helperText: errors[key],
    disabled: submitting,
    size: "small" as const,
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next = validate(values);
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setSaveError(false);
    try {
      await onSubmit({
        ...values,
        startTime: values.startTime || undefined,
        endTime: values.endTime || undefined,
        note: values.note.trim() || undefined,
        link: values.link.trim() || undefined,
      });
    } catch (err) {
      console.error("Failed to save market date:", err);
      setSaveError(true);
      setSubmitting(false);
    }
  };

  return (
    <Box component="form" noValidate onSubmit={handleSubmit}>
      <Stack spacing={2} sx={{ p: 2 }}>
        <TextField label="Market name" required {...field("name")} />
        <TextField
          label="Date"
          type="date"
          required
          slotProps={{ htmlInput: { min: todayISO() } }}
          {...field("date")}
        />
        <Stack direction="row" spacing={2}>
          <TextField label="Start time" type="time" {...field("startTime")} />
          <TextField label="End time" type="time" {...field("endTime")} />
        </Stack>
        <TextField label="Location" required {...field("location")} />
        <TextField
          label="Note"
          placeholder="e.g. Custom orders available for pickup"
          multiline
          minRows={2}
          {...field("note")}
        />
        <TextField
          label="Event link"
          type="url"
          placeholder="https://"
          {...field("link")}
        />
        {saveError && (
          <Alert severity="error">
            Sorry, the market date couldn't be saved. Please try again in a
            moment.
          </Alert>
        )}
      </Stack>
      <Stack
        direction="row"
        spacing={2}
        sx={{
          justifyContent: "flex-end",
          borderTop: 2,
          borderColor: "divider",
          p: 2,
        }}
      >
        <Button
          variant="outlined"
          color="inherit"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={submitting}>
          {submitting ? "Saving…" : "Save market date"}
        </Button>
      </Stack>
    </Box>
  );
}
