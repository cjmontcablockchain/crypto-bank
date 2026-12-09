const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("CryptoBank - Security & Comprehensive Tests", function () {
  
  async function deployCryptoBankFixture() {
    const [owner, user1, user2, user3, attacker] = await ethers.getSigners();
    
    const maxBalance = ethers.parseEther("100");
    const CryptoBank = await ethers.getContractFactory("CryptoBank");
    const bank = await CryptoBank.deploy(maxBalance);
    
    return { bank, owner, user1, user2, user3, attacker, maxBalance };
  }
  
  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      const { bank, owner } = await loadFixture(deployCryptoBankFixture);
      expect(await bank.owner()).to.equal(owner.address);
    });

    it("Should set the correct maxBalance", async function () {
      const { bank, maxBalance } = await loadFixture(deployCryptoBankFixture);
      expect(await bank.maxBalance()).to.equal(maxBalance);
    });

    it("Should not be paused initially", async function () {
      const { bank } = await loadFixture(deployCryptoBankFixture);
      expect(await bank.paused()).to.be.false;
    });

    it("Should have zero total deposits initially", async function () {
      const { bank } = await loadFixture(deployCryptoBankFixture);
      expect(await bank.totalDeposits()).to.equal(0);
    });

    it("Should have zero total loans initially", async function () {
      const { bank } = await loadFixture(deployCryptoBankFixture);
      expect(await bank.totalLoans()).to.equal(0);
    });

    it("Should have correct constants", async function () {
      const { bank } = await loadFixture(deployCryptoBankFixture);
      expect(await bank.COLLATERAL_RATIO()).to.equal(150);
      expect(await bank.LIQUIDATION_THRESHOLD()).to.equal(120);
      expect(await bank.INTEREST_RATE()).to.equal(5);
    });
  });

  describe("Deposits", function () {
    it("Should allow valid deposit", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      const depositAmount = ethers.parseEther("1");
      
      await expect(bank.connect(user1).deposit({ value: depositAmount }))
        .to.emit(bank, "Deposited");
    });

    it("Should update user deposit balance", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      const depositAmount = ethers.parseEther("2");
      await bank.connect(user1).deposit({ value: depositAmount });
      
      const account = await bank.getAccount(user1.address);
      expect(account.depositBalance).to.equal(depositAmount);
    });

    it("Should update total deposits", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("1") });
      await bank.connect(user2).deposit({ value: ethers.parseEther("2") });
      
      expect(await bank.totalDeposits()).to.equal(ethers.parseEther("3"));
    });

    it("Should allow multiple deposits from same user", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("1") });
      await bank.connect(user1).deposit({ value: ethers.parseEther("2") });
      
      const account = await bank.getAccount(user1.address);
      expect(account.depositBalance).to.equal(ethers.parseEther("3"));
    });

    it("Should fail with deposit below minimum", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      const tooLow = ethers.parseEther("0.005");
      
      await expect(
        bank.connect(user1).deposit({ value: tooLow })
      ).to.be.revertedWithCustomError(bank, "InvalidAmount");
    });

    it("Should fail when exceeding maxBalance", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      const tooMuch = ethers.parseEther("101");
      
      await expect(
        bank.connect(user1).deposit({ value: tooMuch })
      ).to.be.revertedWithCustomError(bank, "MaxBalanceExceeded");
    });

    it("Should fail when paused", async function () {
      const { bank, owner, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(owner).pause();
      
      await expect(
        bank.connect(user1).deposit({ value: ethers.parseEther("1") })
      ).to.be.revertedWithCustomError(bank, "EnforcedPause");
    });

    it("Should accrue interest before new deposit", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      await time.increase(365 * 24 * 60 * 60);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("1") });
      
      const account = await bank.getAccount(user1.address);
      expect(account.accruedInterest).to.be.gt(0);
    });
  });

  describe("Withdrawals", function () {
    it("Should allow valid withdrawal", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      
      await expect(bank.connect(user1).withdraw(ethers.parseEther("2")))
        .to.emit(bank, "Withdrawn");
    });

    it("Should transfer correct amount to user", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      
      const balanceBefore = await ethers.provider.getBalance(user1.address);
      
      const tx = await bank.connect(user1).withdraw(ethers.parseEther("2"));
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;
      
      const balanceAfter = await ethers.provider.getBalance(user1.address);
      
      expect(balanceAfter - balanceBefore + gasUsed).to.equal(ethers.parseEther("2"));
    });

    it("Should update deposit balance after withdrawal", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      await bank.connect(user1).withdraw(ethers.parseEther("2"));
      
      const account = await bank.getAccount(user1.address);
      expect(account.depositBalance).to.equal(ethers.parseEther("3"));
    });

    it("Should update total deposits", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      await bank.connect(user1).withdraw(ethers.parseEther("2"));
      
      expect(await bank.totalDeposits()).to.equal(ethers.parseEther("3"));
    });

    it("Should fail with zero amount", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      
      await expect(
        bank.connect(user1).withdraw(0)
      ).to.be.revertedWithCustomError(bank, "InvalidAmount");
    });

    it("Should fail if no deposit", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await expect(
        bank.connect(user1).withdraw(ethers.parseEther("1"))
      ).to.be.revertedWithCustomError(bank, "NoDeposit");
    });

    it("Should fail if insufficient balance", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("2") });
      
      await expect(
        bank.connect(user1).withdraw(ethers.parseEther("5"))
      ).to.be.revertedWithCustomError(bank, "InsufficientBalance");
    });

    it("Should fail when paused", async function () {
      const { bank, owner, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      await bank.connect(owner).pause();
      
      await expect(
        bank.connect(user1).withdraw(ethers.parseEther("1"))
      ).to.be.revertedWithCustomError(bank, "EnforcedPause");
    });

    it("Should accrue interest before withdrawal", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      await time.increase(365 * 24 * 60 * 60);
      
      await bank.connect(user1).withdraw(ethers.parseEther("1"));
      
      const account = await bank.getAccount(user1.address);
      expect(account.accruedInterest).to.be.gt(0);
    });
  });

  describe("Interest System", function () {
    it("Should calculate interest correctly after 1 year", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      const principal = ethers.parseEther("100");
      await bank.connect(user1).deposit({ value: principal });
      
      await time.increase(365 * 24 * 60 * 60);
      
      const pendingInterest = await bank.getPendingInterest(user1.address);
      const expectedInterest = (principal * 5n) / 100n;
      
      expect(pendingInterest).to.equal(expectedInterest);
    });

    it("Should allow claiming interest", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("100") });
      await time.increase(365 * 24 * 60 * 60);
      
      await expect(bank.connect(user1).claimInterest())
        .to.emit(bank, "InterestClaimed");
    });

    it("Should transfer interest to user", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("100") });
      await time.increase(365 * 24 * 60 * 60);
      
      const balanceBefore = await ethers.provider.getBalance(user1.address);
      
      const tx = await bank.connect(user1).claimInterest();
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;
      
      const balanceAfter = await ethers.provider.getBalance(user1.address);
      
      const expectedInterest = ethers.parseEther("5");
      expect(balanceAfter - balanceBefore + gasUsed).to.be.closeTo(expectedInterest, ethers.parseEther("0.01"));
    });

    it("Should reset accrued interest after claim", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("100") });
      await time.increase(365 * 24 * 60 * 60);
      
      await bank.connect(user1).claimInterest();
      
      const account = await bank.accounts(user1.address);
      expect(account.accruedInterest).to.equal(0);
    });

    it("Should fail claim if no deposit", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await expect(
        bank.connect(user1).claimInterest()
      ).to.be.revertedWithCustomError(bank, "NoDeposit");
    });

    it("Should calculate proportional interest for partial year", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      const principal = ethers.parseEther("100");
      await bank.connect(user1).deposit({ value: principal });
      
      await time.increase(182 * 24 * 60 * 60);
      
      const pendingInterest = await bank.getPendingInterest(user1.address);
      const expectedInterest = (principal * 5n * 182n) / (100n * 365n);
      
      expect(pendingInterest).to.be.closeTo(expectedInterest, ethers.parseEther("0.01"));
    });
  });

  describe("Loans", function () {
    it("Should allow taking a loan with sufficient collateral", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      const loanAmount = ethers.parseEther("1");
      const collateral = ethers.parseEther("1.5");
      
      await expect(
        bank.connect(user1).takeLoan(loanAmount, { value: collateral })
      ).to.emit(bank, "LoanTaken");
    });

    it("Should transfer loan amount to borrower", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      const loanAmount = ethers.parseEther("1");
      const collateral = ethers.parseEther("1.5");
      
      const balanceBefore = await ethers.provider.getBalance(user2.address);
      
      const tx = await bank.connect(user2).takeLoan(loanAmount, { value: collateral });
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;
      
      const balanceAfter = await ethers.provider.getBalance(user2.address);
      
      expect(balanceAfter - balanceBefore + gasUsed + collateral).to.equal(loanAmount);
    });

    it("Should store loan and collateral balances", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      const loanAmount = ethers.parseEther("1");
      const collateral = ethers.parseEther("1.5");
      
      await bank.connect(user2).takeLoan(loanAmount, { value: collateral });
      
      const account = await bank.getAccount(user2.address);
      expect(account.loanBalance).to.equal(loanAmount);
      expect(account.collateralBalance).to.equal(collateral);
    });

    it("Should update total loans", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      await bank.connect(user2).takeLoan(ethers.parseEther("1"), { value: ethers.parseEther("1.5") });
      
      expect(await bank.totalLoans()).to.equal(ethers.parseEther("1"));
    });

    it("Should fail with insufficient collateral", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      const loanAmount = ethers.parseEther("1");
      const insufficientCollateral = ethers.parseEther("1");
      
      await expect(
        bank.connect(user2).takeLoan(loanAmount, { value: insufficientCollateral })
      ).to.be.revertedWithCustomError(bank, "InsufficientCollateral");
    });

    it("Should fail if bank has insufficient funds", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      const loanAmount = ethers.parseEther("100");
      const collateral = ethers.parseEther("150");
      
      await expect(
        bank.connect(user1).takeLoan(loanAmount, { value: collateral })
      ).to.be.revertedWithCustomError(bank, "InsufficientBalance");
    });

    it("Should fail with loan below minimum", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      const tooSmall = ethers.parseEther("0.005");
      const collateral = ethers.parseEther("0.01");
      
      await expect(
        bank.connect(user2).takeLoan(tooSmall, { value: collateral })
      ).to.be.revertedWithCustomError(bank, "InvalidAmount");
    });

    it("Should fail with zero collateral", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      await expect(
        bank.connect(user2).takeLoan(ethers.parseEther("1"), { value: 0 })
      ).to.be.revertedWithCustomError(bank, "InvalidAmount");
    });

    it("Should calculate health factor correctly", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      const loanAmount = ethers.parseEther("1");
      const collateral = ethers.parseEther("1.5");
      
      await bank.connect(user2).takeLoan(loanAmount, { value: collateral });
      
      const account = await bank.getAccount(user2.address);
      expect(account.healthFactor).to.equal(150);
    });
  });

  describe("Loan Repayment", function () {
    it("Should allow full loan repayment", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      const loanAmount = ethers.parseEther("1");
      const collateral = ethers.parseEther("1.5");
      
      await bank.connect(user2).takeLoan(loanAmount, { value: collateral });
      
      await expect(
        bank.connect(user2).repayLoan({ value: loanAmount })
      ).to.emit(bank, "LoanRepaid");
    });

    it("Should allow partial repayment", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      const loanAmount = ethers.parseEther("2");
      const collateral = ethers.parseEther("3");
      
      await bank.connect(user2).takeLoan(loanAmount, { value: collateral });
      
      await bank.connect(user2).repayLoan({ value: ethers.parseEther("1") });
      
      // El pago cubre primero los intereses (unos segundos de interés) y luego principal
      const account = await bank.getAccount(user2.address);
      expect(account.loanBalance).to.be.closeTo(ethers.parseEther("1"), ethers.parseEther("0.0001"));
    });

    it("Should return proportional collateral on partial repayment", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      const loanAmount = ethers.parseEther("2");
      const collateral = ethers.parseEther("3");
      
      await bank.connect(user2).takeLoan(loanAmount, { value: collateral });
      
      await bank.connect(user2).repayLoan({ value: ethers.parseEther("1") });
      
      const account = await bank.getAccount(user2.address);
      expect(account.collateralBalance).to.be.closeTo(ethers.parseEther("1.5"), ethers.parseEther("0.01"));
    });

    it("Should handle overpayment correctly", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      const loanAmount = ethers.parseEther("1");
      const collateral = ethers.parseEther("1.5");
      
      await bank.connect(user2).takeLoan(loanAmount, { value: collateral });
      
      await bank.connect(user2).repayLoan({ value: ethers.parseEther("5") });
      
      const account = await bank.getAccount(user2.address);
      expect(account.loanBalance).to.equal(0);
      expect(account.collateralBalance).to.equal(0);
    });

    it("Should fail if no loan exists", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await expect(
        bank.connect(user1).repayLoan({ value: ethers.parseEther("1") })
      ).to.be.revertedWithCustomError(bank, "NoLoan");
    });

    it("Should fail with zero amount", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      await bank.connect(user2).takeLoan(ethers.parseEther("1"), { value: ethers.parseEther("1.5") });
      
      await expect(
        bank.connect(user2).repayLoan({ value: 0 })
      ).to.be.revertedWithCustomError(bank, "InvalidAmount");
    });

    it("Should update total loans on repayment", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      await bank.connect(user2).takeLoan(ethers.parseEther("2"), { value: ethers.parseEther("3") });
      
      await bank.connect(user2).repayLoan({ value: ethers.parseEther("1") });
      
      expect(await bank.totalLoans()).to.be.closeTo(ethers.parseEther("1"), ethers.parseEther("0.0001"));
    });
  });

  describe("Admin Functions", function () {
    it("Should allow owner to update maxBalance", async function () {
      const { bank, owner } = await loadFixture(deployCryptoBankFixture);
      
      const newMax = ethers.parseEther("200");
      
      await expect(bank.connect(owner).updateMaxBalance(newMax))
        .to.emit(bank, "MaxBalanceUpdated");
      
      expect(await bank.maxBalance()).to.equal(newMax);
    });

    it("Should fail if non-owner tries to update maxBalance", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await expect(
        bank.connect(user1).updateMaxBalance(ethers.parseEther("200"))
      ).to.be.revertedWithCustomError(bank, "OwnableUnauthorizedAccount");
    });

    it("Should allow owner to pause", async function () {
      const { bank, owner } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(owner).pause();
      
      expect(await bank.paused()).to.be.true;
    });

    it("Should allow owner to unpause", async function () {
      const { bank, owner } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(owner).pause();
      await bank.connect(owner).unpause();
      
      expect(await bank.paused()).to.be.false;
    });

    it("Should fail if non-owner tries to pause", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await expect(
        bank.connect(user1).pause()
      ).to.be.revertedWithCustomError(bank, "OwnableUnauthorizedAccount");
    });

    it("Should allow emergency withdraw when paused", async function () {
      const { bank, owner, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      await bank.connect(owner).pause();
      
      await expect(bank.connect(owner).emergencyWithdraw())
        .to.emit(bank, "EmergencyWithdraw");
    });

    it("Should fail emergency withdraw when not paused", async function () {
      const { bank, owner, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      
      await expect(
        bank.connect(owner).emergencyWithdraw()
      ).to.be.revertedWithCustomError(bank, "ExpectedPause");
    });

    it("Should fail emergency withdraw if not owner", async function () {
      const { bank, owner, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      await bank.connect(owner).pause();
      
      await expect(
        bank.connect(user1).emergencyWithdraw()
      ).to.be.revertedWithCustomError(bank, "OwnableUnauthorizedAccount");
    });

    it("Should fail to update maxBalance to zero", async function () {
      const { bank, owner } = await loadFixture(deployCryptoBankFixture);
      
      await expect(
        bank.connect(owner).updateMaxBalance(0)
      ).to.be.revertedWithCustomError(bank, "InvalidAmount");
    });
  });

  describe("Pausable Functionality", function () {
    it("Should block deposits when paused", async function () {
      const { bank, owner, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(owner).pause();
      
      await expect(
        bank.connect(user1).deposit({ value: ethers.parseEther("1") })
      ).to.be.revertedWithCustomError(bank, "EnforcedPause");
    });

    it("Should block withdrawals when paused", async function () {
      const { bank, owner, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      await bank.connect(owner).pause();
      
      await expect(
        bank.connect(user1).withdraw(ethers.parseEther("1"))
      ).to.be.revertedWithCustomError(bank, "EnforcedPause");
    });

    it("Should block takeLoan when paused", async function () {
      const { bank, owner, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      await bank.connect(owner).pause();
      
      await expect(
        bank.connect(user2).takeLoan(ethers.parseEther("1"), { value: ethers.parseEther("1.5") })
      ).to.be.revertedWithCustomError(bank, "EnforcedPause");
    });

    it("Should block repayLoan when paused", async function () {
      const { bank, owner, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      await bank.connect(user2).takeLoan(ethers.parseEther("1"), { value: ethers.parseEther("1.5") });
      
      await bank.connect(owner).pause();
      
      await expect(
        bank.connect(user2).repayLoan({ value: ethers.parseEther("1") })
      ).to.be.revertedWithCustomError(bank, "EnforcedPause");
    });

    it("Should block claimInterest when paused", async function () {
      const { bank, owner, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("100") });
      await time.increase(365 * 24 * 60 * 60);
      
      await bank.connect(owner).pause();
      
      await expect(
        bank.connect(user1).claimInterest()
      ).to.be.revertedWithCustomError(bank, "EnforcedPause");
    });
  });

  describe("Receive and Fallback", function () {
    it("Should accept ETH via receive()", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      const amount = ethers.parseEther("1");
      
      await expect(
        user1.sendTransaction({ to: await bank.getAddress(), value: amount })
      ).to.emit(bank, "Deposited");
    });

    it("Should treat receive() as deposit", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      const amount = ethers.parseEther("2");
      
      await user1.sendTransaction({ to: await bank.getAddress(), value: amount });
      
      const account = await bank.getAccount(user1.address);
      expect(account.depositBalance).to.equal(amount);
    });

    it("Should revert on fallback with data", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await expect(
        user1.sendTransaction({
          to: await bank.getAddress(),
          value: ethers.parseEther("1"),
          data: "0x1234"
        })
      ).to.be.revertedWith("Use deposit() function");
    });

    it("Should accrue interest on receive() if existing deposit", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      await time.increase(365 * 24 * 60 * 60);
      
      await user1.sendTransaction({ to: await bank.getAddress(), value: ethers.parseEther("1") });
      
      const account = await bank.getAccount(user1.address);
      expect(account.accruedInterest).to.be.gt(0);
    });
  });

  describe("View Functions", function () {
    it("Should return correct account info", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      
      const account = await bank.getAccount(user1.address);
      
      expect(account.depositBalance).to.equal(ethers.parseEther("5"));
      expect(account.totalBalance).to.equal(ethers.parseEther("5"));
    });

    it("Should calculate pending interest correctly", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      const principal = ethers.parseEther("100");
      await bank.connect(user1).deposit({ value: principal });
      
      await time.increase(365 * 24 * 60 * 60);
      
      const account = await bank.getAccount(user1.address);
      const expectedInterest = (principal * 5n) / 100n;
      
      expect(account.accruedInterest).to.equal(expectedInterest);
    });

    it("Should return correct bank balance", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      await bank.connect(user2).deposit({ value: ethers.parseEther("3") });
      
      expect(await bank.getBankBalance()).to.equal(ethers.parseEther("8"));
    });

    it("Should return correct bank stats", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      await bank.connect(user2).takeLoan(ethers.parseEther("2"), { value: ethers.parseEther("3") });
      
      const stats = await bank.getBankStats();
      
      expect(stats._totalDeposits).to.equal(ethers.parseEther("10"));
      expect(stats._totalLoans).to.equal(ethers.parseEther("2"));
    });

    it("Should return zero for pending interest with no deposit", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      expect(await bank.getPendingInterest(user1.address)).to.equal(0);
    });

    it("Should calculate health factor correctly in getAccount", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      await bank.connect(user2).takeLoan(ethers.parseEther("1"), { value: ethers.parseEther("2") });
      
      const account = await bank.getAccount(user2.address);
      expect(account.healthFactor).to.equal(200);
    });
  });

  describe("SECURITY - Critical Tests", function () {
    
    it("Should prevent double withdrawal", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      
      await bank.connect(user1).withdraw(ethers.parseEther("3"));
      
      await expect(
        bank.connect(user1).withdraw(ethers.parseEther("3"))
      ).to.be.revertedWithCustomError(bank, "InsufficientBalance");
    });

    it("Should maintain correct total deposits under concurrent operations", async function () {
      const { bank, user1, user2, user3 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      await bank.connect(user2).deposit({ value: ethers.parseEther("5") });
      await bank.connect(user3).deposit({ value: ethers.parseEther("3") });
      
      expect(await bank.totalDeposits()).to.equal(ethers.parseEther("18"));
      
      await bank.connect(user1).withdraw(ethers.parseEther("2"));
      await bank.connect(user2).withdraw(ethers.parseEther("1"));
      
      expect(await bank.totalDeposits()).to.equal(ethers.parseEther("15"));
    });

    it("Should prevent unauthorized emergency withdraw", async function () {
      const { bank, user1, attacker } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      await expect(
        bank.connect(attacker).emergencyWithdraw()
      ).to.be.revertedWithCustomError(bank, "OwnableUnauthorizedAccount");
    });

    it("Should enforce collateral ratio strictly", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("10") });
      
      const loanAmount = ethers.parseEther("1");
      const insufficientCollateral = (loanAmount * 149n) / 100n;
      
      await expect(
        bank.connect(user2).takeLoan(loanAmount, { value: insufficientCollateral })
      ).to.be.revertedWithCustomError(bank, "InsufficientCollateral");
    });

    it("Should handle bank insolvency correctly", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      
      await bank.connect(user1).deposit({ value: ethers.parseEther("5") });
      
      await expect(
        bank.connect(user2).takeLoan(ethers.parseEther("10"), { value: ethers.parseEther("15") })
      ).to.be.revertedWithCustomError(bank, "InsufficientBalance");
    });

    it("Should enforce access control on all admin functions", async function () {
      const { bank, attacker } = await loadFixture(deployCryptoBankFixture);
      
      await expect(
        bank.connect(attacker).updateMaxBalance(ethers.parseEther("500"))
      ).to.be.revertedWithCustomError(bank, "OwnableUnauthorizedAccount");
      
      await expect(
        bank.connect(attacker).pause()
      ).to.be.revertedWithCustomError(bank, "OwnableUnauthorizedAccount");
      
      await expect(
        bank.connect(attacker).unpause()
      ).to.be.revertedWithCustomError(bank, "OwnableUnauthorizedAccount");
    });
  });

  // =====================================================================
  // Correcciones: intereses de préstamos, liquidación y receive()
  // =====================================================================
  const YEAR = 365 * 24 * 60 * 60;
  const eth = (v) => ethers.parseEther(v);

  describe("Loan Interest", function () {
    it("Should accrue 8% annual interest on the loan", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      await bank.connect(user1).deposit({ value: eth("10") });
      await bank.connect(user2).takeLoan(eth("2"), { value: eth("3") });

      await time.increase(YEAR);

      const account = await bank.getAccount(user2.address);
      expect(account.loanInterest).to.be.closeTo(eth("0.16"), eth("0.0001"));
    });

    it("Should include interest in the health factor", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      await bank.connect(user1).deposit({ value: eth("10") });
      await bank.connect(user2).takeLoan(eth("2"), { value: eth("3") });
      expect((await bank.getAccount(user2.address)).healthFactor).to.equal(150);

      await time.increase(YEAR); // deuda = 2.16 -> 3 / 2.16 = 138 %
      expect((await bank.getAccount(user2.address)).healthFactor).to.equal(138);
    });

    it("Should apply repayment to interest first and credit bankReserves", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      await bank.connect(user1).deposit({ value: eth("10") });
      await bank.connect(user2).takeLoan(eth("2"), { value: eth("3") });
      await time.increase(YEAR);

      await bank.connect(user2).repayLoan({ value: eth("0.16") });

      const account = await bank.getAccount(user2.address);
      expect(account.loanBalance).to.equal(eth("2")); // solo se pagó interés
      expect(await bank.bankReserves()).to.be.closeTo(eth("0.16"), eth("0.0001"));
      expect(account.collateralBalance).to.equal(eth("3"));
    });

    it("Should require principal + interest to close a loan and release all collateral", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      await bank.connect(user1).deposit({ value: eth("10") });
      await bank.connect(user2).takeLoan(eth("2"), { value: eth("3") });
      await time.increase(YEAR);

      await bank.connect(user2).repayLoan({ value: eth("3") }); // paga de más: se devuelve el exceso

      const account = await bank.accounts(user2.address);
      expect(account.loanBalance).to.equal(0);
      expect(account.loanInterest).to.equal(0);
      expect(account.collateralBalance).to.equal(0);
      expect(await bank.totalLoans()).to.equal(0);
      expect(await bank.totalCollateral()).to.equal(0);
    });

    it("Should accrue pending interest when taking a second loan", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      await bank.connect(user1).deposit({ value: eth("10") });
      await bank.connect(user2).takeLoan(eth("1"), { value: eth("1.5") });
      await time.increase(YEAR);
      await bank.connect(user2).takeLoan(eth("1"), { value: eth("1.5") });

      const account = await bank.accounts(user2.address);
      expect(account.loanInterest).to.be.closeTo(eth("0.08"), eth("0.0001"));
      expect(account.loanBalance).to.equal(eth("2"));
    });
  });

  describe("Liquidity & utilization limits", function () {
    it("Should not lend more than 80% of deposits", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      await bank.connect(user1).deposit({ value: eth("10") });

      await expect(
        bank.connect(user2).takeLoan(eth("8.1"), { value: eth("12.2") })
      ).to.be.revertedWithCustomError(bank, "UtilizationExceeded");

      await expect(
        bank.connect(user2).takeLoan(eth("8"), { value: eth("12") })
      ).to.emit(bank, "LoanTaken");
    });

    it("Should not let a withdrawal consume borrowers' collateral", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      await bank.connect(user1).deposit({ value: eth("10") });
      await bank.connect(user2).takeLoan(eth("8"), { value: eth("12") });

      // Liquidez libre = 10 - 8 = 2 ETH; los 12 ETH de colateral no son retirables
      await expect(
        bank.connect(user1).withdraw(eth("3"))
      ).to.be.revertedWithCustomError(bank, "InsufficientLiquidity");
      await bank.connect(user1).withdraw(eth("2"));
    });

    it("Should track totalCollateral and expose liquidity without underflow", async function () {
      const { bank, user1, user2 } = await loadFixture(deployCryptoBankFixture);
      await bank.connect(user1).deposit({ value: eth("10") });
      await bank.connect(user2).takeLoan(eth("8"), { value: eth("12") });

      expect(await bank.totalCollateral()).to.equal(eth("12"));
      const stats = await bank.getBankStats();
      expect(stats._availableLiquidity).to.equal(eth("2"));
    });
  });

  describe("Liquidation", function () {
    async function riskyLoanFixture() {
      const base = await deployCryptoBankFixture();
      const { bank, user1, user2 } = base;
      await bank.connect(user1).deposit({ value: eth("10") });
      await bank.connect(user2).takeLoan(eth("2"), { value: eth("3") }); // 150 %
      return base;
    }

    it("Should not liquidate a healthy loan", async function () {
      const { bank, user2, user3 } = await loadFixture(riskyLoanFixture);
      expect(await bank.canLiquidate(user2.address)).to.be.false;
      await expect(
        bank.connect(user3).liquidate(user2.address, { value: eth("3") })
      ).to.be.revertedWithCustomError(bank, "LoanHealthy");
    });

    it("Should revert when there is no loan", async function () {
      const { bank, user3 } = await loadFixture(riskyLoanFixture);
      await expect(
        bank.connect(user3).liquidate(user3.address)
      ).to.be.revertedWithCustomError(bank, "NoLoan");
    });

    it("Should become liquidable as interest pushes the ratio below 120%", async function () {
      const { bank, user2 } = await loadFixture(riskyLoanFixture);
      await time.increase(3 * YEAR); // deuda = 2 + 0.48 = 2.48 -> 3/2.48 = 120.9 %
      expect(await bank.canLiquidate(user2.address)).to.be.false;
      await time.increase(YEAR / 2); // deuda ~ 2.56 -> 117 %
      expect(await bank.canLiquidate(user2.address)).to.be.true;
    });

    it("Should force the liquidator to pay the debt and give them the collateral", async function () {
      const { bank, user2, user3 } = await loadFixture(riskyLoanFixture);
      await time.increase(4 * YEAR); // deuda ~ 2.64 ETH, colateral 3 ETH

      await expect(
        bank.connect(user3).liquidate(user2.address, { value: eth("1") })
      ).to.be.revertedWithCustomError(bank, "InsufficientRepayment");

      const bankBefore = await ethers.provider.getBalance(await bank.getAddress());
      const tx = await bank.connect(user3).liquidate(user2.address, { value: eth("3") });
      await expect(tx).to.emit(bank, "Liquidated");

      const bankAfter = await ethers.provider.getBalance(await bank.getAddress());
      // El banco cobra la deuda (~2.64) y entrega el colateral (3): neto -0.36 ETH
      expect(bankAfter - bankBefore).to.be.closeTo(eth("-0.36"), eth("0.01"));

      const account = await bank.accounts(user2.address);
      expect(account.loanBalance).to.equal(0);
      expect(account.collateralBalance).to.equal(0);
      expect(await bank.totalLoans()).to.equal(0);
      expect(await bank.totalCollateral()).to.equal(0);
      expect(await bank.bankReserves()).to.be.closeTo(eth("0.64"), eth("0.01"));
    });

    it("Should refund any excess paid by the liquidator", async function () {
      const { bank, user2, user3 } = await loadFixture(riskyLoanFixture);
      await time.increase(4 * YEAR);

      const before = await ethers.provider.getBalance(user3.address);
      const tx = await bank.connect(user3).liquidate(user2.address, { value: eth("50") });
      const r = await tx.wait();
      const after = await ethers.provider.getBalance(user3.address);

      // Neto del liquidador: + colateral (3) - deuda (~2.64) - gas
      expect(after - before + r.gasUsed * r.gasPrice).to.be.closeTo(eth("0.36"), eth("0.01"));
    });

    it("Should be blocked while paused", async function () {
      const { bank, owner, user2, user3 } = await loadFixture(riskyLoanFixture);
      await time.increase(4 * YEAR);
      await bank.connect(owner).pause();
      await expect(
        bank.connect(user3).liquidate(user2.address, { value: eth("3") })
      ).to.be.revertedWithCustomError(bank, "EnforcedPause");
    });

    it("Should reject the zero address", async function () {
      const { bank, user3 } = await loadFixture(riskyLoanFixture);
      await expect(
        bank.connect(user3).liquidate(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(bank, "ZeroAddress");
    });
  });

  describe("receive() enforces the same rules as deposit()", function () {
    it("Should reject amounts below the minimum deposit", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      await expect(
        user1.sendTransaction({ to: await bank.getAddress(), value: eth("0.001") })
      ).to.be.revertedWithCustomError(bank, "InvalidAmount");
    });

    it("Should enforce maxBalance", async function () {
      const { bank, user1 } = await loadFixture(deployCryptoBankFixture);
      await expect(
        user1.sendTransaction({ to: await bank.getAddress(), value: eth("101") })
      ).to.be.revertedWithCustomError(bank, "MaxBalanceExceeded");
    });

    it("Should be blocked while paused", async function () {
      const { bank, owner, user1 } = await loadFixture(deployCryptoBankFixture);
      await bank.connect(owner).pause();
      await expect(
        user1.sendTransaction({ to: await bank.getAddress(), value: eth("1") })
      ).to.be.revertedWithCustomError(bank, "EnforcedPause");
    });
  });
});
