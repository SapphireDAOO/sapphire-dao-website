import Web3Provider from "@/components/Web3Provider";
import Navbar from "@/components/Navigation";
import Footer from "@/components/Footer";
import WalletHint from "@/components/wallet-hint/WalletHint";
import SignInGate from "@/components/SignInGate";
import InvoicePrefetch from "@/components/InvoicePrefetch";
import { Toaster } from "sonner";

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Web3Provider>
      <InvoicePrefetch />
      {/* Leaves room for the strip at the right edge. */}
      <div className="flex min-h-screen flex-col min-[560px]:pr-[clamp(24px,5vw,64px)]">
        <Navbar />
        <div className="flex-1">
          <SignInGate>{children}</SignInGate>
        </div>
        <Footer />
      </div>
      {/* Blocky peeks in from the right edge, as in the redesign. */}
      <div
        aria-hidden="true"
        className="fixed inset-y-0 right-0 z-50 hidden w-[clamp(24px,5vw,64px)] min-[560px]:block"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/blocky-peek.jpg"
          alt=""
          className="h-full w-full object-cover object-center"
        />
      </div>
      <WalletHint />
      <Toaster position="bottom-right" richColors />
    </Web3Provider>
  );
}
