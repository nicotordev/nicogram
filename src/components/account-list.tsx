"use client";

import { useEffect, useState } from "react";
import type { InstagramAccountStatus } from "../../generated/prisma";
import { listInstagramAccountAction } from "@/actions/instagram-account";
import { AccountListItem } from "./account-list-item";

type Account = {
  id: string;
  username: string;
  imageURL: string | null;
  status: InstagramAccountStatus;
  statusReason: string | null;
};

type Props = {
  limit: number;
  offset: number;
  initialAccounts: Account[];
};

export function AccountList({ limit, offset, initialAccounts }: Props) {
  const [accounts, setAccounts] = useState<Account[]>(initialAccounts);

  useEffect(() => {
    let isMounted = true;
    const fetchAccounts = async () => {
      const { accounts } = await listInstagramAccountAction(limit, offset);
      if (isMounted) {
        setAccounts(accounts);
      }
    };

    fetchAccounts();
    const intervalId = setInterval(fetchAccounts, 5000); // fetch every 5 seconds

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, []);


  return (
    <ul className="flex flex-col gap-3">
      {accounts.map((account) => (
        <AccountListItem key={account.id} account={account} />
      ))}
    </ul>
  );
}
