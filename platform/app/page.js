"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/AnimatedSection";
import { useState, useEffect } from "react";
import { ethers } from "ethers";
import {
  CHAIN_ID, RPC_URL, SENSOR_REGISTRY, REPUTATION_CONTRACT,
  REGISTRY_ABI, REPUTATION_ABI,
} from "@/lib/contracts";

function LiveClock() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const update = () => setTime(new Date().toISOString().slice(0, 19) + "Z");
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, []);
  if (!time) return null;
  return <span className="text-[10px] font-mono text-base-600">{time}</span>;
}

export default function Home() {
  const [sensors, setSensors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOnChainData();
  }, []);

  async function fetchOnChainData() {
    try {
      const network = { name: "monad-testnet", chainId: CHAIN_ID };
      const provider = new ethers.JsonRpcProvider(RPC_URL, network);
      const registry = new ethers.Contract(SENSOR_REGISTRY, REGISTRY_ABI, provider);
      const rep = new ethers.Contract(REPUTATION_CONTRACT, REPUTATION_ABI, provider);

      let sellers = [];
      try {
        sellers = await registry.getActiveSellers();
      } catch {
        try {
          const count = await registry.getSellerCount();
          for (let i = 0; i < Number(count); i++) {
            sellers.push(await registry.getSellerByIndex(i));
          }
        } catch { sellers = []; }
      }

      const data = await Promise.all(
        sellers.map(async (addr) => {
          try {
            const s = await registry.getSensor(addr);
            let avgRating = 0, reviewCount = 0;
            try {
              avgRating = await rep.getAverageRating(addr);
              reviewCount = await rep.getReviewCount(addr);
            } catch {}
            return {
              owner: s[0],
              endpoint: s[1],
              sensorTypes: s[2],
              location: s[3],
              lat: Number(s[4]) / 1e6,
              lng: Number(s[5]) / 1e6,
              priceReading: ethers.formatEther(s[6]),
              priceBundle: ethers.formatEther(s[7]),
              deviceKeyHash: s[8],
              active: s[9],
              registeredAt: new Date(Number(s[10]) * 1000),
              updatedAt: new Date(Number(s[11]) * 1000),
              avgRating: Number(avgRating),
              reviewCount: Number(reviewCount),
            };
          } catch { return null; }
        })
      );
      setSensors(data.filter(Boolean));
    } catch (err) {
      console.error("Failed to fetch on-chain data:", err);
    } finally {
      setLoading(false);
    }
  }

  // ─── Derive real stats ───
  const activeSensors = sensors.filter(s => s.active);
  const allTypes = [...new Set(sensors.flatMap(s => s.sensorTypes.split(",").map(t => t.trim())))];
  const uniqueLocations = [...new Set(sensors.map(s => s.location))];
  const totalReviews = sensors.reduce((sum, s) => sum + s.reviewCount, 0);

  const stats = [
    { label: "sensors", value: loading ? "..." : String(sensors.length), sub: "registered" },
    { label: "active", value: loading ? "..." : String(activeSensors.length), sub: "live now" },
    { label: "types", value: loading ? "..." : String(allTypes.length), sub: "data types" },
    { label: "reviews", value: loading ? "..." : String(totalReviews), sub: "on-chain" },
  ];

  // ─── Derive real ticker from sensors ───
  const tickerItems = sensors.length > 0
    ? sensors.flatMap(s => {
        const types = s.sensorTypes.split(",").map(t => t.trim());
        const items = types.map(t =>
          `${t} > ${s.owner.slice(0, 6)}...${s.owner.slice(-4)} > ${s.priceReading} MON`
        );
        items.push(`bundle (${types.length} types) > ${s.owner.slice(0, 6)}...${s.owner.slice(-4)} > ${s.priceBundle} MON`);
        return items;
      })
    : ["waiting for sensors to register on-chain..."];

  // ─── Recent sensors sorted by registration date ───
  const recentSensors = [...sensors]
    .sort((a, b) => b.registeredAt - a.registeredAt)
    .slice(0, 8);

  return (
    <div>
      {/* ─── Live ticker bar ─── */}
      <div className="bg-base-900 border-b border-base-700/40 overflow-hidden py-2">
        <div className="ticker-track">
          {[...tickerItems, ...tickerItems].map((t, i) => (
            <span key={i} className="text-[10px] font-mono text-base-500 whitespace-nowrap flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-neon-orange" />
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* ─── Hero ─── */}
      <section className="relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-neon-orange/[0.03] rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-neon-lime/[0.02] rounded-full blur-[100px] pointer-events-none" />

        <div className="relative max-w-6xl mx-auto px-5 pt-24 pb-20">
          <FadeIn>
            <div className="flex items-center gap-3 mb-6">
              <div className="tag bg-neon-orange/10 text-neon-orange border border-neon-orange/20">
                <div className="relative">
                  <div className="w-1.5 h-1.5 rounded-full bg-neon-orange" />
                  <div className="absolute inset-0 w-1.5 h-1.5 rounded-full bg-neon-orange ping-slow" />
                </div>
                live on monad
              </div>
              <LiveClock />
            </div>
          </FadeIn>

          <FadeIn delay={0.05}>
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold text-white leading-[1.05] mb-6 tracking-tight max-w-4xl">
              IoT data,
              <br />
              <span className="text-neon-orange">paid per read.</span>
            </h1>
          </FadeIn>

          <FadeIn delay={0.1}>
            <p className="text-base sm:text-lg text-base-500 max-w-xl mb-10 leading-relaxed">
              ESP32 sensors sell real-world data through AI agents.
              Buyers pay with MON, get device-signed readings. No middlemen.
              Just x402 and the blockchain.
            </p>
          </FadeIn>

          <FadeIn delay={0.15}>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/marketplace"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-neon-orange text-white text-sm font-semibold hover:bg-neon-orange/90 transition-colors"
              >
                <span>Browse sensors</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
              </Link>
              <Link
                href="/seller"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg border border-base-700 text-base-500 text-sm font-medium hover:text-white hover:border-base-600 transition-all"
              >
                Start selling
              </Link>
            </div>
          </FadeIn>

          {/* Stats row — real from blockchain */}
          <FadeIn delay={0.2}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-16">
              {stats.map((s, i) => (
                <div key={i} className="card px-4 py-4">
                  <p className="text-[10px] font-mono text-base-600 uppercase tracking-wider mb-1">{s.label}</p>
                  <p className="text-2xl font-bold text-white font-mono">{s.value}</p>
                  <p className="text-[10px] font-mono text-base-600">{s.sub}</p>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ─── Terminal demo ─── */}
      <section className="py-20">
        <div className="max-w-6xl mx-auto px-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <FadeIn>
              <div>
                <p className="text-[10px] font-mono text-neon-orange uppercase tracking-wider mb-3">how it works</p>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">
                  HTTP 402 for machine-to-machine payments
                </h2>
                <p className="text-sm text-base-500 leading-relaxed mb-6">
                  The x402 protocol turns every sensor endpoint into a paywall.
                  AI agents negotiate payment automatically — hit the endpoint,
                  get the price, pay on-chain, get the data. Three HTTP requests, one blockchain transaction.
                </p>
                <div className="space-y-3">
                  {[
                    { n: "01", t: "Request data", d: "Agent GETs /reading/temperature" },
                    { n: "02", t: "Get price", d: "Server returns 402 + payment details" },
                    { n: "03", t: "Pay on-chain", d: "Agent sends MON to seller wallet" },
                    { n: "04", t: "Receive data", d: "Server verifies tx, returns signed reading" },
                  ].map((s) => (
                    <div key={s.n} className="flex gap-3 items-start">
                      <span className="text-[10px] font-mono text-neon-orange mt-1 shrink-0">{s.n}</span>
                      <div>
                        <p className="text-sm font-medium text-white">{s.t}</p>
                        <p className="text-xs text-base-500">{s.d}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </FadeIn>

            <FadeIn delay={0.1}>
              <div className="terminal">
                <div className="terminal-header">
                  <div className="terminal-dot bg-neon-coral/60" />
                  <div className="terminal-dot bg-neon-orange/60" />
                  <div className="terminal-dot bg-neon-lime/60" />
                  <span className="text-[10px] font-mono text-base-600 ml-2">x402-flow.sh</span>
                </div>
                <div className="terminal-body">
                  <p className="text-neon-orange">$ curl http://sensor1:3402/reading/temperature</p>
                  <p className="text-base-500 mt-1">HTTP/1.1 <span className="text-neon-coral">402 Payment Required</span></p>
                  <p className="text-base-600">X-Payment-Amount: 500000000000000</p>
                  <p className="text-base-600">X-Payment-Address: 0xab12...9f34</p>
                  <p className="text-base-600 mb-3">X-Payment-Currency: MON</p>
                  
                  <p className="text-neon-lime"># agent pays on-chain</p>
                  <p className="text-base-500">tx: 0x7a3f...confirmed in 1.2s</p>
                  <p className="text-base-500 mb-3">paid: <span className="text-neon-orange">0.0005 MON</span></p>
                  
                  <p className="text-neon-orange">$ curl -H &quot;X-Payment: 0x7a3f...&quot; /reading/temperature</p>
                  <p className="text-base-500 mt-1">HTTP/1.1 <span className="text-neon-lime">200 OK</span></p>
                  <p className="text-white mt-1">&#123;</p>
                  <p className="text-white pl-4">&quot;temperature&quot;: <span className="text-neon-orange">28.5</span>,</p>
                  <p className="text-white pl-4">&quot;unit&quot;: <span className="text-neon-lime">&quot;°C&quot;</span>,</p>
                  <p className="text-white pl-4">&quot;device_id&quot;: <span className="text-base-500">&quot;a482cb...467a&quot;</span>,</p>
                  <p className="text-white pl-4">&quot;signing&quot;: &#123; &quot;method&quot;: <span className="text-neon-lime">&quot;HMAC-SHA256&quot;</span> &#125;,</p>
                  <p className="text-white pl-4">&quot;verified&quot;: <span className="text-neon-lime">true</span></p>
                  <p className="text-white">&#125;</p>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      <div className="divider" />

      {/* ─── Architecture ─── */}
      <section className="py-20">
        <div className="max-w-6xl mx-auto px-5">
          <FadeIn>
            <p className="text-[10px] font-mono text-neon-orange uppercase tracking-wider mb-3">architecture</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-10">
              From sensor to blockchain in 4 pieces
            </h2>
          </FadeIn>

          <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "ESP32", sub: "sensor node", desc: "BMP280 reads temp, pressure, altitude. Signs every reading with HMAC-SHA256. Connects via WireGuard VPN.", color: "text-neon-lime", icon: "~>" },
              { label: "x402 Server", sub: "payment gate", desc: "Express.js on VPS. Returns 402 for unpaid requests. Verifies on-chain payment, then proxies to ESP32.", color: "text-neon-orange", icon: "$$" },
              { label: "Smart Contracts", sub: "monad testnet", desc: "SensorRegistry for discovery + pricing. Reputation contract for buyer reviews. All on-chain.", color: "text-neon-blue", icon: "[]" },
              { label: "AI Agents", sub: "openclaw", desc: "Seller agent manages server + registration. Buyer agent discovers, pays, verifies. Fully autonomous.", color: "text-neon-violet", icon: ">>" },
            ].map((item) => (
              <StaggerItem key={item.label}>
                <div className="card p-5 h-full">
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`font-mono font-bold ${item.color} text-xs`}>{item.icon}</span>
                    <div>
                      <p className="text-sm font-semibold text-white">{item.label}</p>
                      <p className="text-[10px] font-mono text-base-600">{item.sub}</p>
                    </div>
                  </div>
                  <p className="text-xs text-base-500 leading-relaxed">{item.desc}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      <div className="divider" />

      {/* ─── Registered Sensors (real on-chain data) ─── */}
      <section className="py-20">
        <div className="max-w-6xl mx-auto px-5">
          <FadeIn>
            <div className="flex items-center justify-between mb-8">
              <div>
                <p className="text-[10px] font-mono text-neon-orange uppercase tracking-wider mb-2">on-chain registry</p>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">Registered Sensors</h2>
              </div>
              <Link href="/marketplace" className="text-xs font-mono text-base-500 hover:text-neon-orange transition-colors">
                view all →
              </Link>
            </div>
          </FadeIn>

          <FadeIn delay={0.05}>
            {loading ? (
              <div className="card p-8 text-center">
                <p className="font-mono text-sm text-base-500 animate-pulse">fetching from SensorRegistry...</p>
                <p className="text-[10px] font-mono text-base-600 mt-1">{SENSOR_REGISTRY.slice(0, 10)}...{SENSOR_REGISTRY.slice(-6)}</p>
              </div>
            ) : recentSensors.length > 0 ? (
              <div className="card overflow-hidden">
                <div className="grid grid-cols-12 gap-2 px-5 py-3 border-b border-base-700/50 text-[10px] font-mono text-base-600 uppercase tracking-wider">
                  <div className="col-span-2">seller</div>
                  <div className="col-span-2">location</div>
                  <div className="col-span-2">types</div>
                  <div className="col-span-2">reading</div>
                  <div className="col-span-2">status</div>
                  <div className="col-span-2 text-right">registered</div>
                </div>

                {recentSensors.map((sensor, i) => (
                  <div
                    key={sensor.owner}
                    className="grid grid-cols-12 gap-2 px-5 py-3 border-b border-base-700/20 hover:bg-base-800/30 transition-colors items-center"
                  >
                    <div className="col-span-2 font-mono text-xs text-base-500">
                      {sensor.owner.slice(0, 6)}...{sensor.owner.slice(-4)}
                    </div>
                    <div className="col-span-2 font-mono text-xs text-white truncate">{sensor.location}</div>
                    <div className="col-span-2">
                      <div className="flex flex-wrap gap-0.5">
                        {sensor.sensorTypes.split(",").slice(0, 2).map(t => (
                          <span key={t} className="tag text-[9px] bg-base-800 text-base-500 border border-base-700">
                            {t.trim()}
                          </span>
                        ))}
                        {sensor.sensorTypes.split(",").length > 2 && (
                          <span className="text-[9px] text-base-600">+{sensor.sensorTypes.split(",").length - 2}</span>
                        )}
                      </div>
                    </div>
                    <div className="col-span-2 font-mono text-xs text-neon-orange">{sensor.priceReading} MON</div>
                    <div className="col-span-2">
                      {sensor.active ? (
                        <span className="tag bg-neon-lime/10 text-neon-lime border border-neon-lime/20 text-[10px]">live</span>
                      ) : (
                        <span className="tag bg-neon-coral/10 text-neon-coral border border-neon-coral/20 text-[10px]">offline</span>
                      )}
                    </div>
                    <div className="col-span-2 text-right font-mono text-[10px] text-base-600">
                      {sensor.registeredAt.toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="card p-8 text-center">
                <p className="font-mono text-sm text-base-600 mb-2">no sensors registered yet</p>
                <p className="text-xs text-base-600">be the first —</p>
                <Link href="/seller" className="text-xs font-mono text-neon-orange hover:underline mt-1 inline-block">
                  register your ESP32 →
                </Link>
              </div>
            )}
          </FadeIn>
        </div>
      </section>

      <div className="divider" />

      {/* ─── Features grid ─── */}
      <section className="py-20">
        <div className="max-w-6xl mx-auto px-5">
          <FadeIn>
            <p className="text-[10px] font-mono text-neon-orange uppercase tracking-wider mb-3">why senx</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-10">
              Not just another marketplace
            </h2>
          </FadeIn>

          <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { t: "Device-signed data", d: "Every reading carries an HMAC-SHA256 signature from the physical ESP32. Buyers verify against on-chain device hash. Can't fake hardware.", mono: "HMAC-SHA256" },
              { t: "No exposed hardware", d: "ESP32 connects to VPS through WireGuard VPN. Zero public attack surface. Only the payment server faces the internet.", mono: "WireGuard" },
              { t: "Instant micropayments", d: "x402 protocol — standard HTTP 402 status code. Pay 0.0005 MON per reading. No subscriptions, no accounts, no API keys.", mono: "HTTP 402" },
              { t: "On-chain discovery", d: "SensorRegistry contract stores endpoints, prices, sensor types, locations, device hashes. Fully queryable by any agent.", mono: "SensorRegistry" },
              { t: "Reputation system", d: "Buyers rate sellers 1-5 stars on-chain after purchases. Ratings are permanent and linked to transaction hashes.", mono: "Reputation.sol" },
              { t: "Agent-native", d: "Built for OpenClaw AI agents. Seller agent manages everything autonomously. Buyer agent discovers, negotiates, pays, verifies.", mono: "OpenClaw" },
            ].map((f, i) => (
              <StaggerItem key={i}>
                <div className="card p-5 h-full">
                  <span className="tag bg-base-800 text-base-600 border border-base-700 mb-3">{f.mono}</span>
                  <h3 className="text-sm font-semibold text-white mb-2">{f.t}</h3>
                  <p className="text-xs text-base-500 leading-relaxed">{f.d}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      <div className="divider" />

      {/* ─── Data flow ─── */}
      <section className="py-20">
        <div className="max-w-6xl mx-auto px-5">
          <FadeIn>
            <p className="text-[10px] font-mono text-neon-orange uppercase tracking-wider mb-3">data pipeline</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-10">End-to-end flow</h2>
          </FadeIn>

          <FadeIn delay={0.05}>
            <div className="card p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-0 justify-between">
                {[
                  { label: "ESP32", sub: "BMP280 sensor", icon: "01" },
                  { label: "WireGuard", sub: "VPN tunnel", icon: "--" },
                  { label: "x402 Server", sub: "payment gate", icon: "02" },
                  { label: "Monad", sub: "payment tx", icon: "--" },
                  { label: "Buyer Agent", sub: "verified data", icon: "03" },
                ].map((node, i) => (
                  <div key={i} className="flex items-center gap-3 sm:gap-0">
                    {node.icon === "--" ? (
                      <div className="hidden sm:flex items-center px-2">
                        <div className="w-12 h-px bg-base-700" />
                        <svg className="w-3 h-3 text-base-600 -ml-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                      </div>
                    ) : (
                      <div className="text-center px-4 py-3">
                        <span className="font-mono text-xs text-neon-orange block mb-2">{node.icon}</span>
                        <p className="text-sm font-semibold text-white">{node.label}</p>
                        <p className="text-[10px] font-mono text-base-600">{node.sub}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-6 pt-4 border-t border-base-700/50 flex flex-col sm:flex-row justify-between items-center gap-2">
                <span className="text-[10px] font-mono text-base-600">
                  SensorRegistry: {SENSOR_REGISTRY.slice(0, 6)}...{SENSOR_REGISTRY.slice(-4)} | Reputation: {REPUTATION_CONTRACT.slice(0, 6)}...{REPUTATION_CONTRACT.slice(-4)}
                </span>
                <span className="text-[10px] font-mono text-base-600">
                  chain_id: {CHAIN_ID}
                </span>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      <div className="divider" />

      {/* ─── CTA ─── */}
      <section className="py-20">
        <div className="max-w-6xl mx-auto px-5">
          <FadeIn>
            <div className="border-gradient p-8 sm:p-12 text-center">
              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3">
                Sensors produce data. Data deserves payment.
              </h2>
              <p className="text-sm text-base-500 mb-8 max-w-md mx-auto">
                Whether you have an ESP32 in your room or need temperature readings from across the world.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  href="/seller"
                  className="inline-flex items-center justify-center px-6 py-3 rounded-lg bg-neon-orange text-white text-sm font-semibold hover:bg-neon-orange/90 transition-colors"
                >
                  Sell sensor data
                </Link>
                <Link
                  href="/buyer"
                  className="inline-flex items-center justify-center px-6 py-3 rounded-lg border border-base-700 text-base-500 text-sm font-medium hover:text-white hover:border-base-600 transition-all"
                >
                  Buy sensor data
                </Link>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>
    </div>
  );
}
