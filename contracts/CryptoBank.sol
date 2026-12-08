// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title CryptoBank
 * @dev Banco cripto descentralizado con depósitos, préstamos y sistema de intereses
 * 
 * CARACTERÍSTICAS:
 * - Depósitos de ETH con intereses acumulables (5% anual simple)
 * - Préstamos con colateral (ratio 150%) e interés del 8% anual simple
 * - Liquidación: el liquidador paga la deuda completa y recibe todo el colateral
 * - Límite de utilización: los préstamos no pueden superar el 80% de los depósitos
 * - Múltiples usuarios con balances independientes
 * - Pausable en emergencias
 * - Protección contra reentrancy
 * 
 * SEGURIDAD:
 * - ReentrancyGuard en todas las funciones con transferencias
 * - Pausable para detener operaciones en emergencias
 * - CEI Pattern (Checks-Effects-Interactions)
 * - Custom Errors para ahorro de gas
 * - Access Control con Ownable
 */
contract CryptoBank is Ownable, ReentrancyGuard, Pausable {
    
    // ============ Custom Errors ============
    error MaxBalanceExceeded();
    error InsufficientBalance();
    error TransferFailed();
    error NoDeposit();
    error InvalidAmount();
    error InsufficientCollateral();
    error NoLoan();
    error LoanHealthy();
    error ZeroAddress();
    error InsufficientLiquidity();
    error InsufficientRepayment();
    error UtilizationExceeded();
    
    // ============ Constantes ============
    uint256 public constant COLLATERAL_RATIO = 150; // 150% colateral requerido
    uint256 public constant LIQUIDATION_THRESHOLD = 120; // 120% threshold de liquidación
    uint256 public constant INTEREST_RATE = 5; // 5% anual (depósitos)
    uint256 public constant BORROW_RATE = 8; // 8% anual (préstamos)
    uint256 public constant MAX_UTILIZATION = 80; // % máximo de depósitos prestables
    uint256 public constant SECONDS_PER_YEAR = 365 days;
    uint256 public constant MIN_DEPOSIT = 0.01 ether;
    uint256 public constant MIN_LOAN = 0.01 ether;
    
    // ============ Estructuras ============
    struct UserAccount {
        uint256 depositBalance;      // Balance depositado
        uint256 depositTimestamp;    // Timestamp del último depósito
        uint256 accruedInterest;     // Interés acumulado
        uint256 loanBalance;         // Principal del préstamo
        uint256 collateralBalance;   // Colateral depositado
        uint256 loanTimestamp;       // Timestamp de la última acumulación de interés del préstamo
        uint256 loanInterest;        // Interés del préstamo acumulado y no pagado
    }
    
    // ============ Estado ============
    uint256 public maxBalance;
    uint256 public totalDeposits;
    uint256 public totalLoans;
    uint256 public totalCollateral;  // Colateral en custodia (no prestable)
    uint256 public bankReserves;     // Intereses de préstamos cobrados por el banco
    
    mapping(address => UserAccount) public accounts;
    
    // ============ Eventos ============
    event Deposited(
        address indexed user,
        uint256 amount,
        uint256 newBalance,
        uint256 timestamp
    );
    
    event Withdrawn(
        address indexed user,
        uint256 amount,
        uint256 remainingBalance,
        uint256 timestamp
    );
    
    event InterestClaimed(
        address indexed user,
        uint256 interestAmount,
        uint256 timestamp
    );
    
    event LoanTaken(
        address indexed borrower,
        uint256 loanAmount,
        uint256 collateralAmount,
        uint256 timestamp
    );
    
    event LoanRepaid(
        address indexed borrower,
        uint256 repayAmount,
        uint256 remainingLoan,
        uint256 timestamp
    );
    
    event Liquidated(
        address indexed liquidator,
        address indexed borrower,
        uint256 loanAmount,
        uint256 collateralSeized,
        uint256 timestamp
    );
    
    event MaxBalanceUpdated(uint256 oldMax, uint256 newMax);
    event EmergencyWithdraw(address indexed admin, uint256 amount);
    
    // ============ Modifiers ============
    
    modifier validAddress(address _addr) {
        if (_addr == address(0)) revert ZeroAddress();
        _;
    }
    
    modifier hasDeposit() {
        if (accounts[msg.sender].depositBalance == 0) revert NoDeposit();
        _;
    }
    
    // ============ Constructor ============
    
    /**
     * @dev Constructor del banco
     * @param _maxBalance Balance máximo por usuario
     */
    constructor(uint256 _maxBalance) Ownable(msg.sender) {
        if (_maxBalance == 0) revert InvalidAmount();
        maxBalance = _maxBalance;
    }
    
    // ============ Funciones de Depósito ============
    
    /**
     * @dev Depositar ETH en el banco
     * Los depósitos generan intereses automáticamente
     */
    function deposit() external payable whenNotPaused nonReentrant {
        _deposit(msg.sender, msg.value);
    }
    
    /**
     * @dev Retirar ETH del banco
     * @param _amount Cantidad a retirar
     */
    function withdraw(uint256 _amount) external whenNotPaused nonReentrant hasDeposit {
        if (_amount == 0) revert InvalidAmount();
        
        UserAccount storage account = accounts[msg.sender];
        
        // Calcular interés antes del retiro
        _accrueInterest(msg.sender);
        
        // Checks
        if (_amount > account.depositBalance) revert InsufficientBalance();
        if (_amount > _freeLiquidity()) revert InsufficientLiquidity();
        
        // Effects
        account.depositBalance -= _amount;
        totalDeposits -= _amount;
        
        // Interactions
        (bool success, ) = payable(msg.sender).call{value: _amount}("");
        if (!success) revert TransferFailed();
        
        emit Withdrawn(msg.sender, _amount, account.depositBalance, block.timestamp);
    }
    
    /**
     * @dev Reclamar intereses acumulados
     */
    function claimInterest() external whenNotPaused nonReentrant hasDeposit {
        _accrueInterest(msg.sender);
        
        UserAccount storage account = accounts[msg.sender];
        uint256 interest = account.accruedInterest;
        
        if (interest == 0) revert InvalidAmount();
        if (interest > _freeLiquidity()) revert InsufficientLiquidity();
        
        // Effects
        account.accruedInterest = 0;
        
        // Interactions
        (bool success, ) = payable(msg.sender).call{value: interest}("");
        if (!success) revert TransferFailed();
        
        emit InterestClaimed(msg.sender, interest, block.timestamp);
    }
    
    // ============ Funciones de Préstamos ============
    
    /**
     * @dev Pedir un préstamo depositando colateral
     * @param _loanAmount Cantidad a pedir prestada
     * 
     * Requiere 150% de colateral. Ejemplo:
     * - Quiero pedir 1 ETH prestado
     * - Debo depositar 1.5 ETH como colateral
     */
    function takeLoan(uint256 _loanAmount) external payable whenNotPaused nonReentrant {
        if (_loanAmount < MIN_LOAN) revert InvalidAmount();
        if (msg.value == 0) revert InvalidAmount();
        
        UserAccount storage account = accounts[msg.sender];
        
        // Calcular colateral requerido
        uint256 requiredCollateral = (_loanAmount * COLLATERAL_RATIO) / 100;
        if (msg.value < requiredCollateral) revert InsufficientCollateral();
        
        // Liquidez real: balance previo al envío, sin contar colateral de terceros
        uint256 liquidity = address(this).balance - msg.value - totalCollateral;
        if (_loanAmount > liquidity) revert InsufficientBalance();
        
        // Límite de utilización: se mantiene una reserva sobre los depósitos
        if (totalLoans + _loanAmount > (totalDeposits * MAX_UTILIZATION) / 100) {
            revert UtilizationExceeded();
        }
        
        // Effects
        _accrueLoanInterest(msg.sender);
        account.loanBalance += _loanAmount;
        account.collateralBalance += msg.value;
        account.loanTimestamp = block.timestamp;
        totalLoans += _loanAmount;
        totalCollateral += msg.value;
        
        // Interactions
        (bool success, ) = payable(msg.sender).call{value: _loanAmount}("");
        if (!success) revert TransferFailed();
        
        emit LoanTaken(msg.sender, _loanAmount, msg.value, block.timestamp);
    }
    
    /**
     * @dev Devolver préstamo total o parcialmente
     * El pago se aplica primero a los intereses y después al principal.
     * El colateral se libera en proporción al principal pagado.
     */
    function repayLoan() external payable whenNotPaused nonReentrant {
        if (msg.value == 0) revert InvalidAmount();
        
        UserAccount storage account = accounts[msg.sender];
        if (account.loanBalance == 0) revert NoLoan();
        
        _accrueLoanInterest(msg.sender);
        
        uint256 principalBefore = account.loanBalance;
        uint256 debt = principalBefore + account.loanInterest;
        
        // Si paga más de lo que debe, solo tomar lo necesario
        uint256 repayAmount = msg.value > debt ? debt : msg.value;
        uint256 excess = msg.value - repayAmount;
        
        // Intereses primero, luego principal
        uint256 interestPaid = repayAmount > account.loanInterest ? account.loanInterest : repayAmount;
        uint256 principalPaid = repayAmount - interestPaid;
        
        uint256 collateralToReturn = (account.collateralBalance * principalPaid) / principalBefore;
        
        // Effects
        account.loanInterest -= interestPaid;
        account.loanBalance -= principalPaid;
        account.collateralBalance -= collateralToReturn;
        totalLoans -= principalPaid;
        totalCollateral -= collateralToReturn;
        bankReserves += interestPaid;
        
        // Préstamo saldado: liberar el colateral restante (evita polvo por redondeo)
        if (account.loanBalance == 0) {
            collateralToReturn += account.collateralBalance;
            totalCollateral -= account.collateralBalance;
            account.collateralBalance = 0;
        }
        
        // Interactions
        uint256 refund = collateralToReturn + excess;
        if (refund > 0) {
            (bool success, ) = payable(msg.sender).call{value: refund}("");
            if (!success) revert TransferFailed();
        }
        
        emit LoanRepaid(msg.sender, repayAmount, account.loanBalance, block.timestamp);
    }
    
    /**
     * @dev Liquidar un préstamo insolvente
     * @param _borrower Dirección del prestatario a liquidar
     * 
     * Cualquiera puede liquidar si el ratio de colateral sobre la deuda
     * (principal + intereses) cae por debajo del 120%.
     * El liquidador DEBE pagar la deuda completa (msg.value) y recibe todo el
     * colateral. Su incentivo es la diferencia entre colateral y deuda.
     * El exceso enviado se le devuelve.
     */
    function liquidate(address _borrower) external payable whenNotPaused nonReentrant validAddress(_borrower) {
        UserAccount storage account = accounts[_borrower];
        
        if (account.loanBalance == 0) revert NoLoan();
        
        _accrueLoanInterest(_borrower);
        
        uint256 principal = account.loanBalance;
        uint256 interest = account.loanInterest;
        uint256 debt = principal + interest;
        uint256 collateralSeized = account.collateralBalance;
        
        if ((collateralSeized * 100) / debt >= LIQUIDATION_THRESHOLD) revert LoanHealthy();
        if (msg.value < debt) revert InsufficientRepayment();
        
        // Effects
        account.loanBalance = 0;
        account.loanInterest = 0;
        account.collateralBalance = 0;
        totalLoans -= principal;
        totalCollateral -= collateralSeized;
        bankReserves += interest;
        
        // Interactions: colateral al liquidador + devolución del exceso pagado
        (bool success, ) = payable(msg.sender).call{value: collateralSeized + (msg.value - debt)}("");
        if (!success) revert TransferFailed();
        
        emit Liquidated(msg.sender, _borrower, principal, collateralSeized, block.timestamp);
    }
    
    // ============ Funciones Internas ============
    
    /**
     * @dev Lógica común de depósito (usada por deposit() y receive())
     */
    function _deposit(address _user, uint256 _amount) internal {
        if (_amount < MIN_DEPOSIT) revert InvalidAmount();
        
        UserAccount storage account = accounts[_user];
        
        // Acreditar interés antes del nuevo depósito
        if (account.depositBalance > 0) {
            _accrueInterest(_user);
        }
        
        if (account.depositBalance + _amount > maxBalance) revert MaxBalanceExceeded();
        
        account.depositBalance += _amount;
        account.depositTimestamp = block.timestamp;
        totalDeposits += _amount;
        
        emit Deposited(_user, _amount, account.depositBalance, block.timestamp);
    }
    
    /**
     * @dev Fondos del banco que no son colateral de prestatarios
     */
    function _freeLiquidity() internal view returns (uint256) {
        return address(this).balance - totalCollateral;
    }
    
    /**
     * @dev Acumular interés del préstamo (interés simple sobre el principal)
     */
    function _accrueLoanInterest(address _user) internal {
        UserAccount storage account = accounts[_user];
        if (account.loanBalance == 0) return;
        
        account.loanInterest += _pendingLoanInterest(account);
        account.loanTimestamp = block.timestamp;
    }
    
    function _pendingLoanInterest(UserAccount memory account) internal view returns (uint256) {
        if (account.loanBalance == 0) return 0;
        uint256 timeElapsed = block.timestamp - account.loanTimestamp;
        return (account.loanBalance * BORROW_RATE * timeElapsed) / (100 * SECONDS_PER_YEAR);
    }
    
    /**
     * @dev Calcular y acumular interés para un usuario
     * @param _user Dirección del usuario
     * 
     * Fórmula: Interés = Principal * Tasa * Tiempo
     */
    function _accrueInterest(address _user) internal {
        UserAccount storage account = accounts[_user];
        
        if (account.depositBalance == 0) return;
        
        uint256 timeElapsed = block.timestamp - account.depositTimestamp;
        
        // Calcular interés simple: balance * rate * time / year
        uint256 interest = (account.depositBalance * INTEREST_RATE * timeElapsed) / (100 * SECONDS_PER_YEAR);
        
        account.accruedInterest += interest;
        account.depositTimestamp = block.timestamp;
    }
    
    // ============ Funciones de Administración ============
    
    /**
     * @dev Actualizar balance máximo por usuario
     * @param _newMaxBalance Nuevo balance máximo
     */
    function updateMaxBalance(uint256 _newMaxBalance) external onlyOwner {
        if (_newMaxBalance == 0) revert InvalidAmount();
        
        uint256 oldMax = maxBalance;
        maxBalance = _newMaxBalance;
        
        emit MaxBalanceUpdated(oldMax, _newMaxBalance);
    }
    
    /**
     * @dev Pausar el contrato en emergencias
     */
    function pause() external onlyOwner {
        _pause();
    }
    
    /**
     * @dev Reanudar el contrato
     */
    function unpause() external onlyOwner {
        _unpause();
    }
    
    /**
     * @dev Emergency withdraw - solo para rescatar fondos bloqueados
     * Solo puede usarse después de pausar el contrato
     */
    function emergencyWithdraw() external onlyOwner whenPaused {
        uint256 balance = address(this).balance;
        if (balance == 0) revert InvalidAmount();
        
        (bool success, ) = payable(owner()).call{value: balance}("");
        if (!success) revert TransferFailed();
        
        emit EmergencyWithdraw(owner(), balance);
    }
    
    // ============ View Functions ============
    
    /**
     * @dev Obtener información completa de una cuenta
     */
    function getAccount(address _user) external view returns (
        uint256 depositBalance,
        uint256 accruedInterest,
        uint256 totalBalance,
        uint256 loanBalance,
        uint256 collateralBalance,
        uint256 healthFactor,
        uint256 loanInterest
    ) {
        UserAccount memory account = accounts[_user];
        
        // Calcular interés pendiente (sin modificar estado)
        uint256 pendingInterest = 0;
        if (account.depositBalance > 0) {
            uint256 timeElapsed = block.timestamp - account.depositTimestamp;
            pendingInterest = (account.depositBalance * INTEREST_RATE * timeElapsed) / (100 * SECONDS_PER_YEAR);
        }
        
        // Deuda = principal + intereses (acumulados y pendientes)
        uint256 totalLoanInterest = account.loanInterest + _pendingLoanInterest(account);
        uint256 health = 0;
        if (account.loanBalance > 0) {
            health = (account.collateralBalance * 100) / (account.loanBalance + totalLoanInterest);
        }
        
        return (
            account.depositBalance,
            account.accruedInterest + pendingInterest,
            account.depositBalance + account.accruedInterest + pendingInterest,
            account.loanBalance,
            account.collateralBalance,
            health,
            totalLoanInterest
        );
    }
    
    /**
     * @dev Obtener balance total del banco
     */
    function getBankBalance() external view returns (uint256) {
        return address(this).balance;
    }
    
    /**
     * @dev Verificar si un préstamo puede ser liquidado
     */
    function canLiquidate(address _borrower) external view returns (bool) {
        UserAccount memory account = accounts[_borrower];
        
        if (account.loanBalance == 0) return false;
        
        uint256 debt = account.loanBalance + account.loanInterest + _pendingLoanInterest(account);
        return (account.collateralBalance * 100) / debt < LIQUIDATION_THRESHOLD;
    }
    
    /**
     * @dev Calcular interés pendiente de un usuario
     */
    function getPendingInterest(address _user) external view returns (uint256) {
        UserAccount memory account = accounts[_user];
        
        if (account.depositBalance == 0) return 0;
        
        uint256 timeElapsed = block.timestamp - account.depositTimestamp;
        return (account.depositBalance * INTEREST_RATE * timeElapsed) / (100 * SECONDS_PER_YEAR);
    }
    
    /**
     * @dev Obtener estadísticas del banco
     */
    function getBankStats() external view returns (
        uint256 _totalDeposits,
        uint256 _totalLoans,
        uint256 _bankBalance,
        uint256 _availableLiquidity
    ) {
        return (
            totalDeposits,
            totalLoans,
            address(this).balance,
            _freeLiquidity()
        );
    }
    
    // ============ Receive & Fallback ============
    
    /**
     * @dev Recibir ETH directamente (se trata como depósito, con las mismas validaciones)
     */
    receive() external payable whenNotPaused nonReentrant {
        _deposit(msg.sender, msg.value);
    }
    
    fallback() external payable {
        revert("Use deposit() function");
    }
}
