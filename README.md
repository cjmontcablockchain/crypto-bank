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
- Threshold de liquidación: 120%
- Repago parcial o total de préstamos
- Devolución proporcional de colateral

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
function liquidate(address borrower) external nonReentrant whenNotPaused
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

El proyecto incluye una suite completa de **84 tests** que cubren:

- ✅ Deployment y configuración inicial
- ✅ Sistema de depósitos y retiros
- ✅ Cálculo y reclamación de intereses
- ✅ Sistema de préstamos y colateral
- ✅ Repago de préstamos
- ✅ Funciones administrativas
- ✅ Pausable functionality
- ✅ Receive & Fallback
- ✅ Funciones de consulta
- ✅ **Tests de seguridad críticos**

### Ejecutar tests

```bash
npx hardhat test
```

**Resultado: 84/84 tests passing (100%)** ✅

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
```

## 📈 Constantes del Sistema

```solidity
uint256 public constant COLLATERAL_RATIO = 150;      // 150%
uint256 public constant LIQUIDATION_THRESHOLD = 120; // 120%
uint256 public constant INTEREST_RATE = 5;           // 5% anual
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

**Carlos J. Montero Cabrera**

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
