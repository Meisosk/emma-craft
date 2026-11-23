import { useState } from "react";
import { IconButton, Menu, MenuItem } from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { TitledDialog } from "sosk-ui-lib";
import { useAuth } from "../hooks/useAuth";
import ChangePasswordForm from "./ChangePasswordForm";

export default function AccountMenu() {
  const { signOut } = useAuth();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);

  return (
    <>
      <IconButton
        aria-label="Account options"
        title="Account options"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        size="small"
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        <MoreVertIcon />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <MenuItem
          onClick={() => {
            setAnchor(null);
            setPasswordOpen(true);
          }}
        >
          Change password
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            signOut();
          }}
        >
          Sign out
        </MenuItem>
      </Menu>
      <TitledDialog
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        title="Change password"
        maxWidth="xs"
      >
        <ChangePasswordForm onClose={() => setPasswordOpen(false)} />
      </TitledDialog>
    </>
  );
}
