import type { ContactFormData } from "sosk-ui-lib";
import { supabase } from "./supabase";

// Saving the message is what triggers the email to the owner.
async function saveMessage(message: ContactFormData) {
  const { error } = await supabase.from("contact_messages").insert(message);
  if (error) throw error;
}

// Photos aren't stored, so they go straight to the function that sends the email.
async function emailMessageWithPhotos(message: ContactFormData, photos: Blob[]) {
  const form = new FormData();
  form.append("name", message.name);
  form.append("email", message.email);
  form.append("subject", message.subject);
  form.append("message", message.message);
  for (const photo of photos) form.append("photos", photo);

  const { error } = await supabase.functions.invoke("notify-owner", {
    body: form,
  });
  if (error) throw error;
}

export async function sendContactMessage(
  data: ContactFormData,
  photos: Blob[] = []
) {
  const message = {
    name: data.name.trim(),
    email: data.email.trim(),
    subject: data.subject.trim(),
    message: data.message.trim(),
  };

  if (photos.length > 0) {
    await emailMessageWithPhotos(message, photos);
  } else {
    await saveMessage(message);
  }
}
