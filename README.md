# 🏦 CryptoBank - DeFi Banking System

Smart contract avanzado que implementa un sistema bancario descentralizado con depósitos, intereses, préstamos con colateral y liquidaciones.

## 📋 Descripción

CryptoBank es un contrato inteligente completo que simula un banco descentralizado con funcionalidades DeFi avanzadas:

- **Sistema de Depósitos**: Los usuarios pueden depositar ETH y recibir intereses
- **Generación de Intereses**: 5% anual calculado automáticamente
- **Préstamos Colateralizados**: Sistema de préstamos que requiere 150% de colateral
- **Liquidaciones**: Mecanismo de liquidación cuando el colateral cae bajo 120%
- **Gestión Administrativa**: Funciones de pausa de emergencia y límites configurables

## 🎯 Características Principales

### Sistema de Depósitos
- Depósito mínimo: 0.01 ETH
- Límite máximo configurable por el owner
- Registro automático de timestamp para cálculo de intereses
- Acumulación de intereses antes de cada operación

### Sistema de Intereses
- Tasa de interés: 5% anual
- Cálculo proporcional basado en tiempo transcurrido
- Intereses reclamables en cualquier momento
- Reinversión automática de intereses acumulados

### Sistema de Préstamos
- Ratio de colateral requerido: 150%
- Préstamo mínimo: 0.01 ETH
- Interés del préstamo: 8% anual simple (mayor que el 5% de los depósitos, para que el banco sea sostenible)
- Threshold de liquidación: 120% (colateral / deuda, donde deuda = principal + intereses)
- Repago parcial o total: se paga primero el interés y después el principal
- Devolución proporcional de colateral según el principal pagado
- Límite de utilización: los préstamos no pueden superar el 80% de los depósitos
- El colateral de los prestatarios se contabiliza aparte (`totalCollateral`) y nunca se presta ni se retira como si fuera liquidez

### Liquidación
El liquidador **paga la deuda completa** (principal + intereses) y recibe **todo el colateral**. Su incentivo es la diferencia entre colateral y deuda. El exceso enviado se le devuelve. Los intereses cobrados se registran en `bankReserves`.

### Seguridad
- **ReentrancyGuard**: Protección contra ataques de reentrada
- **Pausable**: Sistema de pausa de emergencia
- **Ownable**: Control de acceso para funciones administrativas
- **CEI Pattern**: Checks-Effects-Interactions implementado correctamente

## 🛠️ Tecnologías Utilizadas

- **Solidity** ^0.8.28
- **Hardhat** - Framework de desarrollo
- **OpenZeppelin Contracts** - Librerías de seguridad
- **Ethers.js** v6 - Interacción con blockchain
- **Chai** - Testing

## 📦 Instalación

```bash
# Clonar el repositorio
git clone https://github.com/cjmontcablockchain/crypto-bank.git
cd crypto-bank

# Instalar dependencias
npm install
```

## 🚀 Uso

### Compilar el contrato

```bash
npx hardhat compile
```

### Ejecutar tests

```bash
npx hardhat test
```

### Ejecutar tests con cobertura

```bash
npx hardhat coverage
```

### Desplegar en red local

```bash
npx hardhat node
npx hardhat run scripts/deploy.js --network localhost
```

## 📊 Estructura del Proyecto

```
crypto-bank/
├── contracts/
│   └── CryptoBank.sol          # Contrato principal
├── test/
│   └── CryptoBank.test.js      # Suite de tests (84 tests)
├── hardhat.config.js           # Configuración de Hardhat
├── package.json
└── README.md
```

## 🔐 Funciones Principales

### Funciones de Usuario

```solidity
// Depositar ETH
function deposit() external payable nonReentrant whenNotPaused

// Retirar ETH
function withdraw(uint256 amount) external nonReentrant whenNotPaused

// Reclamar intereses
function claimInterest() external nonReentrant whenNotPaused

// Tomar préstamo con colateral
function takeLoan(uint256 loanAmount) external payable nonReentrant whenNotPaused

// Repagar préstamo
function repayLoan() external payable nonReentrant whenNotPaused

// Liquidar posición insalubre
function liquidate(address borrower) external payable nonReentrant whenNotPaused
```

### Funciones Administrativas

```solidity
// Actualizar límite máximo
function updateMaxBalance(uint256 newMax) external onlyOwner

// Pausar el contrato
function pause() external onlyOwner

// Reanudar el contrato
function unpause() external onlyOwner

// Retiro de emergencia (solo cuando está pausado)
function emergencyWithdraw() external onlyOwner whenPaused
```

