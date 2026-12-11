import { notFound } from "next/navigation";

/** Unknown paths below a language render the translated not-found page. */
export default function CatchAll() {
  notFound();
}
