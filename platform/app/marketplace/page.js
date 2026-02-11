"use client";
import { useState, useEffect } from "react";
import { ethers } from "ethers";
import {
  CHAIN_ID, RPC_URL, SENSOR_REGISTRY, REPUTATION_CONTRACT,
  REGISTRY_ABI, REPUTATION_ABI,
} from "@/lib/contracts";
import SensorCard from "@/components/SensorCard";
import { FadeIn } from "@/components/AnimatedSection";
import { motion } from "framer-motion";

export default function Marketplace() {
  const [sensors, setSensors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => { fetchSensors(); }, []);

  async function fetchSensors() {
    try {
      setLoading(true);
      setError(null);
      const network = { name: "monad-testnet", chainId: CHAIN_ID };
      const provider = new ethers.JsonRpcProvider(RPC_URL, network);
      const registry = new ethers.Contract(SENSOR_REGISTRY, REGISTRY_ABI, provider);
      const rep = new ethers.Contract(REPUTATION_CONTRACT, REPUTATION_ABI, provider);

      let sellers = [];
      try {
        sellers = await registry.getActiveSellers();
      } catch {
        const count = await registry.getSellerCount();
        for (let i = 0; i < Number(count); i++) {
          sellers.push(await registry.getSellerByIndex(i));
        }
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
              owner: s[0], endpoint: s[1], sensorTypes: s[2], location: s[3],
              lat: Number(s[4]) / 1e6, lng: Number(s[5]) / 1e6,
              priceReading: ethers.formatEther(s[6]),
              priceBundle: ethers.formatEther(s[7]),
              deviceKeyHash: s[8], active: s[9],
              registeredAt: new Date(Number(s[10]) * 1000),
              updatedAt: new Date(Number(s[11]) * 1000),
              avgRating: Number(avgRating), reviewCount: Number(reviewCount),
            };
          } catch { return null; }
        })
      );
      setSensors(data.filter(Boolean));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const filtered = sensors.filter((s) => {
    if (filter === "active" && !s.active) return false;
    if (filter === "inactive" && s.active) return false;
    if (search) {
      const q = search.toLowerCase();
      return s.location.toLowerCase().includes(q) || s.sensorTypes.toLowerCase().includes(q) || s.owner.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto px-5 py-10">
        {/* Header */}
        <FadeIn>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[10px] font-mono text-neon-orange uppercase tracking-wider mb-2">on-chain registry</p>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">Sensor Marketplace</h1>
              <p className="text-sm text-base-500 mt-1">Live data from SensorRegistry on Monad Testnet</p>
            </div>
            <button
              onClick={fetchSensors}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-base-800 border border-base-700 text-xs font-mono text-base-500 hover:text-white hover:border-base-600 transition-all disabled:opacity-40"
            >
              {loading ? "loading..." : "refresh"}
            </button>
          </div>
        </FadeIn>

        {/* Stats */}
        <FadeIn delay={0.05}>
          <div className="grid grid-cols-4 gap-3 mb-8">
            {[
              { v: sensors.length, l: "total" },
              { v: sensors.filter(s => s.active).length, l: "active" },
              { v: [...new Set(sensors.flatMap(s => s.sensorTypes.split(",")))].length, l: "types" },
              { v: [...new Set(sensors.map(s => s.location))].length, l: "locations" },
            ].map((s, i) => (
              <div key={i} className="card px-4 py-3 text-center">
                <p className="text-xl font-bold font-mono text-white">{s.v}</p>
                <p className="text-[10px] font-mono text-base-600">{s.l}</p>
              </div>
            ))}
          </div>
        </FadeIn>

        {/* Filters */}
        <FadeIn delay={0.08}>
          <div className="flex flex-col sm:flex-row gap-3 mb-8">
            <input
              type="text"
              placeholder="search by location, type, address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 px-4 py-2.5 rounded-lg bg-base-850 border border-base-700 text-sm text-white placeholder-base-600 font-mono focus:outline-none focus:border-neon-orange/30 transition-colors"
            />
            <div className="flex gap-1.5">
              {["all", "active", "inactive"].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-2 rounded-lg text-xs font-mono transition-all ${
                    filter === f
                      ? "bg-neon-orange/10 text-neon-orange border border-neon-orange/20"
                      : "bg-base-850 border border-base-700 text-base-500 hover:text-white"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </FadeIn>

        {/* Error */}
        {error && (
          <div className="mb-6 px-4 py-3 rounded-lg bg-neon-coral/10 border border-neon-coral/20 text-xs font-mono text-neon-coral">
            error: {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card p-5 animate-pulse">
                <div className="h-3 w-20 bg-base-700 rounded mb-3" />
                <div className="h-4 w-32 bg-base-700 rounded mb-4" />
                <div className="flex gap-1 mb-4">
                  <div className="h-5 w-16 bg-base-700 rounded" />
                  <div className="h-5 w-16 bg-base-700 rounded" />
                </div>
                <div className="flex gap-2">
                  <div className="flex-1 h-16 bg-base-700 rounded" />
                  <div className="flex-1 h-16 bg-base-700 rounded" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Grid */}
        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((sensor, i) => (
              <SensorCard key={sensor.owner} sensor={sensor} index={i} />
            ))}
          </div>
        )}

        {/* Empty */}
        {!loading && filtered.length === 0 && (
          <div className="text-center py-20">
            <p className="font-mono text-base-600 text-sm mb-2">no sensors found</p>
            <p className="text-xs text-base-600">
              {sensors.length === 0
                ? "registry is empty — be the first to register!"
                : "try adjusting your filters"}
            </p>
          </div>
        )}

        {/* Contract info */}
        <FadeIn className="mt-12">
          <div className="card p-5">
            <p className="text-[10px] font-mono text-base-600 uppercase tracking-wider mb-3">contracts</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] font-mono text-base-600 mb-0.5">SensorRegistry</p>
                <p className="text-[11px] font-mono text-neon-orange break-all">{SENSOR_REGISTRY}</p>
              </div>
              <div>
                <p className="text-[10px] font-mono text-base-600 mb-0.5">Reputation</p>
                <p className="text-[11px] font-mono text-neon-orange break-all">{REPUTATION_CONTRACT}</p>
              </div>
            </div>
          </div>
        </FadeIn>
      </div>
    </div>
  );
}
