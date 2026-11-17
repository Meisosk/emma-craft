import { createTheme } from "@mui/material/styles";
import { palette } from "./palette";

type FooterColors = {
  background: string;
  heading: string;
  text: string;
  divider: string;
};

declare module "@mui/material/styles" {
  interface TypeBackground {
    tint: string;
    surface: string;
  }
  interface Palette {
    inputBorder: string;
    footer: FooterColors;
  }
  interface PaletteOptions {
    inputBorder?: string;
    footer?: FooterColors;
  }
}

const SERIF = "'Libre Baskerville', Georgia, serif";
const SANS =
  "'Source Sans 3', system-ui, -apple-system, 'Segoe UI', sans-serif";
export const BRAND_FONT = "'Cormorant Garamond', Georgia, serif";

const heading = { fontFamily: SERIF, fontWeight: 700, lineHeight: 1.2 };
const { primary, background, inputBorder } = palette.light.palette;

export const theme = createTheme({
  cssVariables: true,
  colorSchemes: palette,
  shape: { borderRadius: 4 },
  typography: {
    fontFamily: SANS,
    h1: {
      ...heading,
      fontSize: "clamp(1.75rem, 3.8vw, 2.875rem)",
      lineHeight: 1.18,
    },
    h2: { ...heading, fontSize: "clamp(1.625rem, 3.2vw, 2.375rem)" },
    h3: { ...heading, fontSize: "clamp(1.375rem, 2.8vw, 1.875rem)" },
    h4: { ...heading, fontSize: "clamp(1.25rem, 2.2vw, 1.5rem)" },
    h5: { fontSize: "1.375rem", fontWeight: 700, lineHeight: 1.3 },
    h6: { fontSize: "1.125rem", fontWeight: 600, lineHeight: 1.35 },
    body1: { lineHeight: 1.55 },
    button: { fontWeight: 700, letterSpacing: "0.06em" },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: {
          scrollPaddingTop: 88,
          "@media (min-width: 900px)": { scrollPaddingTop: 120 },
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        sizeLarge: { minHeight: 48, paddingInline: 24, fontSize: "0.875rem" },
      },
      variants: [
        {
          props: { variant: "outlined", color: "primary" },
          style: { borderColor: primary.main },
        },
      ],
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { backgroundColor: background.surface },
        notchedOutline: { borderColor: inputBorder },
      },
    },
  },
});
