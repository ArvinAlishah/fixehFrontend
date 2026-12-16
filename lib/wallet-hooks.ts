import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import type { Paged } from "@/lib/types";
import type { LedgerItem, Wallet, Withdrawal } from "@/lib/wallet";

export const LEDGER_PAGE_SIZE = 20;

export const walletKeys = {
  wallet: proxyPath("wallet"),
  ledger: (page: number) => proxyPath(`wallet/ledger?page=${page}&pageSize=${LEDGER_PAGE_SIZE}`),
  withdrawals: proxyPath("wallet/withdrawals"),
};

export function isWalletKey(key: unknown): boolean {
  return typeof key === "string" && key.startsWith(proxyPath("wallet"));
}

export function useWallet() {
  return useSWR<Wallet>(walletKeys.wallet, apiFetcher);
}

export function useLedger(page: number) {
  return useSWR<Paged<LedgerItem>>(walletKeys.ledger(page), apiFetcher);
}

export function useWithdrawals() {
  return useSWR<Withdrawal[]>(walletKeys.withdrawals, apiFetcher);
}
