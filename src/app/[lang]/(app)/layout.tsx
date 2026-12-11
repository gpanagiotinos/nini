import { BottomNav } from "@/components/bottom-nav";
import { SignedIn } from "@/components/signed-in";

export default function AppLayout({ children }: LayoutProps<"/[lang]">) {
  return (
    <>
      <main className="mx-auto max-w-lg px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+6rem)]">
        <SignedIn>{children}</SignedIn>
      </main>
      <BottomNav />
    </>
  );
}
