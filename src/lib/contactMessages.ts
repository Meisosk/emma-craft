import type { ContactFormData } from "sosk-ui-lib";
import { supabase } from "./supabase";

export async function sendContactMessage(data: ContactFormData) {
  const { error } = await supabase.from("contact_messages").insert({
    name: data.name.trim(),
    email: data.email.trim(),
    subject: data.subject.trim(),
    message: data.message.trim(),
  });
  if (error) throw error;
}
