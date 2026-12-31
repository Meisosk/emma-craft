import type { ContactFormData } from "sosk-ui-lib";
import type { OrderPhotoTarget } from "../types";
import { addOrderCopies } from "./orderPhotos";
import { supabase } from "./supabase";

// Saving the message is what triggers the email to the owner.
async function saveMessage(message: ContactFormData) {
  const { error } = await supabase.from("contact_messages").insert(message);
  if (error) throw error;
}

// Photos go straight to the function that sends the email. Only an order's
// photos are kept, as small copies.
async function emailMessageWithPhotos(
  message: ContactFormData,
  photos: Blob[],
  target?: OrderPhotoTarget
) {
  const form = new FormData();
  form.append("name", message.name);
  form.append("email", message.email);
  form.append("subject", message.subject);
  form.append("message", message.message);
  for (const photo of photos) form.append("photos", photo);
  if (target) await addOrderCopies(form, photos, target);

  const { error } = await supabase.functions.invoke("notify-owner", {
    body: form,
  });
  if (error) throw error;
}

export async function sendContactMessage(
  data: ContactFormData,
  photos: Blob[] = [],
  target?: OrderPhotoTarget
) {
  const message = {
    name: data.name.trim(),
    email: data.email.trim(),
    subject: data.subject.trim(),
    message: data.message.trim(),
  };

  if (photos.length > 0) {
    await emailMessageWithPhotos(message, photos, target);
  } else {
    await saveMessage(message);
  }
}
