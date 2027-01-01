import { startTransition, useEffect, useState, type ReactNode } from "react";
import {
  Link as RouterLink,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  Alert,
  Button,
  CircularProgress,
  Container,
  Step,
  StepLabel,
  Stepper,
  Typography,
} from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import { StatusPanel } from "sosk-ui-lib";
import OrderRequestForm from "../components/OrderRequestForm";
import PersonalizeItems from "../components/PersonalizeItems";
import { useCart } from "../hooks/useCart";
import { useTrackPageView } from "../hooks/useTrackPageView";
import { PRODUCTS_SECTION_ID } from "../lib/constants";
import {
  EMPTY_DRAFT,
  requestProblem,
  sendOrderEmail,
  unitRequests,
} from "../lib/orderRequests";
import { SubmittedOrderRequest } from "../types";

type SentSummary = {
  name: string;
  email: string;
  missingCount: number;
};

const STEPS = ["Personalize", "Place order"];

function OrderSteps(props: { active: number }) {
  const { active } = props;
  return (
    <Stepper
      activeStep={active}
      aria-label="Order steps"
      sx={{ maxWidth: 420, mx: "auto", mb: { xs: 3, md: 4 } }}
    >
      {STEPS.map((label, i) => (
        <Step key={label} aria-current={i === active ? "step" : undefined}>
          <StepLabel>{label}</StepLabel>
        </Step>
      ))}
    </Stepper>
  );
}

function ShopLink(props: { children: ReactNode }) {
  const { children } = props;
  return (
    <Button
      component={RouterLink}
      to={`/#${PRODUCTS_SECTION_ID}`}
      variant="contained"
      size="large"
    >
      {children}
    </Button>
  );
}

function SendingPhotos() {
  return (
    <StatusPanel
      icon={<CircularProgress size={28} aria-hidden />}
      title="Sending your order"
      titleComponent="h1"
      titleVariant="h3"
      iconBackground="background.tint"
    >
      <Typography role="status" color="text.secondary">
        Your order is being placed. Please keep this page open until it's done.
      </Typography>
    </StatusPanel>
  );
}

function OrderSent(props: { sent: SentSummary }) {
  const { sent } = props;
  const { name, email, missingCount } = sent;
  return (
    <StatusPanel
      icon={<CheckIcon sx={{ fontSize: 32 }} />}
      title={`Thanks, ${name}!`}
      titleComponent="h1"
      titleVariant="h3"
      iconBackground="background.tint"
      actions={<ShopLink>Continue shopping</ShopLink>}
    >
      <Typography color="text.secondary">
        Your order request is on its way to Emma. She'll be in touch at{" "}
        <strong>{email}</strong> to arrange payment and pickup.
      </Typography>
      {missingCount > 0 && (
        <Typography color="text.secondary">
          {missingCount === 1
            ? "One item is no longer available, so it wasn't included."
            : `${missingCount} items are no longer available, so they weren't included.`}
        </Typography>
      )}
    </StatusPanel>
  );
}

export default function Order() {
  useTrackPageView("/order");
  const { step } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { items, clear, refresh, draft, setDraft, notice, setNotice } =
    useCart();
  const [personalized, setPersonalized] = useState(false);
  const [uploading, setUploading] = useState(false);
  const sent = (location.state as { sent?: SentSummary } | null)?.sent;
  const needsWork = items.some((item) =>
    unitRequests(item, draft).some((request) => requestProblem(item, request)),
  );

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleContinue() {
    setPersonalized(true);
    navigate("/order/details");
  }

  async function sendEmail(order: SubmittedOrderRequest) {
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    const hasPhotos = items.some((item) =>
      unitRequests(item, draft).some(({ photos }) => photos.length > 0),
    );
    if (hasPhotos) {
      setUploading(true);
      window.addEventListener("beforeunload", warn);
    }
    const failed = await sendOrderEmail(order, draft);
    window.removeEventListener("beforeunload", warn);
    setUploading(false);
    if (failed.length > 0)
      setNotice(
        `Your order was sent, but your photos for ${failed.join(", ")} weren't. Please send them with the contact form.`,
      );
  }

  function handleSent(order: SubmittedOrderRequest) {
    const summary: SentSummary = {
      name: draft.customer.name.trim(),
      email: draft.customer.email.trim(),
      missingCount: items.length - order.items.length,
    };
    void sendEmail(order);
    Object.values(draft.requests)
      .flat()
      .forEach((request) =>
        request.photos.forEach((photo) => URL.revokeObjectURL(photo.url)),
      );
    navigate("/order/sent", { replace: true, state: { sent: summary } });
    // Emptied together with the page change, so the empty cart never flashes.
    startTransition(() => {
      clear();
      setDraft(EMPTY_DRAFT);
    });
  }

  function handleUnavailable() {
    setNotice(
      "The items in your cart are no longer available, so your request wasn't sent.",
    );
    void refresh();
  }

  function renderStep() {
    if (step === "sent" && sent)
      return uploading ? <SendingPhotos /> : <OrderSent sent={sent} />;
    if (items.length === 0)
      return (
        <StatusPanel
          icon={<ShoppingCartOutlinedIcon sx={{ fontSize: 30 }} />}
          title="Your cart is empty"
          titleComponent="h1"
          titleVariant="h3"
          iconBackground="background.tint"
          actions={<ShopLink>Browse products</ShopLink>}
        >
          <Typography color="text.secondary">
            Add something you love from the shop.
          </Typography>
        </StatusPanel>
      );
    if (step !== "details")
      return (
        <>
          <OrderSteps active={0} />
          <PersonalizeItems onContinue={handleContinue} />
        </>
      );
    // Photos and descriptions are lost on a page reload.
    if (!personalized || needsWork) return <Navigate to="/order" replace />;
    return (
      <>
        <OrderSteps active={1} />
        <OrderRequestForm
          onSent={handleSent}
          onUnavailable={handleUnavailable}
        />
      </>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, md: 5 } }}>
      {notice && (
        <Alert
          severity="warning"
          onClose={() => setNotice(null)}
          sx={{ mb: 3 }}
        >
          {notice}
        </Alert>
      )}
      {renderStep()}
    </Container>
  );
}
