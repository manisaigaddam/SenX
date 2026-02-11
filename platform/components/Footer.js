export default function Footer() {
  return (
    <footer className="border-t border-base-700/40 bg-base-950">
      <div className="max-w-6xl mx-auto px-5 py-10">
        <div className="flex flex-col md:flex-row justify-between gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-6 h-6 rounded-md bg-neon-orange/90 flex items-center justify-center">
                <span className="text-white font-mono font-bold text-[9px]">SX</span>
              </div>
              <span className="font-mono font-semibold text-white text-sm">
                senx<span className="text-neon-orange">.</span>xyz
              </span>
            </div>
            <p className="text-xs text-base-500 max-w-xs leading-relaxed">
              Decentralized IoT sensor data marketplace. Real hardware, real data,
              real payments on Monad.
            </p>
          </div>

          <div className="flex gap-16">
            <div>
              <p className="text-[10px] font-mono text-base-500 uppercase tracking-wider mb-3">Stack</p>
              <div className="space-y-1.5 text-xs text-base-500">
                <p>Monad Testnet</p>
                <p>x402 Protocol</p>
                <p>HMAC-SHA256</p>
                <p>OpenClaw Agents</p>
              </div>
            </div>
            <div>
              <p className="text-[10px] font-mono text-base-500 uppercase tracking-wider mb-3">Links</p>
              <div className="space-y-1.5 text-xs">
                <a href="https://testnet.monad.xyz" target="_blank" rel="noreferrer" className="block text-base-500 hover:text-neon-orange transition-colors">Faucet</a>
                <a href="https://github.com" target="_blank" rel="noreferrer" className="block text-base-500 hover:text-neon-orange transition-colors">GitHub</a>
              </div>
            </div>
          </div>
        </div>

        <div className="divider mt-8 mb-4" />
        <div className="flex justify-between items-center">
          <p className="text-[10px] text-base-600 font-mono">built for monad hackathon 2026</p>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-neon-lime" />
            <span className="text-[10px] font-mono text-base-600">chain 10143</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
