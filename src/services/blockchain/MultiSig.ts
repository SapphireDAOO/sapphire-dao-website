import { toast } from "sonner";
import { Address, encodeFunctionData, Hex, isAddress, TransactionReceipt } from "viem";
import { MULTISIG_CONTRACT } from "@/constants";
import { fetchGasPrice, getError, getChainById } from "./utils";
import { Multisig } from "@/abis/MultiSig";
import { WagmiClient } from "./types";

export type MultiSigResult = { ok: boolean; receipt?: TransactionReceipt };

export const proposeMultiSigTransaction = async (
  { walletClient, publicClient }: WagmiClient,
  target: Address,
  calldata: Hex,
  chainId: number,
  setIsLoading: (value: string) => void,
): Promise<MultiSigResult> => {
  setIsLoading("proposeTransaction");
  try {
    const gasPrice = await fetchGasPrice(publicClient, chainId);
    const tx = await walletClient?.sendTransaction({
      chain: getChainById(chainId),
      to: MULTISIG_CONTRACT[chainId],
      data: encodeFunctionData({
        abi: Multisig,
        functionName: "proposeTransaction",
        args: [target, calldata],
      }),
      gasPrice,
    });

    if (!tx) {
      toast.error("Transaction failed to initiate");
      return { ok: false };
    }

    const receipt = await publicClient?.waitForTransactionReceipt({ hash: tx });
    if (receipt?.status === "success") {
      toast.success("Transaction proposed successfully");
      return { ok: true, receipt };
    } else {
      toast.error("Failed to propose transaction");
      return { ok: false };
    }
  } catch (error) {
    getError(error);
    return { ok: false };
  } finally {
    setIsLoading("");
  }
};

export const proposeCancelMultiSigTransaction = async (
  clients: WagmiClient,
  txHash: Hex,
  chainId: number,
  setIsLoading: (value: string) => void,
): Promise<{ ok: boolean; receipt?: TransactionReceipt }> =>
  proposeMultiSigTransaction(
    clients,
    MULTISIG_CONTRACT[chainId] as Address,
    encodeFunctionData({
      abi: Multisig,
      functionName: "cancelTransaction",
      args: [txHash],
    }),
    chainId,
    setIsLoading,
  );

export const approveMultiSigTransaction = async (
  { walletClient, publicClient }: WagmiClient,
  txHash: Hex,
  chainId: number,
  setIsLoading: (value: string) => void,
): Promise<MultiSigResult> => {
  setIsLoading(`approve:${txHash}`);
  try {
    const gasPrice = await fetchGasPrice(publicClient, chainId);
    const tx = await walletClient?.sendTransaction({
      chain: getChainById(chainId),
      to: MULTISIG_CONTRACT[chainId],
      data: encodeFunctionData({
        abi: Multisig,
        functionName: "approveTransaction",
        args: [txHash as `0x${string}`],
      }),
      gasPrice,
    });

    if (!tx) {
      toast.error("Transaction failed to initiate");
      return { ok: false };
    }

    const receipt = await publicClient?.waitForTransactionReceipt({ hash: tx });
    if (receipt?.status === "success") {
      toast.success("Transaction approved");
      return { ok: true, receipt };
    } else {
      toast.error("Approval failed");
      return { ok: false };
    }
  } catch (error) {
    getError(error);
    return { ok: false };
  } finally {
    setIsLoading("");
  }
};

export const cancelMultiSigTransaction = async (
  { walletClient, publicClient }: WagmiClient,
  txHash: Hex,
  chainId: number,
  setIsLoading: (value: string) => void,
): Promise<MultiSigResult> => {
  setIsLoading(`cancel:${txHash}`);
  try {
    const gasPrice = await fetchGasPrice(publicClient, chainId);
    const tx = await walletClient?.sendTransaction({
      chain: getChainById(chainId),
      to: MULTISIG_CONTRACT[chainId],
      data: encodeFunctionData({
        abi: Multisig,
        functionName: "cancelTransaction",
        args: [txHash as `0x${string}`],
      }),
      gasPrice,
    });

    if (!tx) {
      toast.error("Transaction failed to initiate");
      return { ok: false };
    }

    const receipt = await publicClient?.waitForTransactionReceipt({ hash: tx });
    if (receipt?.status === "success") {
      toast.success("Transaction canceled");
      return { ok: true, receipt };
    } else {
      toast.error("Cancellation failed");
      return { ok: false };
    }
  } catch (error) {
    getError(error);
    return { ok: false };
  } finally {
    setIsLoading("");
  }
};

export const executeMultiSigTransaction = async (
  { walletClient, publicClient }: WagmiClient,
  txHash: Hex,
  signerAddresses: string[],
  chainId: number,
  setIsLoading: (value: string) => void,
): Promise<MultiSigResult> => {
  setIsLoading(`execute:${txHash}`);
  try {
    const contractAddress = MULTISIG_CONTRACT[chainId];
    const candidates = [
      ...new Set(signerAddresses.map((address) => address.toLowerCase())),
    ].filter((address) => isAddress(address, { strict: false })) as Address[];
    if (candidates.length === 0) {
      toast.error("No multisig signers are available to verify approvals");
      return { ok: false };
    }

    const [threshold, ...checks] = await publicClient.multicall({
      contracts: [
        {
          address: contractAddress,
          abi: Multisig,
          functionName: "getThreshold",
        },
        ...candidates.flatMap((address) => [
          {
            address: contractAddress,
            abi: Multisig,
            functionName: "isSigner",
            args: [address],
          },
          {
            address: contractAddress,
            abi: Multisig,
            functionName: "hasApproved",
            args: [txHash, address],
          },
        ]),
      ],
      allowFailure: false,
    });
    const approvers = candidates
      .filter(
        (_, index) =>
          checks[index * 2] === true && checks[index * 2 + 1] === true,
      )
      .sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1));
    const required = Number(threshold);
    if (approvers.length < required) {
      toast.error(
        `Need ${required} current signer approvals to execute this transaction`,
      );
      return { ok: false };
    }

    const gasPrice = await fetchGasPrice(publicClient, chainId);
    const tx = await walletClient?.sendTransaction({
      chain: getChainById(chainId),
      to: contractAddress,
      data: encodeFunctionData({
        abi: Multisig,
        functionName: "executeTransaction",
        args: [txHash, approvers.slice(0, required)],
      }),
      gasPrice,
    });

    if (!tx) {
      toast.error("Transaction failed to initiate");
      return { ok: false };
    }

    const receipt = await publicClient?.waitForTransactionReceipt({ hash: tx });
    if (receipt?.status === "success") {
      toast.success("Transaction executed successfully");
      return { ok: true, receipt };
    } else {
      toast.error("Execution failed");
      return { ok: false };
    }
  } catch (error) {
    getError(error);
    return { ok: false };
  } finally {
    setIsLoading("");
  }
};
