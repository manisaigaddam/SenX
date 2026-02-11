"use client";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/AnimatedSection";

const steps = [
  {
    n: "01",
    title: "Wire ESP32 + BMP280",
    tag: "hardware",
    blocks: [
      { t: "p", v: "Connect BMP280 via I2C — SDA to GPIO 21, SCL to GPIO 22. Flash firmware that:" },
      { t: "l", v: [
        "Reads temperature (°C), pressure (Pa), altitude (m)",
        "Signs each reading with HMAC-SHA256 using device secret key",
        "Serves endpoints: /health, /reading, /reading/:type, /device-info",
        "Connects to VPS via WireGuard VPN (e.g. 10.0.0.2)",
      ]},
      { t: "c", h: "ESP32 exposes", v: `GET /health         → { status: "ok", device_id: "sha256..." }
GET /reading         → { data: { temperature, pressure, altitude }, signing: {...} }
GET /reading/temperature → { temperature: 28.5, unit: "°C", signature: "..." }
GET /device-info     → { device_id: "sha256_of_hmac_key" }` },
    ],
  },
  {
    n: "02",
    title: "Setup WireGuard VPN",
    tag: "network",
    blocks: [
      { t: "p", v: "Encrypted tunnel between ESP32 and VPS. ESP32 never touches the public internet." },
      { t: "c", h: "/etc/wireguard/wg0.conf (VPS side)", v: `[Interface]
Address = 10.0.0.1/24
PrivateKey = <VPS_PRIVATE_KEY>
ListenPort = 51820

[Peer]
PublicKey = <ESP32_PUBLIC_KEY>
AllowedIPs = 10.0.0.2/32` },
      { t: "c", h: "start it", v: `sudo wg-quick up wg0
sudo systemctl enable wg-quick@wg0` },
      { t: "p", v: "VPS reaches ESP32 at 10.0.0.2. Public IP is never exposed for the hardware." },
    ],
  },
  {
    n: "03",
    title: "Install skill + start agent",
    tag: "agent",
    blocks: [
      { t: "c", h: "setup", v: `npm install -g openclaw
openclaw init
# copy senx-seller/ folder into skills/
openclaw chat` },
      { t: "p", v: "On boot, agent reads SKILL.md and:" },
      { t: "l", v: [
        "Checks for .env → if missing, creates wallet + .env with all config",
        "Asks for ESP32 VPN IP, reading price, bundle price",
        "Creates package.json + installs deps",
        "Runs seller-server.js (the x402 payment server)",
        "Guides you through on-chain registration with device key hash",
      ]},
    ],
  },
  {
    n: "04",
    title: "Register on-chain",
    tag: "blockchain",
    blocks: [
      { t: "p", v: "Agent auto-fetches device key hash from ESP32 /device-info, then asks you for:" },
      { t: "l", v: [
        "VPS public IP → builds endpoint URL (http://IP:3402)",
        "Sensor types → defaults to temperature,pressure,altitude",
        "Location → e.g. \"Delhi, India\"",
        "Coordinates → lat/lng multiplied by 1e6",
        "Confirms prices from .env",
      ]},
      { t: "p", v: "Agent updates .env with REG_* values, runs node register.js → your sensor is live on the marketplace." },
    ],
  },
  {
    n: "05",
    title: "Manage your listing",
    tag: "operations",
    blocks: [
      { t: "p", v: "Natural language commands through your agent:" },
      { t: "c", h: "available commands", v: `"Show my listing"     → node show-listing.js
"Update my prices"    → updates .env, runs node update-price.js
"Update my listing"   → updates .env, runs node update-listing.js
"Deactivate sensor"   → node deactivate.js
"Reactivate sensor"   → node reactivate.js
"Check balance"       → node check-balance.js
"Start server"        → node seller-server.js
"Test ESP32"          → curl ESP32_URL/health` },
    ],
  },
];

const endpoints = [
  { m: "GET", p: "/health", price: "free", d: "Server status, wallet, pricing" },
  { m: "GET", p: "/reading/temperature", price: "x402", d: "Temperature data" },
  { m: "GET", p: "/reading/pressure", price: "x402", d: "Pressure data" },
  { m: "GET", p: "/reading/altitude", price: "x402", d: "Altitude data" },
  { m: "GET", p: "/bundle", price: "x402", d: "All sensor data" },
];

