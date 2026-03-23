// ═══════════════════════════════════════════════════════════════════
// Student Token Launchpad — Main Application Logic
// ═══════════════════════════════════════════════════════════════════

let provider = null;
let signer = null;
let userAddress = null;
let factoryContract = null;
let distributorContract = null;
let isConnecting = false;

// Local governance (off-chain for simplicity)
let proposals = JSON.parse(localStorage.getItem('proposals') || '[]');
let activityLog = JSON.parse(localStorage.getItem('activityLog') || '[]');
// Cache for token data
let allTokensCache = [];

// ── Initialization ───────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    setupNavigation();
    setupForms();
    setupMobileMenu();
    renderActivityFeed();
    renderProposals();

    // Auto-connect if previously connected
    if (window.ethereum && window.ethereum.selectedAddress) {
        connectWallet();
    }
});

// ── Wallet Connection ────────────────────────────────────────────────

document.getElementById('connectWallet').addEventListener('click', connectWallet);

async function connectWallet() {
    if (isConnecting) {
        showToast('Connection request already pending. Please open MetaMask.', 'info');
        return;
    }
    
    if (!window.ethereum) {
        showToast('Please install MetaMask to use this dApp!', 'error');
        return;
    }

    isConnecting = true;
    try {
        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        provider = new ethers.BrowserProvider(window.ethereum);
        signer = await provider.getSigner();
        userAddress = accounts[0];

        // Update UI
        document.getElementById('walletText').textContent =
            userAddress.slice(0, 6) + '...' + userAddress.slice(-4);
        document.getElementById('connectWallet').classList.add('connected');

        // Check network
        const network = await provider.getNetwork();
        const chainId = Number(network.chainId);
        if (chainId === 8119) {
            document.getElementById('networkName').textContent = 'Shardeum Testnet';
        } else if (chainId === 8118) {
            document.getElementById('networkName').textContent = 'Shardeum Mainnet';
        } else {
            document.getElementById('networkName').textContent = 'Wrong Network';
            showToast('Please switch to Shardeum network', 'error');
            addToShardeumNetwork();
        }

        // Initialize contracts
        initContracts();

        // Load data
        loadPlatformStats();
        loadAllTokens();
        loadUserDashboard();
        loadCampaigns();

        showToast('Wallet connected successfully!', 'success');

        // Listen for account/network changes
        window.ethereum.on('accountsChanged', (accs) => {
            if (accs.length === 0) {
                disconnectWallet();
            } else {
                userAddress = accs[0];
                document.getElementById('walletText').textContent =
                    userAddress.slice(0, 6) + '...' + userAddress.slice(-4);
                loadUserDashboard();
            }
        });

        window.ethereum.on('chainChanged', () => window.location.reload());
    } catch (err) {
        console.error('Wallet connection failed:', err);
        if (err.code === -32002) {
            showToast('Connection request already pending. Please open MetaMask to approve.', 'info');
        } else {
            showToast('Failed to connect wallet: ' + err.message, 'error');
        }
    } finally {
        isConnecting = false;
    }
}

function disconnectWallet() {
    provider = null;
    signer = null;
    userAddress = null;
    document.getElementById('walletText').textContent = 'Connect Wallet';
    document.getElementById('networkName').textContent = 'Not Connected';
}

async function addToShardeumNetwork() {
    try {
        await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [SHARDEUM_TESTNET]
        });
    } catch (err) {
        console.error('Failed to add network:', err);
    }
}

function initContracts() {
    if (CONTRACT_ADDRESSES.FACTORY !== "YOUR_FACTORY_ADDRESS_HERE") {
        factoryContract = new ethers.Contract(CONTRACT_ADDRESSES.FACTORY, TOKEN_FACTORY_ABI, signer);
    }
    if (CONTRACT_ADDRESSES.DISTRIBUTOR !== "YOUR_DISTRIBUTOR_ADDRESS_HERE") {
        distributorContract = new ethers.Contract(CONTRACT_ADDRESSES.DISTRIBUTOR, REWARD_DISTRIBUTOR_ABI, signer);
    }
}

// ── Navigation ───────────────────────────────────────────────────────

function setupNavigation() {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
            switchTab(link.dataset.tab);
        });
    });
}

function switchTab(tabName) {
    // Update nav
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const navBtn = document.querySelector(`[data-tab="${tabName}"]`);
    if (navBtn) navBtn.classList.add('active');

    // Update content
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    const tabEl = document.getElementById('tab-' + tabName);
    if (tabEl) tabEl.classList.add('active');

    // Close mobile menu
    document.getElementById('navLinks').classList.remove('open');

    // Load tab-specific data
    if (tabName === 'analytics') populateAnalyticsDropdown();
    if (tabName === 'leaderboard') loadLeaderboard();
    if (tabName === 'rewards') loadCampaigns();
}

function setupMobileMenu() {
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
        document.getElementById('navLinks').classList.toggle('open');
    });
}

// ── Platform Stats ───────────────────────────────────────────────────

