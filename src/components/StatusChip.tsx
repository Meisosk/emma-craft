import { useState } from "react";
import { Box, Chip, Menu, MenuItem } from "@mui/material";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import { ORDER_STATUSES, statusOption } from "../lib/orderRequests";
import { OrderStatus } from "../types";

interface StatusChipProps {
  status: OrderStatus;
  onChange: (status: OrderStatus) => void;
}

export default function StatusChip(props: StatusChipProps) {
  const { status, onChange } = props;
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const current = statusOption(status);

  return (
    <>
      <Chip
        color={current.color}
        aria-label={`Status: ${current.label}. Change status`}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={(e) => setAnchor(e.currentTarget)}
        label={
          <Box component="span" sx={{ display: "inline-flex", alignItems: "center" }}>
            {current.label}
            <ArrowDropDownIcon fontSize="small" sx={{ mr: -0.75 }} />
          </Box>
        }
        sx={{ fontWeight: 600 }}
      />
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {ORDER_STATUSES.map((option) => (
          <MenuItem
            key={option.value}
            selected={option.value === status}
            onClick={() => {
              setAnchor(null);
              if (option.value !== status) onChange(option.value);
            }}
          >
            <Box
              aria-hidden
              sx={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                bgcolor:
                  option.color === "default" ? "grey.400" : `${option.color}.main`,
                mr: 1.5,
              }}
            />
            {option.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
