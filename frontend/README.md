# CryptoBank – Frontend

Vite + React + TypeScript + wagmi 2 + viem + RainbowKit. Ver el README de la raíz para el despliegue.

Variables (`.env`, ver `.env.example`): `VITE_CONTRACT_ADDRESS`, `VITE_CHAIN_ID`, `VITE_DEPLOY_BLOCK`, `VITE_WC_PROJECT_ID`, `VITE_SEPOLIA_RPC` (opcional).

Si cambias el contrato, regenera el ABI: `node -e "require('fs').writeFileSync('src/abi/cryptoBank.ts','export const cryptoBankAbi = '+JSON.stringify(require('../artifacts/contracts/CryptoBank.sol/CryptoBank.json').abi,null,2)+' as const;\n')"`
