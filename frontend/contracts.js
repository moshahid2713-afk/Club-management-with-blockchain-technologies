// ═══════════════════════════════════════════════════════════════════
// Contract ABIs and addresses for Student Token Launchpad
// Update CONTRACT_ADDRESSES after deploying with deploy-launchpad.js
// ═══════════════════════════════════════════════════════════════════

// ── IMPORTANT: Update these after deployment ──
const CONTRACT_ADDRESSES = {
    FACTORY: "YOUR_FACTORY_ADDRESS_HERE",
    DISTRIBUTOR: "YOUR_DISTRIBUTOR_ADDRESS_HERE"
};

const SHARDEUM_TESTNET = {
    chainId: "0x1FB7",  // 8119
    chainName: "Shardeum Testnet (Mezame)",
    rpcUrls: ["https://api-mezame.shardeum.org"],
    nativeCurrency: { name: "SHM", symbol: "SHM", decimals: 18 },
    blockExplorerUrls: ["https://explorer-mezame.shardeum.org"]
};

// ── StudentToken ABI ──
const STUDENT_TOKEN_ABI = [
    "function name() view returns (string)",
    "function symbol() view returns (string)",
    "function description() view returns (string)",
    "function decimals() view returns (uint8)",
    "function totalSupply() view returns (uint256)",
    "function maxSupply() view returns (uint256)",
    "function creator() view returns (address)",
    "function createdAt() view returns (uint256)",
    "function transferCount() view returns (uint256)",
    "function balanceOf(address) view returns (uint256)",
    "function allowance(address, address) view returns (uint256)",
    "function getHolderCount() view returns (uint256)",
    "function getHolders(uint256 offset, uint256 limit) view returns (address[])",
    "function getTokenInfo() view returns (string, string, string, uint256, uint256, address, uint256, uint256, uint256)",
    "function transfer(address to, uint256 amount) returns (bool)",
    "function approve(address spender, uint256 amount) returns (bool)",
    "function transferFrom(address from, address to, uint256 amount) returns (bool)",
    "function mint(address to, uint256 amount)",
    "function burn(uint256 amount)",
    "event Transfer(address indexed from, address indexed to, uint256 value)",
    "event Mint(address indexed to, uint256 amount)",
    "event Burn(address indexed from, uint256 amount)"
];

// ── TokenFactory ABI ──
const TOKEN_FACTORY_ABI = [
    "function createToken(string _name, string _symbol, string _description, uint256 _initialSupply, uint256 _maxSupply, string _category) returns (address)",
    "function getTokens(uint256 offset, uint256 limit) view returns (tuple(address tokenAddress, string name, string symbol, string description, address creator, uint256 initialSupply, uint256 maxSupply, uint256 createdAt, string category)[])",
    "function getTokensByCreator(address _creator) view returns (tuple(address tokenAddress, string name, string symbol, string description, address creator, uint256 initialSupply, uint256 maxSupply, uint256 createdAt, string category)[])",
    "function getTokenCount() view returns (uint256)",
    "function getPlatformStats() view returns (uint256 _totalTokens, uint256 _totalCreators)",
    "function totalTokensCreated() view returns (uint256)",
    "function totalCreators() view returns (uint256)",
    "function isRegisteredToken(address) view returns (bool)",
    "event TokenCreated(address indexed tokenAddress, string name, string symbol, address indexed creator, uint256 initialSupply, uint256 maxSupply, uint256 timestamp, string category)"
];

// ── RewardDistributor ABI ──
const REWARD_DISTRIBUTOR_ABI = [
    "function createCampaign(address _token, string _title, string _description, uint256 _totalAmount, uint256 _maxClaimPerUser, uint256 _durationDays) returns (uint256)",
    "function claimCampaignReward(uint256 _campaignId)",
    "function batchDistribute(address _token, address[] _recipients, uint256[] _amounts)",
    "function allocateRewards(address _token, address[] _users, uint256[] _amounts)",
    "function claimDirectReward(address _token)",
    "function getCampaignCount() view returns (uint256)",
    "function getCampaigns(uint256 offset, uint256 limit) view returns (tuple(address tokenAddress, address creator, string title, string description, uint256 totalAmount, uint256 claimedAmount, uint256 maxClaimPerUser, uint256 startTime, uint256 endTime, bool active, uint256 totalParticipants)[])",
    "function getUserCampaigns(address _user) view returns (uint256[])",
    "function pendingRewards(address token, address user) view returns (uint256)",
    "function hasParticipated(uint256 campaignId, address user) view returns (bool)",
    "event CampaignCreated(uint256 indexed campaignId, address indexed token, address indexed creator, string title, uint256 totalAmount)",
    "event RewardClaimed(uint256 indexed campaignId, address indexed user, uint256 amount)",
    "event RewardsDistributed(address indexed token, address indexed from, uint256 recipientCount, uint256 totalAmount)"
];