export default function SellerGuide() {
  return (
    <div className="min-h-screen">
      <div className="max-w-3xl mx-auto px-5 py-10">
        {/* Header */}
        <FadeIn>
          <span className="tag bg-neon-lime/10 text-neon-lime border border-neon-lime/20 mb-4 inline-flex">sell data</span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mb-3">Seller Setup Guide</h1>
          <p className="text-sm text-base-500 leading-relaxed max-w-lg mb-10">
            Wire a sensor, run the agent, register on-chain. Your AI agent handles the x402
            server and blockchain interactions after initial hardware setup.
          </p>
        </FadeIn>

        {/* Prerequisites */}
        <FadeIn delay={0.05}>
          <div className="card p-5 mb-10">
            <p className="text-[10px] font-mono text-base-600 uppercase tracking-wider mb-3">you need</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { l: "ESP32 + BMP280", s: "hardware" },
                { l: "AWS VPS", s: "server" },
                { l: "WireGuard", s: "vpn" },
                { l: "OpenClaw", s: "agent" },
              ].map((p) => (
                <div key={p.l} className="bg-base-900 rounded-lg px-3 py-2.5">
                  <p className="text-xs font-medium text-white">{p.l}</p>
                  <p className="text-[10px] font-mono text-base-600">{p.s}</p>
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

        {/* Endpoints table */}
        <FadeIn>
          <div className="mb-10">
            <p className="text-[10px] font-mono text-neon-orange uppercase tracking-wider mb-3">server endpoints</p>
            <div className="card overflow-hidden">
              <div className="grid grid-cols-12 gap-2 px-5 py-2.5 border-b border-base-700/50 text-[10px] font-mono text-base-600 uppercase tracking-wider">
                <div className="col-span-2">method</div>
                <div className="col-span-4">path</div>
                <div className="col-span-2">price</div>
                <div className="col-span-4">info</div>
              </div>
              {endpoints.map((ep, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 px-5 py-2.5 border-b border-base-700/20 items-center">
                  <div className="col-span-2">
                    <span className="tag bg-base-800 text-base-500 border border-base-700">{ep.m}</span>
                  </div>
                  <div className="col-span-4 font-mono text-xs text-neon-orange">{ep.p}</div>
                  <div className="col-span-2">
                    <span className={`tag text-[10px] ${
                      ep.price === "free"
                        ? "bg-neon-lime/10 text-neon-lime border border-neon-lime/20"
                        : "bg-neon-orange/10 text-neon-orange border border-neon-orange/20"
                    }`}>{ep.price}</span>
                  </div>
                  <div className="col-span-4 text-xs text-base-500">{ep.d}</div>
                </div>
              ))}
            </div>
          </div>
        </FadeIn>

        {/* Device signing */}
        <FadeIn>
          <div className="border-gradient p-6">
            <p className="text-[10px] font-mono text-neon-orange uppercase tracking-wider mb-3">security</p>
            <h3 className="text-base font-semibold text-white mb-3">Device Signing (HMAC-SHA256)</h3>
            <p className="text-xs text-base-500 leading-relaxed mb-4">
              The ESP32 holds a secret key. Every reading is signed with it. The SHA256 hash
              of that key is stored on-chain during registration. Buyers compare device_id in
              the response with on-chain deviceKeyHash — if they match, the data provably came
              from the registered physical device.
            </p>
            <div className="grid grid-cols-3 gap-3 text-center">
              {[
                { l: "ESP32", s: "signs with key" },
                { l: "Monad", s: "stores hash(key)" },
                { l: "Buyer", s: "compares hashes" },
              ].map((n) => (
                <div key={n.l} className="bg-base-900 rounded-lg p-3">
                  <p className="text-xs font-semibold text-white mb-0.5">{n.l}</p>
                  <p className="text-[10px] font-mono text-base-600">{n.s}</p>
                </div>
              ))}
            </div>
          </div>
        </FadeIn>
      </div>
    </div>
  );
}