async function loadPlatformStats() {
    if (!factoryContract) return;
    try {
        const [totalTokens, totalCreators] = await factoryContract.getPlatformStats();
        document.getElementById('statTotalTokens').textContent = totalTokens.toString();
        document.getElementById('statTotalCreators').textContent = totalCreators.toString();

        if (distributorContract) {
            const campaignCount = await distributorContract.getCampaignCount();
            document.getElementById('statTotalCampaigns').textContent = campaignCount.toString();
        }
    } catch (err) {
        console.error('Failed to load stats:', err);
    }
}

// ── Load All Tokens ──────────────────────────────────────────────────

async function loadAllTokens() {
    if (!factoryContract) return;
    try {
        const count = await factoryContract.getTokenCount();
        const total = Number(count);
        if (total === 0) return;

        const tokens = await factoryContract.getTokens(0, Math.min(total, 50));
        allTokensCache = tokens;

        renderTokenGrid(tokens, 'exploreTokenGrid');
        populateTokenDropdowns(tokens);

        // Load on-chain details for activity feed
        loadTokenActivity(tokens);
    } catch (err) {
        console.error('Failed to load tokens:', err);
    }
}

function renderTokenGrid(tokens, containerId) {
    const container = document.getElementById(containerId);
    if (!tokens || tokens.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🪙</div>
                <h3>No tokens yet</h3>
                <p>Be the first to launch a student token!</p>
                <button class="btn btn-primary" onclick="switchTab('create')">Create Token</button>
            </div>`;
        return;
    }

    container.innerHTML = tokens.map((t, i) => {
        const color = getTokenColor(i);
        const initial = t.symbol ? t.symbol[0] : '?';
        const created = t.createdAt ? new Date(Number(t.createdAt) * 1000).toLocaleDateString() : '-';
        return `
            <div class="token-card" onclick="showTokenModal(${i})">
                <div class="token-card-header">
                    <div class="token-avatar" style="background: ${color};">${initial}</div>
                    <div>
                        <div class="token-name">${escapeHtml(t.name)}</div>
                        <div class="token-symbol">${escapeHtml(t.symbol)}</div>
                    </div>
                    <span class="badge badge-category" style="margin-left:auto;">${escapeHtml(t.category || 'Other')}</span>
                </div>
                <div class="token-card-body">
                    <div class="token-meta"><span>Initial Supply</span> <strong>${formatNumber(t.initialSupply)}</strong></div>
                    <div class="token-meta"><span>Max Supply</span> <strong>${formatNumber(t.maxSupply)}</strong></div>
                    <div class="token-meta"><span>Created</span> <strong>${created}</strong></div>
                </div>
            </div>`;
    }).join('');
}

async function loadTokenActivity(tokens) {
    for (const token of tokens.slice(0, 5)) {
        addActivity('create', `Token <strong>${escapeHtml(token.name)}</strong> (${escapeHtml(token.symbol)}) launched`, token.createdAt);
    }
    renderActivityFeed();
}

// ── Token Dropdowns ──────────────────────────────────────────────────

function populateTokenDropdowns(tokens) {
    const dropdowns = [
        'transferToken', 'mintToken', 'burnToken',
        'campaignToken', 'airdropToken', 'proposalToken', 'analyticsToken'
    ];
    const options = tokens.map((t, i) =>
        `<option value="${t.tokenAddress}">${escapeHtml(t.name)} (${escapeHtml(t.symbol)})</option>`
    ).join('');

    dropdowns.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.innerHTML = '<option value="">Select a token</option>' + options;
        }
    });
}

function populateAnalyticsDropdown() {
    if (allTokensCache.length > 0) {
        populateTokenDropdowns(allTokensCache);
    }
}

// ── Create Token ─────────────────────────────────────────────────────

function setupForms() {
    // Live preview
    const nameInput = document.getElementById('tokenName');
    const symbolInput = document.getElementById('tokenSymbol');
    const supplyInput = document.getElementById('tokenSupply');
    const descInput = document.getElementById('tokenDescription');

    [nameInput, symbolInput, supplyInput].forEach(el => {
        el.addEventListener('input', updatePreview);
    });

    descInput.addEventListener('input', () => {
        document.getElementById('descCharCount').textContent = descInput.value.length;
    });

    // Create token form
    document.getElementById('createTokenForm').addEventListener('submit', handleCreateToken);
    // Transfer form
    document.getElementById('transferForm').addEventListener('submit', handleTransfer);
    // Mint form
    document.getElementById('mintForm').addEventListener('submit', handleMint);
    // Burn form
    document.getElementById('burnForm').addEventListener('submit', handleBurn);
    // Campaign form
    document.getElementById('showCreateCampaignBtn').addEventListener('click', () => {
        document.getElementById('campaignFormCard').style.display = 'block';
    });
    document.getElementById('createCampaignForm').addEventListener('submit', handleCreateCampaign);
    // Airdrop form
    document.getElementById('airdropForm').addEventListener('submit', handleAirdrop);
    // Proposal form
    document.getElementById('proposalForm').addEventListener('submit', handleCreateProposal);
}

function updatePreview() {
    const name = document.getElementById('tokenName').value || 'Your Token Name';
    const symbol = document.getElementById('tokenSymbol').value.toUpperCase() || 'SYM';
    const supply = document.getElementById('tokenSupply').value || '0';

    document.getElementById('previewName').textContent = name;
    document.getElementById('previewSymbol').textContent = symbol;
    document.getElementById('previewSupply').textContent = formatNumber(supply);
    document.getElementById('previewAvatar').textContent = symbol[0] || '?';
}

async function handleCreateToken(e) {
    e.preventDefault();
    if (!signer || !factoryContract) {
        showToast('Please connect your wallet first', 'error');
        return;
    }

    const name = document.getElementById('tokenName').value.trim();
    const symbol = document.getElementById('tokenSymbol').value.trim().toUpperCase();
    const desc = document.getElementById('tokenDescription').value.trim();
    const supply = document.getElementById('tokenSupply').value;
    const maxSupply = document.getElementById('tokenMaxSupply').value;
    const category = document.getElementById('tokenCategory').value;

    if (!name || !symbol || !supply || !maxSupply) {
        showToast('Please fill in all required fields', 'error');
        return;
    }

    if (Number(supply) > Number(maxSupply)) {
        showToast('Initial supply cannot exceed max supply', 'error');
        return;
    }

    const btn = document.getElementById('createTokenBtn');
    toggleBtnLoading(btn, true);

    try {
        const tx = await factoryContract.createToken(name, symbol, desc, supply, maxSupply, category);
        showToast('Transaction submitted! Waiting for confirmation...', 'info');
        const receipt = await tx.wait();
        showToast(`🎉 Token "${name}" (${symbol}) created successfully!`, 'success');

        // Add to activity
        addActivity('create', `Token <strong>${escapeHtml(name)}</strong> (${escapeHtml(symbol)}) launched by you`);
        renderActivityFeed();

        // Reset form
        document.getElementById('createTokenForm').reset();
        updatePreview();

        // Reload data
        loadAllTokens();
        loadPlatformStats();
        loadUserDashboard();
    } catch (err) {
        console.error('Token creation failed:', err);
        showToast('Token creation failed: ' + (err.reason || err.message), 'error');
    } finally {
        toggleBtnLoading(btn, false);
    }
}

// ── Dashboard ────────────────────────────────────────────────────────

async function loadUserDashboard() {
    if (!factoryContract || !userAddress) return;

    try {
        const tokens = await factoryContract.getTokensByCreator(userAddress);
        document.getElementById('userTokenCount').textContent = tokens.length;

        let totalHolders = 0, totalSupply = 0n, totalTransfers = 0;

        const tbody = document.getElementById('myTokensBody');
        if (tokens.length === 0) {
            tbody.innerHTML = '<tr class="empty-row"><td colspan="6">You haven\'t created any tokens yet. <a href="#" onclick="switchTab(\'create\')">Create one!</a></td></tr>';
            return;
        }

        const rows = [];
        for (const t of tokens) {
            try {
                const tokenContract = new ethers.Contract(t.tokenAddress, STUDENT_TOKEN_ABI, provider);
                const info = await tokenContract.getTokenInfo();
                const holderCount = Number(info[7]);
                const transferCount = Number(info[8]);
                const supply = info[3];
                const maxSup = info[4];

                totalHolders += holderCount;
                totalSupply += supply;
                totalTransfers += transferCount;

                rows.push(`
                    <tr>
                        <td>
                            <div style="display:flex;align-items:center;gap:8px;">
                                <div class="token-avatar" style="width:32px;height:32px;font-size:0.8rem;background:${getTokenColor(rows.length)}">${t.symbol[0]}</div>
                                <div>
                                    <div style="font-weight:600">${escapeHtml(t.name)}</div>
                                    <div style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(t.symbol)}</div>
                                </div>
                            </div>
                        </td>
                        <td>${formatTokenAmount(supply)}</td>
                        <td>${formatTokenAmount(maxSup)}</td>
                        <td>${holderCount}</td>
                        <td>${transferCount}</td>
                        <td>
                            <a href="${getExplorerUrl(t.tokenAddress)}" target="_blank" class="btn btn-outline btn-sm">Explorer ↗</a>
                        </td>
                    </tr>
                `);
            } catch (err) {
                console.error('Error loading token info:', err);
            }
        }

        tbody.innerHTML = rows.join('');
        document.getElementById('userTotalHolders').textContent = totalHolders;
        document.getElementById('userTotalSupply').textContent = formatTokenAmount(totalSupply);
        document.getElementById('userTotalTransfers').textContent = totalTransfers;
    } catch (err) {
        console.error('Failed to load dashboard:', err);
    }
}

// ── Transfer ─────────────────────────────────────────────────────────

async function handleTransfer(e) {
    e.preventDefault();
    if (!signer) { showToast('Connect wallet first', 'error'); return; }

    const tokenAddr = document.getElementById('transferToken').value;
    const to = document.getElementById('transferTo').value.trim();
    const amount = document.getElementById('transferAmount').value;

    if (!tokenAddr || !to || !amount) {
        showToast('Fill in all fields', 'error'); return;
    }

    const btn = document.getElementById('transferBtn');
    toggleBtnLoading(btn, true);

    try {
        const token = new ethers.Contract(tokenAddr, STUDENT_TOKEN_ABI, signer);
        const weiAmount = ethers.parseUnits(amount, 18);
        const tx = await token.transfer(to, weiAmount);
        showToast('Transaction submitted...', 'info');
        await tx.wait();
        showToast('Tokens transferred successfully!', 'success');
        addActivity('transfer', `Transferred <strong>${amount}</strong> tokens to ${to.slice(0, 8)}...`);
        renderActivityFeed();
        loadUserDashboard();
    } catch (err) {
        showToast('Transfer failed: ' + (err.reason || err.message), 'error');
    } finally {
        toggleBtnLoading(btn, false);
    }
}

// ── Mint ──────────────────────────────────────────────────────────────

async function handleMint(e) {
    e.preventDefault();
    if (!signer) { showToast('Connect wallet first', 'error'); return; }

    const tokenAddr = document.getElementById('mintToken').value;
    const to = document.getElementById('mintTo').value.trim();
    const amount = document.getElementById('mintAmount').value;

    if (!tokenAddr || !to || !amount) {
        showToast('Fill in all fields', 'error'); return;
    }

    const btn = document.getElementById('mintBtn');
    toggleBtnLoading(btn, true);

    try {
        const token = new ethers.Contract(tokenAddr, STUDENT_TOKEN_ABI, signer);
        const weiAmount = ethers.parseUnits(amount, 18);
        const tx = await token.mint(to, weiAmount);
        showToast('Minting...', 'info');
        await tx.wait();
        showToast('Tokens minted successfully!', 'success');
        addActivity('create', `Minted <strong>${amount}</strong> tokens`);
        renderActivityFeed();
        loadUserDashboard();
    } catch (err) {
        showToast('Mint failed: ' + (err.reason || err.message), 'error');
    } finally {
        toggleBtnLoading(btn, false);
    }
}

// ── Burn ──────────────────────────────────────────────────────────────

async function handleBurn(e) {
    e.preventDefault();
    if (!signer) { showToast('Connect wallet first', 'error'); return; }

    const tokenAddr = document.getElementById('burnToken').value;
    const amount = document.getElementById('burnAmount').value;

    if (!tokenAddr || !amount) {
        showToast('Fill in all fields', 'error'); return;
    }

    const btn = document.getElementById('burnBtn');
    toggleBtnLoading(btn, true);

    try {
        const token = new ethers.Contract(tokenAddr, STUDENT_TOKEN_ABI, signer);
        const tx = await token.burn(BigInt(amount));
        showToast('Burning...', 'info');
        await tx.wait();
        showToast('Tokens burned successfully!', 'success');
        addActivity('transfer', `Burned <strong>${amount}</strong> tokens`);
        renderActivityFeed();
        loadUserDashboard();
    } catch (err) {
        showToast('Burn failed: ' + (err.reason || err.message), 'error');
    } finally {
        toggleBtnLoading(btn, false);
    }
}

// ── Campaigns ────────────────────────────────────────────────────────

async function loadCampaigns() {
    if (!distributorContract) return;
    try {
        const count = await distributorContract.getCampaignCount();
        const total = Number(count);
        if (total === 0) return;

        const campaigns = await distributorContract.getCampaigns(0, Math.min(total, 20));
        renderCampaigns(campaigns);
    } catch (err) {
        console.error('Failed to load campaigns:', err);
    }
}

function renderCampaigns(campaigns) {
    const grid = document.getElementById('campaignsGrid');
    if (!campaigns || campaigns.length === 0) {
        grid.innerHTML = `<div class="empty-state"><div class="empty-icon">🎯</div><h3>No active campaigns</h3><p>Create a reward campaign to distribute tokens.</p></div>`;
        return;
    }

    const now = Math.floor(Date.now() / 1000);
    grid.innerHTML = campaigns.map((c, i) => {
        const isActive = c.active && now <= Number(c.endTime);
        const progress = Number(c.totalAmount) > 0
            ? Math.round(Number(c.claimedAmount) * 100 / Number(c.totalAmount))
            : 0;
        const endDate = new Date(Number(c.endTime) * 1000).toLocaleDateString();

        return `
            <div class="campaign-card">
                <div class="campaign-header">
                    <div class="campaign-title">${escapeHtml(c.title)}</div>
                    <span class="campaign-status ${isActive ? 'active' : 'ended'}">${isActive ? '🟢 Active' : '🔴 Ended'}</span>
                </div>
                <p style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:12px">${escapeHtml(c.description || '')}</p>
                <div class="campaign-progress">
                    <div class="campaign-progress-bar">
                        <div class="campaign-progress-fill" style="width:${progress}%"></div>
                    </div>
                </div>
                <div class="campaign-meta">
                    <span>${c.totalParticipants.toString()} participants</span>
                    <span>${progress}% claimed</span>
                </div>
                <div class="campaign-meta" style="margin-top:4px;">
                    <span>Ends: ${endDate}</span>
                    <span>Per claim: ${formatTokenAmount(c.maxClaimPerUser)}</span>
                </div>
                ${isActive ? `<button class="btn btn-primary btn-sm" style="margin-top:12px;width:100%" onclick="claimCampaign(${i})">🎁 Claim Reward</button>` : ''}
            </div>`;
    }).join('');
}

async function claimCampaign(campaignId) {
    if (!signer || !distributorContract) {
        showToast('Connect wallet first', 'error'); return;
    }
    try {
        const tx = await distributorContract.claimCampaignReward(campaignId);
        showToast('Claiming reward...', 'info');
        await tx.wait();
        showToast('Reward claimed successfully!', 'success');
        addActivity('reward', 'Claimed campaign reward');
        renderActivityFeed();
        loadCampaigns();
    } catch (err) {
        showToast('Claim failed: ' + (err.reason || err.message), 'error');
    }
}

async function handleCreateCampaign(e) {
    e.preventDefault();
    if (!signer || !distributorContract) {
        showToast('Connect wallet first', 'error'); return;
    }

    const tokenAddr = document.getElementById('campaignToken').value;
    const title = document.getElementById('campaignTitle').value.trim();
    const desc = document.getElementById('campaignDescription').value.trim();
    const total = document.getElementById('campaignTotal').value;
    const perUser = document.getElementById('campaignPerUser').value;
    const duration = document.getElementById('campaignDuration').value;

    if (!tokenAddr || !title || !total || !perUser) {
        showToast('Fill in all required fields', 'error'); return;
    }

    const btn = document.getElementById('createCampaignBtn');
    toggleBtnLoading(btn, true);

    try {
        // Approve tokens first
        const token = new ethers.Contract(tokenAddr, STUDENT_TOKEN_ABI, signer);
        showToast('Approving tokens...', 'info');
        const approveTx = await token.approve(CONTRACT_ADDRESSES.DISTRIBUTOR, BigInt(total));
        await approveTx.wait();

        // Create campaign
        showToast('Creating campaign...', 'info');
        const tx = await distributorContract.createCampaign(tokenAddr, title, desc, BigInt(total), BigInt(perUser), duration);
        await tx.wait();
        showToast('Campaign created successfully!', 'success');

        document.getElementById('campaignFormCard').style.display = 'none';
        document.getElementById('createCampaignForm').reset();
        addActivity('reward', `Campaign <strong>${escapeHtml(title)}</strong> created`);
        renderActivityFeed();
        loadCampaigns();
    } catch (err) {
        showToast('Campaign creation failed: ' + (err.reason || err.message), 'error');
    } finally {
        toggleBtnLoading(btn, false);
    }
}

// ── Airdrop ──────────────────────────────────────────────────────────

async function handleAirdrop(e) {
    e.preventDefault();
    if (!signer || !distributorContract) {
        showToast('Connect wallet first', 'error'); return;
    }

    const tokenAddr = document.getElementById('airdropToken').value;
    const rawText = document.getElementById('airdropRecipients').value.trim();

    if (!tokenAddr || !rawText) {
        showToast('Fill in all fields', 'error'); return;
    }

    const lines = rawText.split('\n').filter(l => l.trim());
    const recipients = [], amounts = [];
    let totalAmount = 0n;

    for (const line of lines) {
        const parts = line.split(',').map(s => s.trim());
        if (parts.length !== 2) {
            showToast('Invalid format. Use: address,amount per line', 'error'); return;
        }
        recipients.push(parts[0]);
        const amt = BigInt(parts[1]);
        amounts.push(amt);
        totalAmount += amt;
    }

    const btn = document.getElementById('airdropBtn');
    toggleBtnLoading(btn, true);

    try {
        const token = new ethers.Contract(tokenAddr, STUDENT_TOKEN_ABI, signer);
        showToast('Approving tokens...', 'info');
        const approveTx = await token.approve(CONTRACT_ADDRESSES.DISTRIBUTOR, totalAmount);
        await approveTx.wait();

        showToast('Sending airdrop...', 'info');
        const tx = await distributorContract.batchDistribute(tokenAddr, recipients, amounts);
        await tx.wait();
        showToast(`Airdrop sent to ${recipients.length} recipients!`, 'success');
        addActivity('reward', `Airdropped tokens to <strong>${recipients.length}</strong> recipients`);
        renderActivityFeed();
    } catch (err) {
        showToast('Airdrop failed: ' + (err.reason || err.message), 'error');
    } finally {
        toggleBtnLoading(btn, false);
    }
}

// ── Leaderboard ──────────────────────────────────────────────────────

async function loadLeaderboard() {
    if (!factoryContract || allTokensCache.length === 0) return;

    try {
        const tokenData = [];
        for (const t of allTokensCache) {
            try {
                const tokenContract = new ethers.Contract(t.tokenAddress, STUDENT_TOKEN_ABI, provider);
                const info = await tokenContract.getTokenInfo();
                tokenData.push({
                    name: t.name,
                    symbol: t.symbol,
                    creator: t.creator,
                    holderCount: Number(info[7]),
                    transferCount: Number(info[8]),
                    totalSupply: info[3],
                    address: t.tokenAddress
                });
            } catch (e) { /* skip */ }
        }

        // Top by holders
        const byHolders = [...tokenData].sort((a, b) => b.holderCount - a.holderCount);
        document.getElementById('topByHolders').innerHTML = renderLeaderboardList(byHolders, 'holderCount', 'holders');

        // Top by transfers
        const byTransfers = [...tokenData].sort((a, b) => b.transferCount - a.transferCount);
        document.getElementById('topByTransfers').innerHTML = renderLeaderboardList(byTransfers, 'transferCount', 'transfers');

        // Top by supply
        const bySupply = [...tokenData].sort((a, b) => Number(b.totalSupply - a.totalSupply));
        document.getElementById('topBySupply').innerHTML = renderLeaderboardList(bySupply, 'totalSupply', 'tokens', true);

        // Top creators (by number of tokens)
        const creatorMap = {};
        for (const t of allTokensCache) {
            const addr = t.creator;
            creatorMap[addr] = (creatorMap[addr] || 0) + 1;
        }
        const creatorList = Object.entries(creatorMap)
            .sort((a, b) => b[1] - a[1])
            .map(([addr, count]) => ({ name: addr.slice(0, 8) + '...' + addr.slice(-4), symbol: '', value: count }));

        document.getElementById('topCreators').innerHTML = creatorList.length
            ? creatorList.map((c, i) => `
                <div class="leaderboard-item">
                    <div class="leaderboard-rank ${getRankClass(i)}">${i + 1}</div>
                    <div class="leaderboard-info">
                        <div class="leaderboard-name">${c.name}</div>
                    </div>
                    <div class="leaderboard-value">${c.value} tokens</div>
                </div>`).join('')
            : '<div class="empty-state small"><p>No creator data yet.</p></div>';
    } catch (err) {
        console.error('Leaderboard error:', err);
    }
}

function renderLeaderboardList(items, key, unit, isWei = false) {
    if (items.length === 0) return '<div class="empty-state small"><p>No data yet.</p></div>';
    return items.slice(0, 10).map((t, i) => `
        <div class="leaderboard-item">
            <div class="leaderboard-rank ${getRankClass(i)}">${i + 1}</div>
            <div class="leaderboard-info">
                <div class="leaderboard-name">${escapeHtml(t.name)}</div>
                <div class="leaderboard-detail">${escapeHtml(t.symbol)}</div>
            </div>
            <div class="leaderboard-value">${isWei ? formatTokenAmount(t[key]) : t[key]} ${unit}</div>
        </div>
    `).join('');
}

function getRankClass(index) {
    if (index === 0) return 'gold';
    if (index === 1) return 'silver';
    if (index === 2) return 'bronze';
    return 'normal';
}

// ── Governance (Off-chain / Local) ───────────────────────────────────

function handleCreateProposal(e) {
    e.preventDefault();
    const token = document.getElementById('proposalToken').value;
    const title = document.getElementById('proposalTitle').value.trim();
    const desc = document.getElementById('proposalDesc').value.trim();
    const optionsStr = document.getElementById('proposalOptions').value.trim();
    const duration = Number(document.getElementById('proposalDuration').value);

    if (!token || !title || !optionsStr) {
        showToast('Fill in all fields', 'error'); return;
    }

    const options = optionsStr.split(',').map(o => o.trim()).filter(o => o);
    const proposal = {
        id: Date.now(),
        tokenAddress: token,
        tokenName: getTokenNameByAddr(token),
        title,
        description: desc,
        options: options.map(o => ({ label: o, votes: 0 })),
        creator: userAddress,
        createdAt: Date.now(),
        endsAt: Date.now() + duration * 3600 * 1000,
        voters: {}
    };

    proposals.push(proposal);
    localStorage.setItem('proposals', JSON.stringify(proposals));
    document.getElementById('proposalForm').reset();
    document.getElementById('proposalOptions').value = 'Yes, No';
    showToast('Proposal created!', 'success');
    addActivity('create', `Governance proposal: <strong>${escapeHtml(title)}</strong>`);
    renderActivityFeed();
    renderProposals();
}

function renderProposals() {
    const container = document.getElementById('proposalsList');
    if (proposals.length === 0) {
        container.innerHTML = `<div class="empty-state"><div class="empty-icon">🗳️</div><h3>No proposals yet</h3><p>Create the first governance proposal.</p></div>`;
        return;
    }

    const now = Date.now();
    container.innerHTML = proposals.slice().reverse().map(p => {
        const isActive = now <= p.endsAt;
        const totalVotes = p.options.reduce((s, o) => s + o.votes, 0);
        const hasVoted = p.voters && p.voters[userAddress];
        const ends = new Date(p.endsAt).toLocaleString();

        return `
            <div class="proposal-card">
                <div class="proposal-header">
                    <div class="proposal-title">${escapeHtml(p.title)}</div>
                    <span class="campaign-status ${isActive ? 'active' : 'ended'}">${isActive ? '🟢 Active' : '🔴 Ended'}</span>
                </div>
                <div class="proposal-desc">${escapeHtml(p.description || '')}</div>
                <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px;">Token: ${escapeHtml(p.tokenName || p.tokenAddress?.slice(0, 10) + '...')}</div>
                <div class="proposal-options">
                    ${p.options.map((o, oi) => {
                        const pct = totalVotes > 0 ? Math.round(o.votes * 100 / totalVotes) : 0;
                        const isVoted = hasVoted === oi;
                        return `
                            <div class="proposal-option ${isVoted ? 'voted' : ''}" onclick="${isActive && !hasVoted && hasVoted !== 0 ? `voteProposal(${p.id}, ${oi})` : ''}">
                                <span style="min-width:60px;font-weight:500">${escapeHtml(o.label)}</span>
                                <div class="proposal-option-bar">
                                    <div class="proposal-option-fill" style="width:${pct}%"></div>
                                </div>
                                <span class="proposal-option-pct">${pct}%</span>
                                <span style="font-size:0.75rem;color:var(--text-muted)">(${o.votes})</span>
                            </div>`;
                    }).join('')}
                </div>
                <div class="proposal-meta">
                    <span>Total votes: ${totalVotes}</span>
                    <span>${isActive ? 'Ends: ' + ends : 'Ended'}</span>
                </div>
            </div>`;
    }).join('');
}

function voteProposal(proposalId, optionIndex) {
    if (!userAddress) { showToast('Connect wallet first', 'error'); return; }

    const proposal = proposals.find(p => p.id === proposalId);
    if (!proposal) return;

    if (proposal.voters[userAddress] !== undefined) {
        showToast('You already voted on this proposal', 'error'); return;
    }

    proposal.options[optionIndex].votes++;
    proposal.voters[userAddress] = optionIndex;
    localStorage.setItem('proposals', JSON.stringify(proposals));
    showToast('Vote recorded!', 'success');
    renderProposals();
}

function getTokenNameByAddr(addr) {
    const found = allTokensCache.find(t => t.tokenAddress === addr);
    return found ? `${found.name} (${found.symbol})` : addr.slice(0, 10) + '...';
}

// ── Analytics ────────────────────────────────────────────────────────

async function analyzeToken() {
    const tokenAddr = document.getElementById('analyticsToken').value;
    if (!tokenAddr) { showToast('Select a token to analyze', 'error'); return; }
    if (!provider) { showToast('Connect wallet first', 'error'); return; }

    document.getElementById('analyticsContent').style.display = 'block';

    try {
        const token = new ethers.Contract(tokenAddr, STUDENT_TOKEN_ABI, provider);
        const info = await token.getTokenInfo();

        const [name, symbol, description, totalSupply, maxSupply, creator, createdAt, holderCount, transferCount] = info;

        document.getElementById('analyticsTokenName').textContent = name;
        document.getElementById('analyticsTokenSymbol').textContent = symbol;
        document.getElementById('analyticsTokenDesc').textContent = description || 'No description provided';
        document.getElementById('analyticsAvatar').textContent = symbol[0];
        document.getElementById('analyticsTotalSupply').textContent = formatTokenAmount(totalSupply);
        document.getElementById('analyticsMaxSupply').textContent = formatTokenAmount(maxSupply);
        document.getElementById('analyticsHolders').textContent = holderCount.toString();
        document.getElementById('analyticsTransfers').textContent = transferCount.toString();

        // Supply bar
        const pct = Number(maxSupply) > 0 ? Number(totalSupply * 100n / maxSupply) : 0;
        document.getElementById('supplyBarFill').style.width = pct + '%';
        document.getElementById('supplyMinted').textContent = formatTokenAmount(totalSupply);
        document.getElementById('supplyRemaining').textContent = formatTokenAmount(maxSupply - totalSupply);

        // Holders
        const count = Number(holderCount);
        if (count > 0) {
            const holders = await token.getHolders(0, Math.min(count, 20));
            const holderList = document.getElementById('holderList');
            let html = '';
            for (const addr of holders) {
                const bal = await token.balanceOf(addr);
                const pctHold = Number(totalSupply) > 0 ? (Number(bal) * 100 / Number(totalSupply)).toFixed(1) : 0;
                html += `
                    <div class="holder-item">
                        <span class="holder-address">${addr.slice(0, 8)}...${addr.slice(-6)}</span>
                        <span class="holder-balance">${formatTokenAmount(bal)}</span>
                        <span class="holder-pct">${pctHold}%</span>
                    </div>`;
            }
            holderList.innerHTML = html;
        } else {
            document.getElementById('holderList').innerHTML = '<p class="muted">No holders yet.</p>';
        }
    } catch (err) {
        console.error('Analytics error:', err);
        showToast('Failed to load analytics: ' + err.message, 'error');
    }
}

// ── Token Modal ──────────────────────────────────────────────────────

async function showTokenModal(index) {
    const t = allTokensCache[index];
    if (!t) return;

    document.getElementById('modalTokenName').textContent = t.name;
    document.getElementById('modalTokenSymbol').textContent = t.symbol;
    document.getElementById('modalTokenDesc').textContent = t.description || 'No description';
    document.getElementById('modalTokenAddress').textContent = t.tokenAddress;
    document.getElementById('modalTokenCreator').textContent = t.creator;
    document.getElementById('modalAvatar').textContent = t.symbol[0];
    document.getElementById('modalCategory').textContent = t.category || 'Other';
    document.getElementById('modalCreated').textContent = t.createdAt
        ? new Date(Number(t.createdAt) * 1000).toLocaleDateString() : '-';
    document.getElementById('modalExplorerLink').href = getExplorerUrl(t.tokenAddress);

    // Load on-chain data
    if (provider) {
        try {
            const token = new ethers.Contract(t.tokenAddress, STUDENT_TOKEN_ABI, provider);
            const info = await token.getTokenInfo();
            document.getElementById('modalTotalSupply').textContent = formatTokenAmount(info[3]);
            document.getElementById('modalMaxSupply').textContent = formatTokenAmount(info[4]);
            document.getElementById('modalHolders').textContent = info[7].toString();

            if (userAddress) {
                const bal = await token.balanceOf(userAddress);
                document.getElementById('modalBalance').textContent = formatTokenAmount(bal);
            }
        } catch (err) {
            console.error('Modal data error:', err);
        }
    }

    // Set analytics token
    const analyticsSelect = document.getElementById('analyticsToken');
    if (analyticsSelect) analyticsSelect.value = t.tokenAddress;

    document.getElementById('tokenModal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('tokenModal').style.display = 'none';
}

// Close modal on overlay click
document.addEventListener('click', (e) => {
    if (e.target.id === 'tokenModal') closeModal();
});

// ── Activity Feed ────────────────────────────────────────────────────

function addActivity(type, text, timestamp) {
    const ts = timestamp ? Number(timestamp) * 1000 : Date.now();
    activityLog.unshift({ type, text, timestamp: ts });
    if (activityLog.length > 50) activityLog.pop();
    localStorage.setItem('activityLog', JSON.stringify(activityLog));
}

function renderActivityFeed() {
    const feed = document.getElementById('activityFeed');
    if (activityLog.length === 0) {
        feed.innerHTML = '<div class="empty-state small"><p>Activity will appear here when tokens are created and transferred.</p></div>';
        return;
    }

    feed.innerHTML = activityLog.slice(0, 20).map(a => {
        const iconMap = { create: '🚀', transfer: '💸', reward: '🎁' };
        const timeAgo = getTimeAgo(a.timestamp);
        return `
            <div class="activity-item">
                <div class="activity-icon ${a.type}">${iconMap[a.type] || '📌'}</div>
                <div class="activity-text">${a.text}</div>
                <div class="activity-time">${timeAgo}</div>
            </div>`;
    }).join('');
}

// ── Utilities ────────────────────────────────────────────────────────

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = { success: '✅', error: '❌', info: 'ℹ️' };
    toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span> ${message}`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

function toggleBtnLoading(btn, loading) {
    const content = btn.querySelector('.btn-content');
    const loadEl = btn.querySelector('.btn-loading');
    if (content) content.style.display = loading ? 'none' : 'inline-flex';
    if (loadEl) loadEl.style.display = loading ? 'inline-flex' : 'none';
    btn.disabled = loading;
}

function formatNumber(num) {
    const n = Number(num);
    if (isNaN(n)) return '0';
    return n.toLocaleString();
}

function formatTokenAmount(wei) {
    try {
        const val = ethers.formatUnits(wei, 18);
        const num = parseFloat(val);
        if (num >= 1_000_000) return (num / 1_000_000).toFixed(2) + 'M';
        if (num >= 1_000) return (num / 1_000).toFixed(2) + 'K';
        return num.toLocaleString(undefined, { maximumFractionDigits: 2 });
    } catch {
        return '0';
    }
}

function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function getExplorerUrl(address) {
    return `https://explorer-mezame.shardeum.org/address/${address}`;
}

function getTimeAgo(timestamp) {
    const diff = Date.now() - timestamp;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + 'm ago';
    const hours = Math.floor(mins / 60);
    if (hours < 24) return hours + 'h ago';
    const days = Math.floor(hours / 24);
    return days + 'd ago';
}

const TOKEN_COLORS = [
    'linear-gradient(135deg, #6366f1, #8b5cf6)',
    'linear-gradient(135deg, #ec4899, #f43f5e)',
    'linear-gradient(135deg, #06b6d4, #0ea5e9)',
    'linear-gradient(135deg, #10b981, #34d399)',
    'linear-gradient(135deg, #f59e0b, #f97316)',
    'linear-gradient(135deg, #8b5cf6, #a855f7)',
    'linear-gradient(135deg, #ef4444, #dc2626)',
    'linear-gradient(135deg, #14b8a6, #06b6d4)',
];

function getTokenColor(index) {
    return TOKEN_COLORS[index % TOKEN_COLORS.length];
}
