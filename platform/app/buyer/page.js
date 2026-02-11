"use client";
import { FadeIn } from "@/components/AnimatedSection";
import { motion } from "framer-motion";

const steps = [
  {
    n: "01",
    title: "Install + create wallet",
    tag: "setup",
    blocks: [
      { t: "c", h: "install", v: `npm install -g openclaw
openclaw init
# copy senx-buyer/ folder into skills/
openclaw chat` },
      { t: "p", v: "On first run the agent creates a wallet, saves .env, installs deps. Fund wallet with MON from the faucet." },
    ],
  },
  {
    n: "02",
    title: "Discover sensors",
    tag: "discovery",
    blocks: [
      { t: "p", v: "Say \"list all sensors\" — the agent queries SensorRegistry contract and shows every active listing:" },
      { t: "c", h: "agent output", v: `== Active Sensors (3) ==

#1  0xAB12...9f34
    Location:   Delhi, India
    Types:      temperature, pressure, altitude
    Reading:    0.0005 MON each
    Bundle:     0.001 MON (all data)
    Rating:     4.5/5 (12 reviews)
    Device:     a482cb...467a

#2  0xCD78...3e21
    Location:   Tokyo, Japan
    ...` },
      { t: "p", v: "Say \"show seller 0xAB12...\" for full details with endpoint URL, coordinates, and registration date." },
    ],
  },
  {
    n: "03",
    title: "Buy data (x402 flow)",
    tag: "purchase",
    blocks: [
      { t: "p", v: "\"Buy temperature from 0xAB12...\" or \"Buy bundle from 0xAB12...\"" },
      { t: "l", v: [
        "Agent hits seller endpoint → gets 402 + payment amount in headers",
        "Agent sends MON to seller wallet on Monad",
        "Agent retries with X-PAYMENT: txHash header",
        "Seller verifies tx on-chain, returns device-signed data",
      ]},
      { t: "c", h: "the flow", v: `1. GET /reading/temperature → 402 Payment Required
   X-Payment-Amount: 500000000000000
   X-Payment-Address: 0xab12...9f34

2. agent sends 0.0005 MON → 0xab12...9f34
   tx: 0x7a3f...  confirmed ✓

3. GET /reading/temperature
   X-Payment: 0x7a3f...
   → 200 { temperature: 28.5°C, signature: "hmac..." }` },
    ],
  },
  {
    n: "04",
    title: "Verify authenticity",
    tag: "security",
    blocks: [
      { t: "p", v: "After getting data, the agent automatically verifies the device signature:" },
      { t: "l", v: [
        "Extracts device_id from the response",
        "Looks up deviceKeyHash from SensorRegistry on-chain",
        "Compares them — match = data is from the real device",
        "Mismatch = warning displayed, data may be fabricated",
      ]},
      { t: "c", h: "verification", v: `── Device Signature ──
  Response ID:  a482cb...467a
  On-chain Key: a482cb...467a
  Match:        ✓ VERIFIED

  Data was produced by the registered physical device.` },
    ],
  },
  {
    n: "05",
    title: "Rate the seller",
    tag: "reputation",
    blocks: [
      { t: "p", v: "\"Rate 0xAB12... 5 stars\" — submits on-chain rating to Reputation contract." },
      { t: "l", v: [
        "1-5 stars (stored as 100-500 on-chain for precision)",
        "Linked to your purchase transaction hash",
        "Permanent on Monad blockchain",
        "Visible to all buyers querying the marketplace",
      ]},
    ],
  },
];

const commands = [
  { cmd: "list all sensors", desc: "query on-chain registry" },
  { cmd: "show seller 0x...", desc: "detailed seller info" },
  { cmd: "buy temperature from 0x...", desc: "purchase single reading" },
  { cmd: "buy bundle from 0x...", desc: "purchase all data" },
  { cmd: "rate 0x... 5 stars", desc: "submit on-chain rating" },
  { cmd: "check balance", desc: "wallet MON balance" },
];

