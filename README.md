# 🏦 CryptoBank - DeFi Banking System

A decentralized banking protocol on Ethereum: ETH deposits that earn interest, over-collateralized loans, and permissionless liquidations. It includes a full test suite, a React dApp and a verified deployment on Sepolia.

## 🔗 Live Demo (Sepolia testnet)

| | |
|---|---|
| dApp | [crypto-bank-jet.vercel.app](https://crypto-bank-jet.vercel.app) |
| Network | Sepolia (chain id `11155111`) |
| Contract | [`0xbb9507cBCC14a31B29e5F8cf4E4427684BB98901`](https://sepolia.etherscan.io/address/0xbb9507cBCC14a31B29e5F8cf4E4427684BB98901#code) |
| Verification | ✅ Source code verified on Etherscan (solc 0.8.24, optimizer 200 runs) |
| Deployment block | `12296378` |
| Max balance per user | 10 ETH |

This is a testnet deployment using valueless test ETH. Deployment data is also stored in [`deployments/sepolia.json`](deployments/sepolia.json).

## 📋 Overview

CryptoBank is a smart contract system that simulates a decentralized bank:

- **Deposits**: users deposit ETH and earn 5% APY
- **Collateralized loans**: borrow ETH at 8% APR by locking 150% collateral
- **Liquidations**: anyone can liquidate a loan once collateral falls below 120% of the debt
- **Administration**: emergency pause and configurable per-user limits

## 🎯 Key Features

### Deposits
- Minimum deposit: 0.01 ETH
- Per-user maximum configurable by the owner
- Interest is credited automatically before every state-changing operation
- `receive()` is treated as a deposit and enforces the same rules as `deposit()` (minimum, max balance, pause)

### Deposit Interest
- 5% annual rate, **simple interest** (no compounding)
- Calculated proportionally to elapsed time
- Claimable at any time with `claimInterest()`

### Loans
- Required collateral ratio: 150%
- Minimum loan: 0.01 ETH
- Borrow rate: 8% APR, simple interest (higher than the 5% deposit rate so the bank stays sustainable)
- Repayment (partial or full) is applied to **interest first, then principal**
- Collateral is released in proportion to the principal repaid; any overpayment is refunded
- **Utilization cap**: total loans cannot exceed 80% of total deposits
- Borrower collateral is tracked separately (`totalCollateral`) and is never lent out or withdrawable as liquidity

### Liquidation
A loan becomes liquidatable when `collateral / debt < 120%`, where `debt = principal + accrued interest`. The liquidator **pays the full debt** and **receives all of the collateral**; their incentive is the difference between the two. Any excess ETH sent is refunded. Interest collected is recorded in `bankReserves`.

### Security
- **ReentrancyGuard**: protects every function that transfers ETH
- **Pausable**: emergency stop
- **Ownable**: access control for administrative functions
- **Checks-Effects-Interactions** pattern throughout
- **Custom errors** for clearer failures and lower gas

## 🛠️ Tech Stack

**Smart contracts**
- Solidity 0.8.24
- Hardhat
- OpenZeppelin Contracts v5
- Ethers.js v6 + Chai (tests)

**Frontend**
- React + TypeScript + Vite
- wagmi 2 + viem
- RainbowKit

## 📦 Installation

```bash
git clone https://github.com/cjmontcablockchain/crypto-bank.git
cd crypto-bank
npm install
```

## 🚀 Usage

```bash
npm run compile        # compile the contracts
npm test               # run the test suite
npx hardhat coverage   # run tests with coverage
```

Local deployment:

```bash
npm run node           # terminal 1: local Hardhat node
npm run deploy:local   # terminal 2: deploy CryptoBank
```

## 📊 Project Structure

```
crypto-bank/
├── contracts/
│   └── CryptoBank.sol          # Main contract
├── test/
│   └── CryptoBank.test.js      # Test suite (102 tests)
├── scripts/
│   └── deploy.js               # Deploy (+ Etherscan verification on public networks)
├── deployments/
│   └── sepolia.json            # Public deployment data
├── frontend/                   # React dApp (Vite + wagmi + viem + RainbowKit)
├── hardhat.config.js
├── .env.example                # Template for deployment credentials
└── README.md
```

## 🔐 Main Functions

### User functions

```solidity
// Deposit ETH
function deposit() external payable nonReentrant whenNotPaused

// Withdraw ETH (credits pending interest first)
function withdraw(uint256 amount) external nonReentrant whenNotPaused

// Claim accrued deposit interest
function claimInterest() external nonReentrant whenNotPaused

// Borrow against collateral (send >= 150% of the loan as msg.value)
function takeLoan(uint256 loanAmount) external payable nonReentrant whenNotPaused

// Repay a loan (interest first, then principal)
function repayLoan() external payable nonReentrant whenNotPaused

// Liquidate an unhealthy position (msg.value must cover the full debt)
function liquidate(address borrower) external payable nonReentrant whenNotPaused
```

### Admin functions

```solidity
// Update the per-user deposit cap
function updateMaxBalance(uint256 newMax) external onlyOwner

// Pause / unpause the protocol
function pause() external onlyOwner
function unpause() external onlyOwner

// Emergency withdrawal (only while paused)
function emergencyWithdraw() external onlyOwner whenPaused
```

### View functions

```solidity
// Full account snapshot, including pending interest
function getAccount(address user) external view returns (
    uint256 depositBalance,
    uint256 accruedInterest,
    uint256 totalBalance,
    uint256 loanBalance,
    uint256 collateralBalance,
    uint256 healthFactor,   // collateral / debt, in percent
    uint256 loanInterest    // accrued + pending loan interest
)

// Total ETH held by the contract
function getBankBalance() external view returns (uint256)

// Deposits, loans, balance and available liquidity
function getBankStats() external view returns (uint256, uint256, uint256, uint256)

// Can this position be liquidated right now?
function canLiquidate(address borrower) external view returns (bool)

// Pending (not yet credited) deposit interest
function getPendingInterest(address user) external view returns (uint256)
```

## 🧪 Testing

The project ships with **102 tests** covering:

- ✅ Deployment and initial configuration
- ✅ Deposits and withdrawals
- ✅ Deposit interest calculation and claiming
- ✅ Loans and collateral
- ✅ Loan repayment and loan interest
- ✅ Liquidation (debt payment, excess refund, healthy loans, pause)
- ✅ Liquidity and utilization limits
- ✅ Admin functions and pausable behavior
- ✅ `receive()` / `fallback()` (same validation as `deposit()`)
- ✅ View functions
- ✅ Critical security scenarios

```bash
npm test
```

**Result: 102/102 passing** ✅

## 🔒 Security

### Implemented measures

1. **ReentrancyGuard** on every function that transfers ETH
2. **Pausable** emergency stop
3. **Ownable** access control on administrative functions
4. **Checks-Effects-Interactions** pattern
5. **Custom errors** for clearer failures and gas savings
6. **Liquidity accounting**: collateral is held apart from lendable funds, and withdrawals or loans can never consume it
7. **Utilization cap** keeps a reserve of deposits un-lent

### Custom errors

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

### Trust assumptions and known limitations

- **`emergencyWithdraw()`** lets the owner withdraw the entire contract balance (including collateral) while paused. It is a centralized rescue mechanism; in production it would be mitigated with a multisig and a timelock.
- **No price oracle**: collateral and debt are both ETH, so the ratio only moves through accrued interest. A multi-asset bank would need an oracle.
- **Simple interest** only: no compounding and no utilization-based dynamic rates.
- Educational / portfolio project: **it has not been audited**.

## 📈 System Constants

```solidity
uint256 public constant COLLATERAL_RATIO = 150;      // 150%
uint256 public constant LIQUIDATION_THRESHOLD = 120; // 120%
uint256 public constant INTEREST_RATE = 5;           // 5% APY (deposits)
uint256 public constant BORROW_RATE = 8;             // 8% APR (loans)
uint256 public constant MAX_UTILIZATION = 80;        // 80% of deposits
uint256 public constant MIN_DEPOSIT = 0.01 ether;
uint256 public constant MIN_LOAN = 0.01 ether;
```

## 📝 Events

```solidity
event Deposited(address indexed user, uint256 amount, uint256 newBalance, uint256 timestamp);
event Withdrawn(address indexed user, uint256 amount, uint256 remainingBalance, uint256 timestamp);
event InterestClaimed(address indexed user, uint256 interestAmount, uint256 timestamp);
event LoanTaken(address indexed borrower, uint256 loanAmount, uint256 collateralAmount, uint256 timestamp);
event LoanRepaid(address indexed borrower, uint256 repayAmount, uint256 remainingLoan, uint256 timestamp);
event Liquidated(address indexed liquidator, address indexed borrower, uint256 loanAmount, uint256 collateralSeized, uint256 timestamp);
event MaxBalanceUpdated(uint256 oldMax, uint256 newMax);
event EmergencyWithdraw(address indexed admin, uint256 amount);
```

## 🌐 Frontend

A dApp in `frontend/` built with **Vite + React + TypeScript + wagmi 2 + viem + RainbowKit**.

Features: wallet connection (MetaMask, WalletConnect…), deposits, withdrawals, interest, collateralized loans, liquidations, an owner-only admin panel, a live event history, clear transaction states, translated contract errors, wrong-network detection, and **pre-flight simulation** of every transaction so contract errors show up before the wallet opens (no gas wasted on failing transactions).

```bash
cd frontend
cp .env.example .env   # then fill in the variables (see below)
npm install
npm run dev
```

`frontend/.env` variables:

| Variable | Description |
|---|---|
| `VITE_CONTRACT_ADDRESS` | Deployed contract address |
| `VITE_CHAIN_ID` | `31337` (local Hardhat) or `11155111` (Sepolia) |
| `VITE_DEPLOY_BLOCK` | Deployment block; speeds up reading the event history |
| `VITE_WC_PROJECT_ID` | Free Project ID from [Reown](https://cloud.reown.com) (WalletConnect) |
| `VITE_SEPOLIA_RPC` | (Optional) your own Sepolia RPC |

## 🛠️ Deploy Your Own Instance

1. **Test wallet**: create a brand-new wallet just for this and get Sepolia ETH from a faucet (e.g. [sepolia-faucet.pk910.de](https://sepolia-faucet.pk910.de)). Never use your main wallet.
2. **Credentials**: `cp .env.example .env` in the project root and fill in `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY` and `ETHERSCAN_API_KEY`. Always edit `.env`, never `.env.example`.
3. **Tests**: `npm test`
4. **Deploy and verify**: `npm run deploy:sepolia`. The script deploys, waits for 5 confirmations, attempts Etherscan verification and writes the public data to `deployments/sepolia.json`.
   If verification fails because of indexing delay, retry with:
   ```bash
   npx hardhat verify --network sepolia <ADDRESS> <MAX_BALANCE_IN_WEI>
   ```
   If the CLI keeps failing, you can verify from the Etherscan UI using the *Standard-Json-Input* option with the input taken from `artifacts/build-info/`.
5. **Frontend**: copy the variables printed by the script into `frontend/.env`.
6. **Publish the frontend**: `cd frontend && npm run build`, then upload `frontend/dist` to Vercel or Netlify. On Vercel, use `frontend` as the root directory and define the same `VITE_*` variables in the project settings.

## 🔐 Secrets Management

- `.env`, `frontend/.env` and any variants are in `.gitignore`; only the `.env.example` templates are versioned.
- Keys (deployer private key, API keys, RPC URLs containing a key) live only in local `.env` files and are never committed.
- `VITE_*` variables are bundled into the code shipped to the browser, so **never put secrets there**. If you use an RPC with an API key, restrict it by domain at the provider.
- Always deploy with a dedicated test wallet.

## 🎓 What I Learned

This project let me go deeper into:

- Solidity security patterns (ReentrancyGuard, Checks-Effects-Interactions)
- Financial math on-chain (interest accrual, collateral ratios, health factors)
- Complex state management and liquidity accounting in smart contracts
- Thorough testing with Hardhat and Chai, including time travel for interest
- Gas optimization with custom errors
- Building, deploying and verifying a full-stack DeFi dApp on a public testnet

## 👨‍💻 Author

**Carlos J. Montero Cabrera**

- GitHub: [@cjmontcablockchain](https://github.com/cjmontcablockchain)
- LinkedIn: [Carlos J. Montero](https://www.linkedin.com/in/carlos-j-montero-cabrera-blockchain-web3)

## 📄 License

This project is licensed under the MIT License.

## 🙏 Acknowledgements

- OpenZeppelin for their security-audited contracts
- Hardhat for the excellent development framework
- The Solidity community for documentation and best practices

---

**Note**: This is an educational project. Do not use it in production without a professional security audit.
