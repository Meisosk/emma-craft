import { useState, type FormEvent } from "react";
import { Alert, Box, Button, Stack } from "@mui/material";
import { TextField } from "sosk-ui-lib";
import { changePassword } from "../lib/account";

const MIN_LENGTH = 8;

type Errors = { password?: string; confirm?: string };

export default function ChangePasswordForm(props: { onClose: () => void }) {
  const { onClose } = props;
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (password.length < MIN_LENGTH) {
      next.password = `Use at least ${MIN_LENGTH} characters.`;
    }
    if (confirm !== password) next.confirm = "The two passwords don't match.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setSaveError(null);
    try {
      await changePassword(password);
      setSaved(true);
    } catch (err) {
      console.error("Failed to change password:", err);
      setSaveError(err instanceof Error ? err.message : "Please try again.");
      setSubmitting(false);
    }
  };

  if (saved) {
    return (
      <Stack spacing={2} sx={{ p: 2 }}>
        <Alert severity="success">Your password has been changed.</Alert>
        <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
          <Button variant="contained" onClick={onClose}>
            Done
          </Button>
        </Box>
      </Stack>
    );
  }

  return (
    <Box component="form" noValidate onSubmit={handleSubmit}>
      <Stack spacing={2} sx={{ p: 2 }}>
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          size="small"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrors((prev) => ({ ...prev, password: undefined }));
          }}
          error={Boolean(errors.password)}
          helperText={errors.password}
          disabled={submitting}
        />
        <TextField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
          size="small"
          value={confirm}
          onChange={(e) => {
            setConfirm(e.target.value);
            setErrors((prev) => ({ ...prev, confirm: undefined }));
          }}
          error={Boolean(errors.confirm)}
          helperText={errors.confirm}
          disabled={submitting}
        />
        {saveError && (
          <Alert severity="error">
            The password couldn't be changed. {saveError}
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
          onClick={onClose}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={submitting}>
          {submitting ? "Saving…" : "Change password"}
        </Button>
      </Stack>
    </Box>
  );
}