### Funciones de Consulta

```solidity
// Obtener información completa de cuenta
function getAccount(address user) external view returns (AccountInfo memory)

// Obtener balance del banco
function getBankBalance() public view returns (uint256)

// Obtener estadísticas del banco
function getBankStats() external view returns (...)

// Verificar si una posición es liquidable
function canLiquidate(address borrower) public view returns (bool)

// Calcular intereses pendientes
function getPendingInterest(address user) public view returns (uint256)
```

## 🧪 Testing

El proyecto incluye una suite completa de **102 tests** que cubren:

- ✅ Deployment y configuración inicial
- ✅ Sistema de depósitos y retiros
- ✅ Cálculo y reclamación de intereses
- ✅ Sistema de préstamos y colateral
- ✅ Repago de préstamos e intereses de préstamos
- ✅ Liquidación (pago de deuda, reembolso del exceso, préstamos sanos, pausa)
- ✅ Límites de liquidez y utilización
- ✅ Funciones administrativas
- ✅ Pausable functionality
- ✅ Receive & Fallback (con las mismas validaciones que `deposit()`)
- ✅ Funciones de consulta
- ✅ **Tests de seguridad críticos**

### Ejecutar tests

```bash
npx hardhat test
```

**Resultado: 102/102 tests passing (100%)** ✅

## 🔒 Seguridad

### Medidas Implementadas

1. **ReentrancyGuard**: Todas las funciones que transfieren ETH están protegidas
2. **Pausable**: Sistema de pausa de emergencia para detener operaciones
3. **Ownable**: Control de acceso estricto en funciones administrativas
4. **CEI Pattern**: Checks-Effects-Interactions implementado correctamente
5. **Custom Errors**: Errores específicos para mejor debugging y ahorro de gas
6. **Validaciones**: Múltiples modifiers para validación de datos

### Errores Personalizados

```solidity
error ZeroAddress();
error InvalidAmount();
error MaxBalanceExceeded();
error InsufficientBalance();
error NoDeposit();
error NoLoan();
error InsufficientCollateral();
error LoanHealthy();
error InsufficientLiquidity();
error InsufficientRepayment();
error UtilizationExceeded();
```

### Supuestos de confianza (limitaciones conocidas)

- **`emergencyWithdraw()`** permite al owner retirar todo el balance del contrato (incluido el colateral) mientras está pausado. Es un diseño centralizado pensado para rescatar fondos; en producción se mitigaría con una multisig y un timelock.
- **Sin oráculo de precios:** colateral y préstamo son ambos ETH, así que el ratio solo cambia por los intereses. Un banco real con otros activos necesitaría un oráculo.
- **Interés simple**, sin compuesto ni tasas dinámicas según la utilización.
- Proyecto educativo / de portafolio: **no ha sido auditado**.

## 📈 Constantes del Sistema

```solidity
uint256 public constant COLLATERAL_RATIO = 150;      // 150%
uint256 public constant LIQUIDATION_THRESHOLD = 120; // 120%
uint256 public constant INTEREST_RATE = 5;           // 5% anual (depósitos)
uint256 public constant BORROW_RATE = 8;             // 8% anual (préstamos)
uint256 public constant MAX_UTILIZATION = 80;        // 80% de los depósitos
uint256 public constant MIN_DEPOSIT = 0.01 ether;
uint256 public constant MIN_LOAN = 0.01 ether;
```

## 📝 Eventos

```solidity
event Deposited(address indexed user, uint256 amount, uint256 newBalance);
event Withdrawn(address indexed user, uint256 amount, uint256 newBalance);
event InterestClaimed(address indexed user, uint256 amount);
event LoanTaken(address indexed borrower, uint256 loanAmount, uint256 collateral);
event LoanRepaid(address indexed borrower, uint256 amount, uint256 remainingLoan);
event Liquidated(address indexed borrower, address indexed liquidator, uint256 collateral);
event MaxBalanceUpdated(uint256 newMaxBalance);
event EmergencyWithdraw(address indexed owner, uint256 amount);
```

## 🎓 Aprendizajes del Proyecto

Este proyecto me permitió profundizar en:

- Patrones de seguridad en Solidity (ReentrancyGuard, CEI Pattern)
- Matemáticas financieras en blockchain (intereses compuestos, ratios de colateral)
- Gestión de estado complejo en contratos inteligentes
- Testing exhaustivo con Hardhat y Chai
- Optimización de gas mediante custom errors
- Implementación de sistemas DeFi avanzados

## 👨‍💻 Autor

