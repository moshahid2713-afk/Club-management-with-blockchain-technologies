const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = hre.network.name;

  console.log("=".repeat(50));
  console.log(`Network:  ${network}`);
  console.log(`Deployer: ${deployer.address}`);

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log(`Balance:  ${hre.ethers.formatEther(balance)} SHM`);
  console.log("=".repeat(50));

  // ── Deploy TokenFactory ───────────────────────────────────────────────────
  console.log("\n[1/2] Deploying TokenFactory...");
  const TokenFactory = await hre.ethers.getContractFactory("TokenFactory");
  const factory = await TokenFactory.deploy({ gasLimit: 6000000 });
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();
  console.log(`  TokenFactory deployed to: ${factoryAddress}`);

  // ── Deploy RewardDistributor ──────────────────────────────────────────────
  console.log("\n[2/2] Deploying RewardDistributor...");
  const RewardDistributor = await hre.ethers.getContractFactory("RewardDistributor");
  const distributor = await RewardDistributor.deploy(factoryAddress, { gasLimit: 6000000 });
  await distributor.waitForDeployment();
  const distributorAddress = await distributor.getAddress();
  console.log(`  RewardDistributor deployed to: ${distributorAddress}`);

  // ── Summary ──────────────────────────────────────────────────────────────
  const explorerBase =
    network === "shardeum_mainnet"
      ? "https://explorer.shardeum.org"
      : "https://explorer-mezame.shardeum.org";

  console.log("\n" + "=".repeat(50));
  console.log("Launchpad Deployment Complete!");
  console.log(`  TokenFactory:      ${explorerBase}/address/${factoryAddress}`);
  console.log(`  RewardDistributor: ${explorerBase}/address/${distributorAddress}`);
  console.log("=".repeat(50));

  // Output addresses for frontend config
  console.log("\n── Frontend Config ──");
  console.log(`FACTORY_ADDRESS = "${factoryAddress}";`);
  console.log(`DISTRIBUTOR_ADDRESS = "${distributorAddress}";`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
