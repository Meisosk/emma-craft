import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ContactSection from "../../components/ContactForm";
import { testPhoto } from "../testPhoto";

const { insert, invoke } = vi.hoisted(() => ({
  insert: vi.fn(),
  invoke: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: () => Promise.resolve({ data: { session: { user: {} } } }),
    },
    from: () => ({ insert }),
    functions: { invoke },
  }),
}));

const LIMIT = "You can add up to 4 photos. Remove one to add another.";

const photoInput = () => screen.getByLabelText("Choose photos to send");
const attached = () =>
  screen
    .queryAllByRole("button", { name: /^Remove / })
    .map((button) => button.getAttribute("aria-label"));

async function fillIn() {
  await userEvent.type(screen.getByLabelText(/^Name/), "Dana");
  await userEvent.type(screen.getByLabelText(/^Email Address/), "d@example.com");
  await userEvent.click(screen.getByRole("combobox", { name: /Subject/ }));
  await userEvent.click(screen.getByRole("option", { name: "Custom order" }));
  await userEvent.type(screen.getByLabelText(/^Your message/), "Like this?");
}

async function addPhotos(...names: string[]) {
  await userEvent.upload(
    photoInput(),
    await Promise.all(names.map((name) => testPhoto(name)))
  );
}

const send = () =>
  userEvent.click(screen.getByRole("button", { name: "Send message" }));

beforeEach(() => {
  insert.mockReset().mockResolvedValue({ error: null });
  invoke.mockReset().mockResolvedValue({ data: {}, error: null });
});

afterEach(() => vi.useRealTimers());

describe("contact form photos", () => {
  it("hides the sent message after 10 seconds", async () => {
    render(<ContactSection />);
    await fillIn();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    screen.getByRole("button", { name: "Send message" }).click();
    await screen.findByText("Your message has been sent!");

    await vi.advanceTimersByTimeAsync(8_000);
    expect(screen.getByText("Your message has been sent!")).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(3_000);
    await waitFor(() =>
      expect(
        screen.queryByText("Your message has been sent!")
      ).not.toBeInTheDocument()
    );
  });

  it("sends a message without photos the same way as before", async () => {
    render(<ContactSection />);
    await fillIn();
    await send();

    expect(
      await screen.findByText("Your message has been sent!")
    ).toBeInTheDocument();
    expect(insert).toHaveBeenCalledWith({
      name: "Dana",
      email: "d@example.com",
      subject: "Custom order",
      message: "Like this?",
    });
    expect(invoke).not.toHaveBeenCalled();
  });

  it("sends photos with the message and clears the form", async () => {
    render(<ContactSection />);
    await fillIn();
    await addPhotos("a.png", "b.png");
    await waitFor(() => expect(attached()).toEqual(["Remove a.png", "Remove b.png"]));
    await send();

    expect(
      await screen.findByText("Your message has been sent!")
    ).toBeInTheDocument();
    expect(insert).not.toHaveBeenCalled();
    const [name, { body }] = invoke.mock.calls[0];
    expect(name).toBe("notify-owner");
    expect(body.get("name")).toBe("Dana");
    expect(body.get("message")).toBe("Like this?");
    expect(body.getAll("photos").map((photo: File) => photo.type)).toEqual([
      "image/jpeg",
      "image/jpeg",
    ]);
    expect(attached()).toEqual([]);
  });

  it("keeps the message and photos when sending fails", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("down") });
    render(<ContactSection />);
    await fillIn();
    await addPhotos("a.png");
    await waitFor(() => expect(attached()).toHaveLength(1));
    await send();

    expect(
      await screen.findByText(/or send it without the photos/)
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Your message/)).toHaveValue("Like this?");
    expect(attached()).toHaveLength(1);
  });

  it("adds a pasted photo", async () => {
    render(<ContactSection />);
    const clipboardData = new DataTransfer();
    clipboardData.items.add(await testPhoto("pasted.png"));

    screen.getByLabelText(/^Your message/).dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      })
    );

    expect(
      await screen.findByRole("button", { name: "Remove pasted.png" })
    ).toBeInTheDocument();
  });

  it("mentions the limit only when someone goes over it", async () => {
    render(<ContactSection />);
    await addPhotos("1.png", "2.png", "3.png", "4.png");
    await waitFor(() => expect(attached()).toHaveLength(4));
    expect(screen.queryByText(LIMIT)).not.toBeInTheDocument();

    await userEvent.click(screen.getByLabelText("Photos"));
    expect(screen.getByText(LIMIT)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Remove 2.png" }));
    expect(screen.queryByText(LIMIT)).not.toBeInTheDocument();
    expect(attached()).toHaveLength(3);
  });

  it("explains a file that can't be used", async () => {
    render(<ContactSection />);
    await userEvent.setup({ applyAccept: false }).upload(
      photoInput(),
      new File(["notes"], "notes.pdf", { type: "application/pdf" })
    );

    expect(
      await screen.findByText(/notes.pdf can't be added/)
    ).toBeInTheDocument();
    expect(attached()).toEqual([]);
  });
});
