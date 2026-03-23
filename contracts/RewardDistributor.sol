// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./StudentToken.sol";
import "./TokenFactory.sol";

/// @title RewardDistributor - Distribute and claim token rewards
/// @notice Supports batch airdrops, claimable rewards, and campaign management
contract RewardDistributor {
    struct Campaign {
        address tokenAddress;
        address creator;
        string title;
        string description;
        uint256 totalAmount;
        uint256 claimedAmount;
        uint256 maxClaimPerUser;
        uint256 startTime;
        uint256 endTime;
        bool active;
        uint256 totalParticipants;
    }

    Campaign[] public campaigns;
    // campaignId => user => claimed amount
    mapping(uint256 => mapping(address => uint256)) public userClaimed;
    // campaignId => user => has participated
    mapping(uint256 => mapping(address => bool)) public hasParticipated;
    // user => list of campaign IDs they participated in
    mapping(address => uint256[]) public userCampaigns;

    // Direct pending rewards: token => user => amount
    mapping(address => mapping(address => uint256)) public pendingRewards;

    TokenFactory public factory;

    event CampaignCreated(uint256 indexed campaignId, address indexed token, address indexed creator, string title, uint256 totalAmount);
    event RewardClaimed(uint256 indexed campaignId, address indexed user, uint256 amount);
    event RewardsDistributed(address indexed token, address indexed from, uint256 recipientCount, uint256 totalAmount);
    event DirectRewardAllocated(address indexed token, address indexed user, uint256 amount);
    event DirectRewardClaimed(address indexed token, address indexed user, uint256 amount);

    constructor(address _factory) {
        factory = TokenFactory(_factory);
    }

    // ── Campaigns ────────────────────────────────────────────────────────────

    /// @notice Create a reward campaign (creator must approve tokens first)
    function createCampaign(
        address _token,
        string memory _title,
        string memory _description,
        uint256 _totalAmount,
        uint256 _maxClaimPerUser,
        uint256 _durationDays
    ) external returns (uint256) {
        require(factory.isRegisteredToken(_token), "Token not registered");
        require(_totalAmount > 0, "Amount must be > 0");

        // Transfer tokens from creator to this contract
        StudentToken token = StudentToken(_token);
        require(token.transferFrom(msg.sender, address(this), _totalAmount), "Transfer failed");

        campaigns.push(Campaign({
            tokenAddress: _token,
            creator: msg.sender,
            title: _title,
            description: _description,
            totalAmount: _totalAmount,
            claimedAmount: 0,
            maxClaimPerUser: _maxClaimPerUser,
            startTime: block.timestamp,
            endTime: block.timestamp + (_durationDays * 1 days),
            active: true,
            totalParticipants: 0
        }));

        uint256 campaignId = campaigns.length - 1;
        emit CampaignCreated(campaignId, _token, msg.sender, _title, _totalAmount);
        return campaignId;
    }

    /// @notice Claim rewards from a campaign
    function claimCampaignReward(uint256 _campaignId) external {
        Campaign storage campaign = campaigns[_campaignId];
        require(campaign.active, "Campaign inactive");
        require(block.timestamp >= campaign.startTime, "Not started");
        require(block.timestamp <= campaign.endTime, "Campaign ended");
        require(!hasParticipated[_campaignId][msg.sender], "Already claimed");

        uint256 amount = campaign.maxClaimPerUser;
        require(campaign.claimedAmount + amount <= campaign.totalAmount, "Campaign exhausted");

        campaign.claimedAmount += amount;
        campaign.totalParticipants++;
        hasParticipated[_campaignId][msg.sender] = true;
        userClaimed[_campaignId][msg.sender] = amount;
        userCampaigns[msg.sender].push(_campaignId);

        StudentToken token = StudentToken(campaign.tokenAddress);
        require(token.transfer(msg.sender, amount), "Transfer failed");

        emit RewardClaimed(_campaignId, msg.sender, amount);
    }

    // ── Batch Airdrop ────────────────────────────────────────────────────────

    /// @notice Distribute tokens to multiple recipients (sender must approve first)
    function batchDistribute(
        address _token,
        address[] calldata _recipients,
        uint256[] calldata _amounts
    ) external {
        require(_recipients.length == _amounts.length, "Length mismatch");
        require(_recipients.length > 0, "No recipients");

        StudentToken token = StudentToken(_token);
        uint256 total = 0;
        for (uint256 i = 0; i < _amounts.length; i++) {
            total += _amounts[i];
        }

        require(token.transferFrom(msg.sender, address(this), total), "Transfer failed");

        for (uint256 i = 0; i < _recipients.length; i++) {
            require(token.transfer(_recipients[i], _amounts[i]), "Airdrop transfer failed");
        }

        emit RewardsDistributed(_token, msg.sender, _recipients.length, total);
    }

    // ── Direct Rewards ───────────────────────────────────────────────────────

    /// @notice Allocate claimable rewards for users (sender must approve first)
    function allocateRewards(
        address _token,
        address[] calldata _users,
        uint256[] calldata _amounts
    ) external {
        require(_users.length == _amounts.length, "Length mismatch");

        StudentToken token = StudentToken(_token);
        uint256 total = 0;
        for (uint256 i = 0; i < _amounts.length; i++) {
            total += _amounts[i];
        }

        require(token.transferFrom(msg.sender, address(this), total), "Transfer failed");

        for (uint256 i = 0; i < _users.length; i++) {
            pendingRewards[_token][_users[i]] += _amounts[i];
            emit DirectRewardAllocated(_token, _users[i], _amounts[i]);
        }
    }

    /// @notice Claim pending direct rewards
    function claimDirectReward(address _token) external {
        uint256 amount = pendingRewards[_token][msg.sender];
        require(amount > 0, "No pending rewards");

        pendingRewards[_token][msg.sender] = 0;
        StudentToken token = StudentToken(_token);
        require(token.transfer(msg.sender, amount), "Transfer failed");

        emit DirectRewardClaimed(_token, msg.sender, amount);
    }

    // ── View Functions ───────────────────────────────────────────────────────

    function getCampaignCount() external view returns (uint256) {
        return campaigns.length;
    }

    function getCampaigns(uint256 offset, uint256 limit) external view returns (Campaign[] memory) {
        uint256 end = offset + limit;
        if (end > campaigns.length) end = campaigns.length;
        if (offset >= campaigns.length) return new Campaign[](0);
        uint256 length = end - offset;
        Campaign[] memory result = new Campaign[](length);
        for (uint256 i = 0; i < length; i++) {
            result[i] = campaigns[offset + i];
        }
        return result;
    }

    function getUserCampaigns(address _user) external view returns (uint256[] memory) {
        return userCampaigns[_user];
    }
}
