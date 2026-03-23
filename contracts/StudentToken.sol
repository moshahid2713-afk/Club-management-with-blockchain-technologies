// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title StudentToken - ERC-20 token for student communities on Shardeum
/// @notice Each community/club deploys their own StudentToken via the TokenFactory
contract StudentToken {
    string public name;
    string public symbol;
    string public description;
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    uint256 public maxSupply;
    address public creator;
    uint256 public createdAt;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    // Track holders for analytics
    address[] private _holders;
    mapping(address => bool) private _isHolder;
    uint256 public transferCount;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event Mint(address indexed to, uint256 amount);
    event Burn(address indexed from, uint256 amount);

    modifier onlyCreator() {
        require(msg.sender == creator, "StudentToken: caller is not the creator");
        _;
    }

    constructor(
        string memory _name,
        string memory _symbol,
        string memory _description,
        uint256 _initialSupply,
        uint256 _maxSupply,
        address _creator
    ) {
        require(_initialSupply <= _maxSupply, "Initial supply exceeds max supply");
        name = _name;
        symbol = _symbol;
        description = _description;
        maxSupply = _maxSupply * 10 ** decimals;
        creator = _creator;
        createdAt = block.timestamp;
        _mint(_creator, _initialSupply * 10 ** decimals);
    }

    // ── ERC-20 Core ──────────────────────────────────────────────────────────

    function transfer(address to, uint256 amount) external returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        require(allowed >= amount, "StudentToken: insufficient allowance");
        allowance[from][msg.sender] = allowed - amount;
        _transfer(from, to, amount);
        return true;
    }

    // ── Mint & Burn ──────────────────────────────────────────────────────────

    function mint(address to, uint256 amount) external onlyCreator {
        require(totalSupply + amount <= maxSupply, "StudentToken: exceeds max supply");
        _mint(to, amount);
    }

    function burn(uint256 amount) external {
        require(balanceOf[msg.sender] >= amount, "StudentToken: burn amount exceeds balance");
        balanceOf[msg.sender] -= amount;
        totalSupply -= amount;
        emit Burn(msg.sender, amount);
        emit Transfer(msg.sender, address(0), amount);
    }

    // ── View Functions ───────────────────────────────────────────────────────

    function getHolderCount() external view returns (uint256) {
        return _holders.length;
    }

    function getHolders(uint256 offset, uint256 limit) external view returns (address[] memory) {
        uint256 end = offset + limit;
        if (end > _holders.length) end = _holders.length;
        uint256 length = end - offset;
        address[] memory result = new address[](length);
        for (uint256 i = 0; i < length; i++) {
            result[i] = _holders[offset + i];
        }
        return result;
    }

    function getTokenInfo() external view returns (
        string memory _name,
        string memory _symbol,
        string memory _description,
        uint256 _totalSupply,
        uint256 _maxSupply,
        address _creator,
        uint256 _createdAt,
        uint256 _holderCount,
        uint256 _transferCount
    ) {
        return (name, symbol, description, totalSupply, maxSupply, creator, createdAt, _holders.length, transferCount);
    }

    // ── Internal ─────────────────────────────────────────────────────────────

    function _transfer(address from, address to, uint256 amount) internal {
        require(to != address(0), "StudentToken: transfer to zero address");
        require(balanceOf[from] >= amount, "StudentToken: insufficient balance");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        transferCount++;

        // Track holders
        if (!_isHolder[to] && balanceOf[to] > 0) {
            _isHolder[to] = true;
            _holders.push(to);
        }

        emit Transfer(from, to, amount);
    }

    function _mint(address to, uint256 amount) internal {
        require(to != address(0), "StudentToken: mint to zero address");
        totalSupply += amount;
        balanceOf[to] += amount;

        if (!_isHolder[to]) {
            _isHolder[to] = true;
            _holders.push(to);
        }

        emit Mint(to, amount);
        emit Transfer(address(0), to, amount);
    }
}