**Carlos J. Montesinos**

- GitHub: [@cjmontcablockchain](https://github.com/cjmontcablockchain)
- LinkedIn: [Carlos J. Montero](https://www.linkedin.com/in/carlos-j-montero-cabrera-blockchain-web3)

## 📄 Licencia

Este proyecto está bajo la Licencia MIT.

## 🙏 Agradecimientos

- OpenZeppelin por sus contratos de seguridad
- Hardhat por el excelente framework de desarrollo
- Comunidad de Solidity por la documentación y mejores prácticas

---

**Nota**: Este es un proyecto educativo. No usar en producción sin una auditoría de seguridad profesional.

## 🌐 Frontend

Dapp en `frontend/` con **Vite + React + TypeScript + wagmi 2 + viem + RainbowKit**.

Funcionalidades: conexión de wallet (MetaMask, WalletConnect…), depósitos, retiros, intereses, préstamos con colateral, liquidaciones, panel de administración (solo visible para el owner), historial de eventos en vivo, estados de transacción y errores del contrato traducidos, y detección de red incorrecta.

```bash
cd frontend
cp .env.example .env   # y rellena las variables (ver abajo)
npm install
npm run dev
```

Variables de `frontend/.env`:

| Variable | Descripción |
|---|---|
| `VITE_CONTRACT_ADDRESS` | Dirección del contrato desplegado |
| `VITE_CHAIN_ID` | `31337` (Hardhat local) o `11155111` (Sepolia) |
| `VITE_DEPLOY_BLOCK` | Bloque de despliegue, acelera la lectura del historial |
| `VITE_WC_PROJECT_ID` | Project ID gratuito de [Reown](https://cloud.reown.com) (WalletConnect) |
| `VITE_SEPOLIA_RPC` | (Opcional) RPC propio de Sepolia |

## 🌍 Despliegue en Sepolia (testnet)

| | |
|---|---|
| Red | Sepolia (chain id `11155111`) |
| Contrato `CryptoBank` | [`0xbb9507cBCC14a31B29e5F8cf4E4427684BB98901`](https://sepolia.etherscan.io/address/0xbb9507cBCC14a31B29e5F8cf4E4427684BB98901#code) |
| Verificación | ✅ Código fuente verificado en Etherscan (solc 0.8.24, optimizer 200 runs) |
| Bloque de despliegue | `12296378` |
| Balance máximo por usuario | 10 ETH |

Es un despliegue de pruebas con ETH sin valor real. Los datos públicos también están en [`deployments/sepolia.json`](deployments/sepolia.json).

Para interactuar con él: añade la red Sepolia a tu wallet, consigue ETH de prueba en un faucet y arranca el front con las variables de la tabla anterior.

## 🛠️ Cómo desplegar tu propia instancia

1. **Wallet de pruebas:** crea una wallet nueva solo para esto y consigue ETH de Sepolia en un faucet (p. ej. [sepolia-faucet.pk910.de](https://sepolia-faucet.pk910.de)). Nunca uses tu wallet principal.
2. **Credenciales:** `cp .env.example .env` en la raíz y completa `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY` y `ETHERSCAN_API_KEY`. Edita siempre `.env`, nunca `.env.example`.
3. **Tests:** `npm test`
4. **Desplegar y verificar:** `npm run deploy:sepolia`. El script despliega, espera 5 confirmaciones, intenta verificar el contrato en Etherscan y guarda los datos públicos en `deployments/sepolia.json`.
   Si la verificación falla por retraso de indexación, repítela con:
   ```bash
   npx hardhat verify --network sepolia <DIRECCION> <MAX_BALANCE_EN_WEI>
   ```
5. **Frontend:** copia en `frontend/.env` las variables que imprime el script.
6. **Publicar el front:** `cd frontend && npm run build` y sube `frontend/dist` a Vercel o Netlify. En Vercel, usa `frontend` como directorio raíz y define las mismas variables `VITE_*` en el panel del proyecto.

## 🔐 Gestión de secretos

- `.env`, `frontend/.env` y cualquier variante están en `.gitignore`; solo se versionan las plantillas `.env.example`.
- Las claves (clave privada del deployer, API keys, URLs de RPC con clave) viven únicamente en archivos `.env` locales y nunca se suben al repositorio.
- Las variables `VITE_*` del front se incluyen en el código que recibe el navegador, así que **no pongas ahí nada secreto**. Si usas un RPC con API key, aplícale restricciones de dominio en el proveedor.
- Usa siempre una wallet de pruebas dedicada para desplegar.
