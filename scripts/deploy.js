const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const { ethers, network } = hre;
  const [deployer] = await ethers.getSigners();
  const maxBalance = ethers.parseEther(process.env.MAX_BALANCE_ETH || "100");

  console.log(`Red:        ${network.name}`);
  console.log(`Deployer:   ${deployer.address}`);
  console.log(`Balance:    ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH`);
  console.log(`maxBalance: ${ethers.formatEther(maxBalance)} ETH\n`);

  const bank = await ethers.deployContract("CryptoBank", [maxBalance]);
  await bank.waitForDeployment();
  const address = await bank.getAddress();
  const receipt = await bank.deploymentTransaction().wait();
  const { chainId } = await ethers.provider.getNetwork();

  console.log(`CryptoBank desplegado en: ${address}`);
  console.log(`Bloque de despliegue:     ${receipt.blockNumber}`);

  // Guarda el resultado para consultarlo después
  const dir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, `${network.name}.json`),
    JSON.stringify({ address, chainId: Number(chainId), deployBlock: receipt.blockNumber, maxBalance: maxBalance.toString(), deployer: deployer.address }, null, 2) + "\n",
  );

  // Verificación en Etherscan (solo en redes públicas)
  if (network.name !== "hardhat" && network.name !== "localhost" && process.env.ETHERSCAN_API_KEY) {
    console.log("\nEsperando 5 confirmaciones antes de verificar…");
    await bank.deploymentTransaction().wait(5);
    try {
      await hre.run("verify:verify", { address, constructorArguments: [maxBalance] });
      console.log("Contrato verificado en Etherscan ✔");
    } catch (e) {
      if (/already verified/i.test(e.message)) console.log("Ya estaba verificado ✔");
      else console.log(`No se pudo verificar: ${e.message}\nReintenta: npx hardhat verify --network ${network.name} ${address} ${maxBalance}`);
    }
  }

  console.log(`\nFrontend (frontend/.env):\nVITE_CONTRACT_ADDRESS=${address}\nVITE_CHAIN_ID=${chainId}\nVITE_DEPLOY_BLOCK=${receipt.blockNumber}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
