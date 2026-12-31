import { useState } from "react";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { PhotoViewer } from "sosk-ui-lib";
import { photoCount } from "../lib/orderRequests";
import type { OrderPhoto } from "../types";

export default function OrderPhotos(props: {
  name: string;
  photos: OrderPhoto[];
}) {
  const { name, photos: all } = props;
  const [shown, setShown] = useState(0);
  const [open, setOpen] = useState(false);

  const photos = all.flatMap(({ url, ...photo }) =>
    url ? { ...photo, url } : []
  );
  const missing = all.length - photos.length;

  if (all.length === 0) return null;

  const unitName = (photo?: { unit?: number }) =>
    photo?.unit ? `${name} #${photo.unit}` : name;

  return (
    <>
      <Stack
        direction="row"
        useFlexGap
        spacing={1}
        sx={{ flexWrap: "wrap", mt: 0.5, mb: 1 }}
      >
        {photos.map((photo, i) => (
          <ButtonBase
            key={photo.id}
            aria-label={`Open ${unitName(photo)}, photo ${i + 1} of ${photos.length}`}
            onClick={() => {
              setShown(i);
              setOpen(true);
            }}
            sx={{
              flexDirection: "column",
              borderRadius: 1,
              "&.Mui-focusVisible": {
                outline: "2px solid",
                outlineColor: "primary.main",
              },
            }}
          >
            <Box
              component="img"
              src={photo.url}
              alt=""
              loading="lazy"
              sx={{
                width: 72,
                height: 72,
                objectFit: "cover",
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
              }}
            />
            {photo.unit && (
              <Typography variant="caption" color="text.secondary">
                #{photo.unit}
              </Typography>
            )}
          </ButtonBase>
        ))}
      </Stack>
      {missing > 0 && (
        <Typography variant="body2" sx={{ mb: 1, color: "warning.dark" }}>
          {photoCount(missing)} couldn't be shown here. Check the email.
        </Typography>
      )}
      <PhotoViewer
        open={open && photos.length > 0}
        photos={photos.map((photo) => photo.url)}
        index={shown}
        name={unitName(photos[shown])}
        onIndexChange={setShown}
        onClose={() => setOpen(false)}
        background="#2B211C"
      />
    </>
  );
}
