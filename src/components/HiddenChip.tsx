import { Chip } from "@mui/material";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";

// Marks products switched off in the store. Visitors never receive these rows
// (Supabase only returns active products to them), so in practice only admins see it.
export default function HiddenChip() {
  return (
    <Chip
      icon={<VisibilityOffIcon />}
      label="Hidden"
      size="small"
      color="warning"
    />
  );
}
