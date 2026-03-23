// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./StudentToken.sol";

/// @title TokenFactory - Deploy and manage StudentToken instances
/// @notice Central registry for all launched student tokens on the platform
contract TokenFactory {
    struct TokenInfo {
        address tokenAddress;
        string name;
        string symbol;
        string description;
        address creator;
        uint256 initialSupply;
        uint256 maxSupply;
        uint256 createdAt;
        string category;
    }

    TokenInfo[] public allTokens;
    mapping(address => uint256[]) public creatorTokenIndices;
    mapping(address => bool) public isRegisteredToken;

    uint256 public totalTokensCreated;
    uint256 public totalCreators;
    mapping(address => bool) private _isCreator;

    event TokenCreated(
        address indexed tokenAddress,
        string name,
        string symbol,
        address indexed creator,
        uint256 initialSupply,
        uint256 maxSupply,
        uint256 timestamp,
        string category
    );

    /// @notice Deploy a new StudentToken
    function createToken(
        string memory _name,
        string memory _symbol,
        string memory _description,
        uint256 _initialSupply,
        uint256 _maxSupply,
        string memory _category
    ) external returns (address) {
        require(bytes(_name).length > 0, "Name required");
        require(bytes(_symbol).length > 0, "Symbol required");
        require(_initialSupply > 0, "Initial supply must be > 0");
        require(_maxSupply >= _initialSupply, "Max supply must be >= initial supply");

        StudentToken token = new StudentToken(
            _name,
            _symbol,
            _description,
            _initialSupply,
            _maxSupply,
            msg.sender
        );

        address tokenAddr = address(token);

        allTokens.push(TokenInfo({
            tokenAddress: tokenAddr,
            name: _name,
            symbol: _symbol,
            description: _description,
            creator: msg.sender,
            initialSupply: _initialSupply,
            maxSupply: _maxSupply,
            createdAt: block.timestamp,
            category: _category
        }));

        uint256 index = allTokens.length - 1;
        creatorTokenIndices[msg.sender].push(index);
        isRegisteredToken[tokenAddr] = true;
        totalTokensCreated++;

        if (!_isCreator[msg.sender]) {
            _isCreator[msg.sender] = true;
            totalCreators++;
        }

        emit TokenCreated(tokenAddr, _name, _symbol, msg.sender, _initialSupply, _maxSupply, block.timestamp, _category);

        return tokenAddr;
    }

    /// @notice Get all tokens (paginated)
    function getTokens(uint256 offset, uint256 limit) external view returns (TokenInfo[] memory) {
        uint256 end = offset + limit;
        if (end > allTokens.length) end = allTokens.length;
        if (offset >= allTokens.length) {
            return new TokenInfo[](0);
        }
        uint256 length = end - offset;
        TokenInfo[] memory result = new TokenInfo[](length);
        for (uint256 i = 0; i < length; i++) {
            result[i] = allTokens[offset + i];
        }
        return result;
    }

    /// @notice Get tokens created by a specific address
    function getTokensByCreator(address _creator) external view returns (TokenInfo[] memory) {
        uint256[] memory indices = creatorTokenIndices[_creator];
        TokenInfo[] memory result = new TokenInfo[](indices.length);
        for (uint256 i = 0; i < indices.length; i++) {
            result[i] = allTokens[indices[i]];
        }
        return result;
    }

    /// @notice Get total number of tokens
    function getTokenCount() external view returns (uint256) {
        return allTokens.length;
    }

    /// @notice Get platform stats
    function getPlatformStats() external view returns (
        uint256 _totalTokens,
        uint256 _totalCreators
    ) {
        return (totalTokensCreated, totalCreators);
    }
}
