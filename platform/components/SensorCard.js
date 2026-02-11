"use client";
import { motion } from "framer-motion";

export default function SensorCard({ sensor, index }) {
  const rating = sensor.reviewCount > 0
    ? (Number(sensor.avgRating) / 100).toFixed(1)
    : "—";

  const types = sensor.sensorTypes.split(",").map(t => t.trim());

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className="card p-5 group hover:border-neon-orange/20 transition-all duration-300"
    >
      {/* Top row */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="font-mono text-[10px] text-base-500 mb-1">
            {sensor.owner.slice(0, 6)}...{sensor.owner.slice(-4)}
          </p>
          <p className="text-sm font-semibold text-white">{sensor.location}</p>
        </div>
        <div className={`tag ${
          sensor.active
            ? "bg-neon-lime/10 text-neon-lime border border-neon-lime/20"
            : "bg-neon-coral/10 text-neon-coral border border-neon-coral/20"
        }`}>
          {sensor.active ? "live" : "offline"}
        </div>
      </div>

      {/* Types */}
      <div className="flex flex-wrap gap-1 mb-4">
        {types.map((type) => (
          <span key={type} className="tag bg-base-800 text-base-500 border border-base-700">
            {type}
          </span>
        ))}
      </div>

      {/* Price row */}
      <div className="flex gap-2 mb-4">
        <div className="flex-1 bg-base-900 rounded-lg px-3 py-2.5">
          <p className="text-[10px] font-mono text-base-600 mb-0.5">reading</p>
          <p className="text-sm font-mono font-semibold text-neon-orange">{sensor.priceReading}</p>
          <p className="text-[9px] font-mono text-base-600">MON</p>
        </div>
        <div className="flex-1 bg-base-900 rounded-lg px-3 py-2.5">
          <p className="text-[10px] font-mono text-base-600 mb-0.5">bundle</p>
          <p className="text-sm font-mono font-semibold text-neon-mint">{sensor.priceBundle}</p>
          <p className="text-[9px] font-mono text-base-600">MON</p>
        </div>
      </div>

      {/* Bottom */}
      <div className="flex items-center justify-between pt-3 border-t border-base-700/50">
        <div className="flex items-center gap-1">
          <span className="text-neon-orange text-xs">*</span>
          <span className="text-xs font-mono text-base-500">{rating}/5</span>
          <span className="text-[10px] text-base-600">({sensor.reviewCount})</span>
        </div>
        <span className="text-[9px] font-mono text-base-600">
          {sensor.deviceKeyHash ? sensor.deviceKeyHash.slice(0, 10) + "..." : "no key"}
        </span>
      </div>
    </motion.div>
  );
}
