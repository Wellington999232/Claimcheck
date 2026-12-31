import { redirect } from "next/navigation";

// ClaimCheck now lives at the home page; keep the old address working.
export default function ClaimCheckRedirect() {
  redirect("/");
}
