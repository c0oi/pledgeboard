import { useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { parseEther, formatEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ACCENT = "#fde68a";

const ABI = [
  { name: "make", type: "function", stateMutability: "payable", inputs: [{ name: "commitment", type: "string" }, { name: "category", type: "string" }, { name: "durationDays", type: "uint256" }, { name: "validator", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "fulfill", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "slash", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getPledge", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "creator", type: "address" }, { name: "commitment", type: "string" }, { name: "category", type: "string" }, { name: "stake", type: "uint256" }, { name: "deadline", type: "uint256" }, { name: "fulfilled", type: "bool" }, { name: "slashed", type: "bool" }, { name: "validator", type: "address" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getMyPledges", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256[]" }] },
  { name: "getValidating", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256[]" }] },
  { name: "totalPledges", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: "100vh", background: "#080b14", color: "#e2e8f0", fontFamily: "Inter,sans-serif", padding: "24px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 },
  title: { fontSize: 24, fontWeight: 700, color: ACCENT },
  tabs: { display: "flex", gap: 8, marginBottom: 24 },
  tab: (a: boolean) => ({ padding: "8px 20px", borderRadius: 8, border: "none", cursor: "pointer", background: a ? ACCENT : "#1e2533", color: a ? "#000" : "#94a3b8", fontWeight: 600 }),
  card: { background: "#111827", borderRadius: 12, padding: 20, marginBottom: 16, border: "1px solid #1e2533" },
  label: { display: "block", fontSize: 13, color: "#94a3b8", marginBottom: 6 },
  input: { width: "100%", background: "#1e2533", border: "1px solid #374151", borderRadius: 8, padding: "10px 14px", color: "#e2e8f0", fontSize: 14, boxSizing: "border-box" as const, marginBottom: 14 },
  btn: { background: ACCENT, color: "#000", border: "none", borderRadius: 8, padding: "10px 20px", fontWeight: 700, cursor: "pointer", fontSize: 14, marginRight: 8 },
};

function PledgeCard({ id, validatorView }: { id: bigint; validatorView?: boolean }) {
  const { data } = useReadContract({ address: ADDR, abi: ABI, functionName: "getPledge", args: [id] });
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading } = useWaitForTransactionReceipt({ hash });
  if (!data) return null;
  const [creator, commitment, category, stake, deadline, fulfilled, slashed, validator] = data as [string, string, string, bigint, bigint, boolean, boolean, string, bigint];
  const expired = Date.now() / 1000 > Number(deadline);
  const status = fulfilled ? "Fulfilled" : slashed ? "Slashed" : expired ? "Expired" : "Active";
  const statusColor = fulfilled ? "#4ade80" : slashed ? "#fb7185" : expired ? "#f59e0b" : ACCENT;
  return (
    <div style={s.card}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontWeight: 700 }}>{commitment}</span>
        <span style={{ fontSize: 12, color: statusColor }}>{status}</span>
      </div>
      <div style={{ display: "flex", gap: 16, fontSize: 13, color: "#64748b", marginBottom: 8 }}>
        <span>{category}</span>
        <span>Stake: {formatEther(stake)} ETH</span>
        <span>Deadline: {new Date(Number(deadline) * 1000).toLocaleDateString()}</span>
      </div>
      {validatorView && !fulfilled && !slashed && (
        <div style={{ display: "flex", gap: 8 }}>
          {!expired && <button style={{ ...s.btn, background: "#4ade80", opacity: isPending || isLoading ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "fulfill", args: [id] })} disabled={isPending || isLoading}>Mark Fulfilled</button>}
          {expired && <button style={{ ...s.btn, background: "#fb7185", opacity: isPending || isLoading ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "slash", args: [id] })} disabled={isPending || isLoading}>Slash</button>}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const { isConnected } = useAccount();
  const [tab, setTab] = useState<"mine" | "validating" | "pledge">("mine");
  const [form, setForm] = useState({ commitment: "", category: "Health", days: "30", stake: "0.01", validator: "" });
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: confirming } = useWaitForTransactionReceipt({ hash });
  const { data: myPledges } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyPledges" });
  const { data: validating } = useReadContract({ address: ADDR, abi: ABI, functionName: "getValidating" });
  const { data: total } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalPledges" });

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div><div style={s.title}>🤞 PledgeBoard</div><div style={{ fontSize: 13, color: "#64748b" }}>Stake-backed commitments • {total?.toString() ?? 0} pledges</div></div>
        <ConnectButton />
      </div>
      {!isConnected ? <div style={{ textAlign: "center", padding: 60, color: "#64748b" }}>Connect wallet to make or validate pledges</div> : (
        <>
          <div style={s.tabs}>
            <button style={s.tab(tab === "mine")} onClick={() => setTab("mine")}>My Pledges ({(myPledges as bigint[])?.length ?? 0})</button>
            <button style={s.tab(tab === "validating")} onClick={() => setTab("validating")}>Validating ({(validating as bigint[])?.length ?? 0})</button>
            <button style={s.tab(tab === "pledge")} onClick={() => setTab("pledge")}>Make Pledge</button>
          </div>
          {tab === "mine" && <div>{(myPledges as bigint[])?.length ? (myPledges as bigint[]).map(id => <PledgeCard key={id.toString()} id={id} />) : <div style={{ color: "#64748b", padding: 20 }}>No pledges yet</div>}</div>}
          {tab === "validating" && <div>{(validating as bigint[])?.length ? (validating as bigint[]).map(id => <PledgeCard key={id.toString()} id={id} validatorView />) : <div style={{ color: "#64748b", padding: 20 }}>No pledges to validate</div>}</div>}
          {tab === "pledge" && (
            <div style={s.card}>
              <label style={s.label}>Commitment</label>
              <input style={s.input} value={form.commitment} onChange={e => setForm({ ...form, commitment: e.target.value })} placeholder="I will exercise daily for 30 days..." />
              <label style={s.label}>Category</label>
              <select style={s.input} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                {["Health", "Learning", "Work", "Finance", "Social", "Other"].map(c => <option key={c}>{c}</option>)}
              </select>
              <label style={s.label}>Duration (days)</label>
              <input type="number" style={s.input} value={form.days} onChange={e => setForm({ ...form, days: e.target.value })} />
              <label style={s.label}>Stake (ETH) — slashed if you fail</label>
              <input type="number" style={s.input} value={form.stake} onChange={e => setForm({ ...form, stake: e.target.value })} step="0.001" />
              <label style={s.label}>Validator Address</label>
              <input style={s.input} value={form.validator} onChange={e => setForm({ ...form, validator: e.target.value })} placeholder="0x... (who will verify you)" />
              <button style={{ ...s.btn, opacity: (isPending || confirming) ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "make", args: [form.commitment, form.category, BigInt(form.days || "30"), form.validator as `0x${string}`], value: parseEther(form.stake || "0") })} disabled={isPending || confirming}>
                {isPending || confirming ? "Pledging..." : "Make Pledge"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
