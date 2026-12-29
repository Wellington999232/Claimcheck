"use client";

import { useState } from "react";
import { LogOut, User, AlertTriangle } from "lucide-react";
import { useWallet } from "@/lib/genlayer/wallet";
import { error, userRejected } from "@/lib/utils/toast";
import { AddressDisplay } from "./AddressDisplay";
import { Button } from "./ui/button";

const METAMASK_INSTALL_URL = "https://metamask.io/download/";

/** Wallet button for ClaimCheck: connect, switch account, disconnect. */
export function ClaimCheckWallet() {
  const {
    address,
    isConnected,
    isMetaMaskInstalled,
    isOnCorrectNetwork,
    isLoading,
    connectWallet,
    disconnectWallet,
    switchWalletAccount,
  } = useWallet();
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, failure: string) => {
    try {
      setBusy(true);
      await fn();
    } catch (err: any) {
      if (err?.message?.includes("rejected")) userRejected("Request cancelled");
      else error(failure, { description: err?.message || "Check MetaMask and try again." });
    } finally {
      setBusy(false);
    }
  };

  if (!isMetaMaskInstalled) {
    return (
      <Button asChild variant="outline">
        <a href={METAMASK_INSTALL_URL} target="_blank" rel="noopener noreferrer">
          Install MetaMask
        </a>
      </Button>
    );
  }

  if (!isConnected) {
    return (
      <Button variant="gradient" disabled={isLoading || busy} onClick={() => run(connectWallet, "Could not connect wallet")}>
        <User className="w-4 h-4 mr-2" />
        Connect Wallet
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {!isOnCorrectNetwork && (
        <span className="hidden md:flex items-center gap-1 text-xs text-yellow-500">
          <AlertTriangle className="w-3.5 h-3.5" /> Wrong network
        </span>
      )}
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        title="Switch account"
        onClick={() => run(switchWalletAccount, "Could not switch account")}
      >
        <AddressDisplay address={address} showCopy={false} />
      </Button>
      <Button variant="ghost" size="sm" title="Disconnect" onClick={disconnectWallet}>
        <LogOut className="w-4 h-4" />
      </Button>
    </div>
  );
}
