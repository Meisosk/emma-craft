import { useRef, useState } from "react";
import { savePhotoOrder } from "../lib/products";
import type { Product } from "../types";
import { updateCachedProduct } from "./useProducts";

export type PhotoOrderStatus =
  | "idle"
  | "saving"
  | "saved"
  | "restored"
  | "failed";

export function usePhotoOrder(product: Product) {
  const [order, setOrder] = useState<string[] | null>(null);
  const [status, setStatus] = useState<PhotoOrderStatus>("idle");
  const photos = order ?? product.photos.items;
  const undoTo = useRef<string[]>([]);
  const lastSaved = useRef<string[] | null>(null);
  const latest = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const save = (next: string[], done: PhotoOrderStatus) => {
    const turn = ++latest.current;
    const original = product.photos.items;
    setOrder(next);
    setStatus("saving");
    // One at a time, so quick moves can't be saved out of order.
    queue.current = queue.current.then(async () => {
      try {
        updateCachedProduct(await savePhotoOrder(product.id, next));
        lastSaved.current = next;
        if (turn === latest.current) setStatus(done);
      } catch (err) {
        console.error("Failed to save the photo order:", err);
        if (turn !== latest.current) return;
        setOrder(lastSaved.current ?? original);
        setStatus("failed");
      }
    });
  };

  const reorder = (from: number, to: number) => {
    if (status !== "saving") undoTo.current = photos;
    const next = [...photos];
    next.splice(to, 0, ...next.splice(from, 1));
    save(next, "saved");
  };

  const undo = () => save(undoTo.current, "restored");

  return { photos, status, reorder, undo };
}
