import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { User } from "@supabase/supabase-js";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import ProductReviews from "../../components/ProductReviews";
import { testPhoto } from "../testPhoto";

const PREFIX = "https://example.supabase.co/storage/";

const { list, byProduct, insert, single, remove, upload, removeFiles } =
  vi.hoisted(() => {
    const list = vi.fn();
    const single = vi.fn();
    return {
      list,
      single,
      byProduct: vi.fn(() => ({ order: list })),
      insert: vi.fn(() => ({ select: () => ({ single }) })),
      remove: vi.fn(),
      upload: vi.fn(),
      removeFiles: vi.fn(),
    };
  });

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({ eq: byProduct }),
      insert,
      delete: () => ({ eq: remove }),
    }),
    storage: {
      from: () => ({
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://example.supabase.co/storage/${path}` },
        }),
        upload,
        remove: removeFiles,
      }),
    },
  }),
}));

const row = (overrides: Record<string, unknown> = {}) => ({
  id: "r1",
  name: "Dana",
  quote: "My sister loved it",
  image: null,
  ...overrides,
});

const admin = { email: "emma@example.com" } as User;

function renderReviews(user: User | null = null) {
  const auth: AuthContextValue = {
    session: null,
    user,
    loading: false,
    effectiveSession: null,
    effectiveUser: user,
    viewAsAnonymous: false,
    setViewAsAnonymous: vi.fn(),
    signIn: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue(undefined),
  };
  return render(
    <AuthContext.Provider value={auth}>
      <ProductReviews productId="p1" />
    </AuthContext.Provider>
  );
}

const openForm = async () =>
  userEvent.click(await screen.findByRole("button", { name: "Add review" }));

const save = () =>
  userEvent.click(screen.getByRole("button", { name: "Save review" }));

const choosePhoto = async () => {
  await userEvent.upload(
    screen.getByLabelText("Choose photos to send"),
    await testPhoto()
  );
  await screen.findByRole("img", { name: "photo.png" });
};

beforeEach(() => {
  vi.clearAllMocks();
  list.mockResolvedValue({ data: [], error: null });
  remove.mockResolvedValue({ error: null });
  upload.mockResolvedValue({ error: null });
  removeFiles.mockResolvedValue({ error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("ProductReviews", () => {
  it("shows visitors the product's reviews, without any controls", async () => {
    list.mockResolvedValue({
      data: [row(), row({ id: "r2", name: null, quote: "Great gift" })],
      error: null,
    });
    renderReviews();

    const [named, anonymous] = await screen.findAllByRole("listitem");
    expect(byProduct).toHaveBeenCalledWith("product_id", "p1");
    expect(within(named).getByText("My sister loved it")).toBeInTheDocument();
    expect(within(named).getByText("Dana")).toBeInTheDocument();
    expect(within(named).getByText("D")).toBeInTheDocument();
    expect(within(anonymous).getByText("Anonymous")).toBeInTheDocument();
    expect(within(anonymous).queryByText("A")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it.each([
    ["there are none", { data: [], error: null }],
    ["they can't load", { data: null, error: { code: "PGRST205" } }],
  ])("stays hidden from visitors when %s", async (_, result) => {
    list.mockResolvedValue(result);
    const { container } = renderReviews();

    await waitFor(() => expect(list).toHaveBeenCalled());
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });

  it("tells the owner when reviews can't load", async () => {
    list.mockResolvedValue({ data: null, error: { code: "PGRST205" } });
    renderReviews(admin);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Reviews couldn't be loaded."
    );
    expect(screen.queryByText(/No reviews yet/)).not.toBeInTheDocument();
  });

  it("opens a review's photo", async () => {
    list.mockResolvedValue({
      data: [row({ image: `${PREFIX}products/a.jpg` })],
      error: null,
    });
    renderReviews();

    await userEvent.click(
      await screen.findByRole("button", { name: "Open photo, review by Dana" })
    );

    expect(
      await screen.findByRole("img", { name: "Review by Dana" })
    ).toHaveAttribute("src", `${PREFIX}products/a.jpg`);
  });

  it("lets the owner add a review with a name and photo", async () => {
    single.mockResolvedValue({ data: row(), error: null });
    renderReviews(admin);
    expect(await screen.findByText(/No reviews yet/)).toBeInTheDocument();

    await openForm();
    await userEvent.type(screen.getByLabelText(/^Name/), " Dana ");
    await userEvent.type(screen.getByLabelText(/^Quote/), "My sister loved it");
    await choosePhoto();
    await save();

    expect(await screen.findByText("My sister loved it")).toBeInTheDocument();
    const [path] = upload.mock.calls[0];
    expect(insert).toHaveBeenCalledWith({
      product_id: "p1",
      name: "Dana",
      quote: "My sister loved it",
      image: `${PREFIX}${path}`,
    });
    expect(screen.queryByText(/No reviews yet/)).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
  });

  it("saves a review with only a quote as anonymous", async () => {
    single.mockResolvedValue({ data: row({ name: null }), error: null });
    renderReviews(admin);

    await openForm();
    await userEvent.type(screen.getByLabelText(/^Name/), "  ");
    await userEvent.type(screen.getByLabelText(/^Quote/), "My sister loved it");
    await save();

    expect(await screen.findByText("Anonymous")).toBeInTheDocument();
    expect(insert).toHaveBeenCalledWith({
      product_id: "p1",
      name: null,
      quote: "My sister loved it",
      image: null,
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it("asks for a quote", async () => {
    renderReviews(admin);

    await openForm();
    await userEvent.type(screen.getByLabelText(/^Quote/), "  ");
    await save();

    expect(screen.getByText("Quote is required.")).toBeInTheDocument();
    expect(insert).not.toHaveBeenCalled();
  });

  it("keeps the form open and deletes the uploaded photo when saving fails", async () => {
    single.mockResolvedValue({ data: null, error: { code: "42501" } });
    renderReviews(admin);

    await openForm();
    await userEvent.type(screen.getByLabelText(/^Quote/), "Great gift");
    await choosePhoto();
    await save();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "the review couldn't be saved"
    );
    expect(screen.getByLabelText(/^Quote/)).toHaveValue("Great gift");
    expect(removeFiles).toHaveBeenCalledWith([upload.mock.calls[0][0]]);
  });

  it("removes a review and its photo once the owner confirms", async () => {
    list.mockResolvedValue({
      data: [row({ image: `${PREFIX}products/a.jpg` })],
      error: null,
    });
    renderReviews(admin);

    await userEvent.click(
      await screen.findByRole("button", { name: "Remove review by Dana" })
    );
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(
      await screen.findByRole("button", { name: "Remove" })
    );

    await waitFor(() =>
      expect(screen.queryByText("My sister loved it")).not.toBeInTheDocument()
    );
    expect(remove).toHaveBeenCalledWith("id", "r1");
    await waitFor(() =>
      expect(removeFiles).toHaveBeenCalledWith(["products/a.jpg"])
    );
  });

  it("keeps the review and its photo when it can't be removed", async () => {
    list.mockResolvedValue({
      data: [row({ image: `${PREFIX}products/a.jpg` })],
      error: null,
    });
    remove.mockResolvedValue({ error: { code: "42501" } });
    renderReviews(admin);

    await userEvent.click(
      await screen.findByRole("button", { name: "Remove review by Dana" })
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Remove" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "the review couldn't be removed"
    );
    expect(screen.getByText("My sister loved it")).toBeInTheDocument();
    expect(removeFiles).not.toHaveBeenCalled();
  });
});
