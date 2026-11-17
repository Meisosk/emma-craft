import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

export function useScrollToHash() {
  const { hash, key } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === "POP") return;
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (!target) return;
    const scroll = () => target.scrollIntoView({ behavior: "smooth" });
    scroll();
    const imagesAbove = Array.from(document.images).filter(
      (img) =>
        !img.complete &&
        img.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    imagesAbove.forEach((img) =>
      img.addEventListener("load", scroll, { once: true })
    );
    return () =>
      imagesAbove.forEach((img) => img.removeEventListener("load", scroll));
  }, [hash, key, navigationType]);
}
