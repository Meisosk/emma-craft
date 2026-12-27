import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";

// The test browser can take a second or more to prepare each photo.
configure({ asyncUtilTimeout: 8000 });