export default function BuyerGuide() {
  return (
    <div className="min-h-screen">
      <div className="max-w-3xl mx-auto px-5 py-10">
        {/* Header */}
        <FadeIn>
          <span className="tag bg-neon-blue/10 text-neon-blue border border-neon-blue/20 mb-4 inline-flex">buy data</span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mb-3">Buyer Guide</h1>
          <p className="text-sm text-base-500 leading-relaxed max-w-lg mb-10">
            Discover sensors, pay per reading, verify device signatures — all through
            your AI agent. No accounts, no API keys, just MON and x402.
          </p>
        </FadeIn>

        {/* x402 explainer */}
        <FadeIn delay={0.05}>
          <div className="border-gradient p-6 mb-10">
            <p className="text-[10px] font-mono text-neon-orange uppercase tracking-wider mb-3">protocol</p>
            <h3 className="text-base font-semibold text-white mb-3">What is x402?</h3>
            <p className="text-xs text-base-500 leading-relaxed mb-5">
              HTTP status <span className="font-mono text-neon-coral">402 Payment Required</span> was
              reserved since the 90s for exactly this — machine-to-machine payments.
              x402 uses it: request data, get a price, pay on-chain, get the data.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { n: "01", l: "Request", s: "GET endpoint" },
                { n: "02", l: "Price", s: "402 + headers" },
                { n: "03", l: "Pay", s: "MON on-chain" },
                { n: "04", l: "Data", s: "signed reading" },
              ].map((s) => (
                <div key={s.n} className="bg-base-900 rounded-lg p-3 text-center">
                  <span className="font-mono text-[10px] text-neon-orange">{s.n}</span>
                  <p className="text-xs font-medium text-white mt-1">{s.l}</p>
                  <p className="text-[10px] font-mono text-base-600">{s.s}</p>
                </div>
              ))}
            </div>
          </div>
        </FadeIn>

        {/* Steps */}
        <div className="space-y-6 mb-14">
          {steps.map((step, i) => (
            <FadeIn key={i} delay={i * 0.05}>
              <div className="card p-5 sm:p-6">
                <div className="flex items-center gap-3 mb-5">
                  <span className="font-mono text-sm font-bold text-neon-orange">{step.n}</span>
                  <h3 className="text-base font-semibold text-white">{step.title}</h3>
                  <span className="tag bg-base-800 text-base-600 border border-base-700 ml-auto">{step.tag}</span>
                </div>
                <div className="space-y-3 ml-7">
                  {step.blocks.map((b, j) => {
                    if (b.t === "p") return <p key={j} className="text-xs text-base-500 leading-relaxed">{b.v}</p>;
                    if (b.t === "l") return (
                      <ul key={j} className="space-y-1.5">
                        {b.v.map((item, k) => (
                          <li key={k} className="flex gap-2 text-xs text-base-500">
                            <span className="text-neon-orange shrink-0">-</span>{item}
                          </li>
                        ))}
                      </ul>
                    );
                    if (b.t === "c") return (
                      <div key={j} className="terminal">
                        <div className="terminal-header">
                          <div className="terminal-dot bg-neon-coral/60" />
                          <div className="terminal-dot bg-neon-orange/60" />
                          <div className="terminal-dot bg-neon-lime/60" />
                          <span className="text-[10px] font-mono text-base-600 ml-2">{b.h}</span>
                        </div>
                        <div className="terminal-body whitespace-pre text-[11px]">{b.v}</div>
                      </div>
                    );
                    return null;
                  })}
                </div>
              </div>
            </FadeIn>
          ))}
        </div>

        {/* Agent commands */}
        <FadeIn>
          <div className="mb-10">
            <p className="text-[10px] font-mono text-neon-orange uppercase tracking-wider mb-3">agent commands</p>
            <div className="card overflow-hidden">
              {commands.map((c, i) => (
                <div key={i} className="flex items-center justify-between px-5 py-3 border-b border-base-700/20">
                  <code className="font-mono text-xs text-neon-blue">{c.cmd}</code>
                  <span className="text-xs text-base-500">{c.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </FadeIn>

        {/* Reading vs bundle */}
        <FadeIn>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-10">
            <div className="card p-5">
              <p className="text-[10px] font-mono text-neon-orange mb-2">single reading</p>
              <p className="text-sm font-semibold text-white mb-2">One data type</p>
              <p className="text-xs text-base-500 leading-relaxed mb-3">
                Buy just temperature, pressure, or altitude. Pay PRICE_PER_READING.
              </p>
              <div className="terminal">
                <div className="terminal-body py-2 text-[10px]">
                  <span className="text-neon-orange">GET</span> /reading/temperature
                </div>
              </div>
            </div>
            <div className="card p-5">
              <p className="text-[10px] font-mono text-neon-mint mb-2">bundle</p>
              <p className="text-sm font-semibold text-white mb-2">All data at once</p>
              <p className="text-xs text-base-500 leading-relaxed mb-3">
                Temperature + pressure + altitude in one request. Pay PRICE_BUNDLE — better value.
              </p>
              <div className="terminal">
                <div className="terminal-body py-2 text-[10px]">
                  <span className="text-neon-mint">GET</span> /bundle
                </div>
              </div>
            </div>
          </div>
        </FadeIn>

        {/* Why signing matters */}
        <FadeIn>
          <div className="border-gradient p-6">
            <p className="text-[10px] font-mono text-neon-orange uppercase tracking-wider mb-3">trust</p>
            <h3 className="text-base font-semibold text-white mb-3">Why device signing matters</h3>
            <p className="text-xs text-base-500 leading-relaxed">
              Without it, a seller could return any random number and call it
              a temperature reading. Device signing means the ESP32 hardware itself
              proves the data is real. The SHA256 hash of the signing key is on-chain,
              permanently linked to the seller&apos;s registration. Your agent checks it
              automatically after every purchase.
            </p>
          </div>
        </FadeIn>
      </div>
    </div>
  );
}
