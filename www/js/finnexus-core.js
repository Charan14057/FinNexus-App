/**
 * FinNexus Core Logic Engine (Copilot Version)
 * Shared local-first helpers for storage, defender, budget intelligence, UI modals and demo mode.
 */
(function () {
    const DEFAULT_CATEGORIES = [
        { name: 'Food', limit: 0, icon: 'restaurant' },
        { name: 'Shopping', limit: 0, icon: 'shopping_bag' },
        { name: 'Travel', limit: 0, icon: 'commute' },
        { name: 'Bills', limit: 0, icon: 'receipt_long' }
    ];

    const STORAGE = {
        ACTIVE_USER: 'fn_user',
        BLACKLIST_CACHE: 'fn_blacklist_cache',
        CUSTOM_BLACKLIST: 'fn_custom_blacklist',
        TRUSTED_MERCHANTS: 'fn_trusted_merchants',
        PENDING_PAYMENT: 'fn_pending_payment',
        LAST_SETTLEMENT: 'fn_last_settlement'
    };

    function safeJSONParse(value, fallback) {
        try {
            return JSON.parse(value);
        } catch {
            return fallback;
        }
    }

    const FinNexus = {
        blacklist: [],
        uiReady: false,

        init: async function () {
            if (this._ready) return;
            this._ready = true;

            await this.loadBlacklist();
            this.initUI();
            this.applyPageTransitions();
        },

        loadBlacklist: async function () {
            const fallback = [{ id: 'scam@upi', name: 'Scammer', reason: 'Local failsafe' }];
            let sourceData = fallback;

            try {
                const resp = await fetch('assets/data/blacklist.json');
                if (!resp.ok) throw new Error('blacklist fetch failed');
                sourceData = await resp.json();
                localStorage.setItem(STORAGE.BLACKLIST_CACHE, JSON.stringify(sourceData));
            } catch (e) {
                sourceData = safeJSONParse(localStorage.getItem(STORAGE.BLACKLIST_CACHE), fallback);
            }

            const custom = this.getCustomBlacklist();
            const combined = [...sourceData, ...custom];
            const unique = new Map();
            combined.forEach(item => {
                if (!item || !item.id) return;
                unique.set(item.id.toLowerCase(), {
                    id: item.id,
                    name: item.name || 'Unknown threat',
                    reason: item.reason || 'Reported threat'
                });
            });

            this.blacklist = Array.from(unique.values());
            return this.blacklist;
        },

        formatINR: function (amount) {
            const value = Number(amount || 0);
            return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        },

        // Storage helpers
        getActiveUser: function () {
            return localStorage.getItem(STORAGE.ACTIVE_USER);
        },

        setActiveUser: function (mobile) {
            localStorage.setItem(STORAGE.ACTIVE_USER, String(mobile || '').trim());
        },

        clearActiveUser: function () {
            localStorage.removeItem(STORAGE.ACTIVE_USER);
        },

        profileKey: function (user) {
            return `profile_${user}`;
        },

        getProfile: function (user) {
            const activeUser = user || this.getActiveUser();
            if (!activeUser) return null;
            return safeJSONParse(localStorage.getItem(this.profileKey(activeUser)), null);
        },

        saveProfile: function (profile, user) {
            const activeUser = user || this.getActiveUser();
            if (!activeUser) return false;
            localStorage.setItem(this.profileKey(activeUser), JSON.stringify(profile || {}));
            return true;
        },

        getBalance: function (user) {
            const activeUser = user || this.getActiveUser();
            if (!activeUser) return 0;
            return parseFloat(localStorage.getItem(`${activeUser}_balance`) || '0') || 0;
        },

        setBalance: function (amount, user) {
            const activeUser = user || this.getActiveUser();
            if (!activeUser) return;
            localStorage.setItem(`${activeUser}_balance`, (parseFloat(amount) || 0).toFixed(2));
        },

        getHistoryKey: function (user) {
            const activeUser = user || this.getActiveUser();
            return activeUser ? `${activeUser}_history` : null;
        },

        getHistory: function (user) {
            const key = this.getHistoryKey(user);
            if (!key) return [];
            return safeJSONParse(localStorage.getItem(key), []);
        },

        pushHistory: function (entry, user, limit = 100) {
            const key = this.getHistoryKey(user);
            if (!key) return;
            const history = this.getHistory(user);
            history.unshift(entry);
            localStorage.setItem(key, JSON.stringify(history.slice(0, limit)));
        },

        getWalletData: function (user) {
            const activeUser = user || this.getActiveUser();
            if (!activeUser) return { categories: [...DEFAULT_CATEGORIES] };

            const key = `${activeUser}_wallet_data`;
            let wallet = safeJSONParse(localStorage.getItem(key), null);
            if (!wallet || !Array.isArray(wallet.categories) || wallet.categories.length === 0) {
                wallet = { categories: [...DEFAULT_CATEGORIES] };
                localStorage.setItem(key, JSON.stringify(wallet));
            }
            return wallet;
        },

        saveWalletData: function (walletData, user) {
            const activeUser = user || this.getActiveUser();
            if (!activeUser) return;
            localStorage.setItem(`${activeUser}_wallet_data`, JSON.stringify(walletData));
        },

        getCycleInfo: function (user) {
            const activeUser = user || this.getActiveUser();
            if (!activeUser) return { daysLeft: 30 };
            const endKey = `${activeUser}_cycle_end`;
            let end = localStorage.getItem(endKey);
            if (!end) {
                const d = new Date();
                d.setDate(d.getDate() + 30);
                end = d.toISOString();
                localStorage.setItem(endKey, end);
            }
            const daysLeft = Math.max(0, Math.ceil((new Date(end) - new Date()) / (1000 * 60 * 60 * 24)));
            return { daysLeft };
        },

        // Defender helpers
        checkDefender: function (upiId) {
            if (!upiId) return null;
            const normalized = String(upiId).toLowerCase();
            return this.blacklist.find(item => item.id.toLowerCase() === normalized) || null;
        },

        getTrustedMerchants: function () {
            return safeJSONParse(localStorage.getItem(STORAGE.TRUSTED_MERCHANTS), []);
        },

        isTrustedMerchant: function (upiId) {
            if (!upiId) return false;
            const normalized = String(upiId).toLowerCase();
            return this.getTrustedMerchants().some(item => item.id.toLowerCase() === normalized);
        },

        addTrustedMerchant: function (merchantId, merchantName) {
            if (!merchantId) return;
            const trusted = this.getTrustedMerchants();
            const normalized = merchantId.toLowerCase();
            if (!trusted.find(item => item.id.toLowerCase() === normalized)) {
                trusted.push({ id: merchantId, name: merchantName || merchantId, addedAt: new Date().toISOString() });
                localStorage.setItem(STORAGE.TRUSTED_MERCHANTS, JSON.stringify(trusted));
            }
        },

        getCustomBlacklist: function () {
            return safeJSONParse(localStorage.getItem(STORAGE.CUSTOM_BLACKLIST), []);
        },

        flagScam: function (merchantId, merchantName, reason = 'User report') {
            if (!merchantId) return;
            const custom = this.getCustomBlacklist();
            const normalized = merchantId.toLowerCase();
            if (!custom.find(item => item.id.toLowerCase() === normalized)) {
                custom.push({ id: merchantId, name: merchantName || 'Reported Scam', reason, flaggedAt: new Date().toISOString() });
                localStorage.setItem(STORAGE.CUSTOM_BLACKLIST, JSON.stringify(custom));
            }
            this.loadBlacklist();
        },

        evaluateRisk: function ({ upiId, merchantName }) {
            const id = String(upiId || '').trim().toLowerCase();
            const name = String(merchantName || '').trim().toLowerCase();
            if (!id) return { level: 'unknown', label: 'Unknown', reason: 'No recipient found', blocked: false };

            const blocked = this.checkDefender(id);
            if (blocked) {
                return { level: 'blocked', label: 'Blocked', reason: blocked.reason || 'Known fraud identity', blocked: true };
            }

            if (this.isTrustedMerchant(id)) {
                return { level: 'safe', label: 'Safe', reason: 'Trusted merchant', blocked: false };
            }

            const suspiciousPatterns = [
                /\b(offer|lottery|reward|loan|helpline|support|urgent|refund)\b/i,
                /\d{5,}/,
                /^[0-9]{10,}(@[a-z0-9._-]+)?$/,
                /(?:x|z|q){3,}/i,
                /[^a-z0-9@._-]/i
            ];

            if (!id.includes('@')) {
                return { level: 'suspicious', label: 'Suspicious', reason: 'UPI handle missing', blocked: false };
            }

            if (suspiciousPatterns.some(pattern => pattern.test(id)) || suspiciousPatterns.some(pattern => pattern.test(name))) {
                return { level: 'suspicious', label: 'Suspicious', reason: 'Pattern mismatch with verified merchants', blocked: false };
            }

            return { level: 'unknown', label: 'Unknown', reason: 'Not in trusted or blocked lists', blocked: false };
        },

        suggestCategory: function (merchantName, walletData) {
            const categories = (walletData?.categories || []).map(c => c.name);
            const text = String(merchantName || '').toLowerCase();
            const map = [
                { match: /(coffee|cafe|restaurant|food|swiggy|zomato)/i, cat: 'Food' },
                { match: /(uber|ola|metro|travel|flight|bus|train|taxi)/i, cat: 'Travel' },
                { match: /(store|mart|shop|mall|amazon|flipkart)/i, cat: 'Shopping' },
                { match: /(bill|electricity|gas|recharge|broadband|water)/i, cat: 'Bills' }
            ];

            for (const item of map) {
                if (item.match.test(text)) {
                    const category = categories.find(c => c.toLowerCase() === item.cat.toLowerCase());
                    if (category) return category;
                }
            }
            return categories[0] || 'General';
        },

        // Pending transactions and undo
        setPendingPayment: function (payload) {
            localStorage.setItem(STORAGE.PENDING_PAYMENT, JSON.stringify(payload));
        },

        getPendingPayment: function () {
            return safeJSONParse(localStorage.getItem(STORAGE.PENDING_PAYMENT), null);
        },

        clearPendingPayment: function () {
            localStorage.removeItem(STORAGE.PENDING_PAYMENT);
            sessionStorage.removeItem('pending_payment');
        },

        setLastSettlement: function (record) {
            localStorage.setItem(STORAGE.LAST_SETTLEMENT, JSON.stringify(record));
        },

        getLastSettlement: function () {
            return safeJSONParse(localStorage.getItem(STORAGE.LAST_SETTLEMENT), null);
        },

        clearLastSettlement: function () {
            localStorage.removeItem(STORAGE.LAST_SETTLEMENT);
        },

        undoLastSettlement: function (user) {
            const activeUser = user || this.getActiveUser();
            const last = this.getLastSettlement();
            if (!activeUser || !last || last.user !== activeUser) {
                return { ok: false, message: 'Nothing to undo' };
            }

            this.setBalance(this.getBalance(activeUser) + parseFloat(last.amount || 0), activeUser);

            const catKey = `${activeUser}_budget_${String(last.category || '').toLowerCase()}_spent`;
            const spent = parseFloat(localStorage.getItem(catKey) || '0');
            localStorage.setItem(catKey, Math.max(0, spent - parseFloat(last.amount || 0)).toFixed(2));

            const history = this.getHistory(activeUser).filter(item => item.txnId !== last.txnId);
            localStorage.setItem(this.getHistoryKey(activeUser), JSON.stringify(history));
            this.clearLastSettlement();

            return { ok: true, message: 'Last transaction reversed' };
        },

        // Demo mode
        seedDemoData: function (mobile = '9999999999') {
            this.setActiveUser(mobile);

            const profile = {
                name: 'Demo User',
                age: 26,
                mobile,
                preferred_upi: 'Google Pay',
                status: 'ACTIVE',
                joinedDate: new Date().toISOString(),
                termsAccepted: true
            };
            this.saveProfile(profile, mobile);
            this.setBalance(24800, mobile);

            const wallet = {
                categories: [
                    { name: 'Food', limit: 7000, icon: 'restaurant' },
                    { name: 'Shopping', limit: 6000, icon: 'shopping_bag' },
                    { name: 'Travel', limit: 5000, icon: 'commute' },
                    { name: 'Bills', limit: 4000, icon: 'receipt_long' }
                ]
            };
            this.saveWalletData(wallet, mobile);

            localStorage.setItem(`${mobile}_budget_food_spent`, '2850');
            localStorage.setItem(`${mobile}_budget_shopping_spent`, '4100');
            localStorage.setItem(`${mobile}_budget_travel_spent`, '2400');
            localStorage.setItem(`${mobile}_budget_bills_spent`, '3950');

            const history = [
                { merchant: 'Blue Tokai Coffee', amount: '320.00', category: 'Food', date: '18/06/2026', time: '11:20', isSafe: true, status: 'SUCCESS' },
                { merchant: 'Unknown Fast Transfer', amount: '980.00', category: 'Travel', date: '18/06/2026', time: '16:12', isSafe: true, status: 'SUCCESS' },
                { merchant: 'Threat Node', amount: '1200.00', category: 'Blocked', date: '19/06/2026', time: '10:08', isSafe: false, status: 'BLOCKED' },
                { merchant: 'Wallet Top-up', amount: '3000.00', category: 'Wallet', date: '19/06/2026', time: '18:45', isSafe: true, status: 'TOPUP', type: 'CREDIT' }
            ];
            localStorage.setItem(`${mobile}_history`, JSON.stringify(history));

            this.addTrustedMerchant('merchant.bluetokai@finnexus', 'Blue Tokai Coffee');
        },

        // Haptics
        vibrate: function (pattern = 'soft') {
            if (!navigator.vibrate) return;
            const patterns = {
                soft: 20,
                success: [15, 30, 15],
                warning: [60, 40, 60],
                threat: [180, 80, 180, 80, 180]
            };
            navigator.vibrate(patterns[pattern] || patterns.soft);
        },

        // UI helpers
        initUI: function () {
            if (this.uiReady || !document.body) return;
            this.uiReady = true;

            const layer = document.createElement('div');
            layer.id = 'fn-ui-layer';
            layer.innerHTML = `
                <div id="fn-toast" class="fn-toast hidden"></div>
                <div id="fn-modal-backdrop" class="fn-modal-backdrop hidden">
                    <div class="fn-modal-card" id="fn-modal-card"></div>
                </div>
            `;
            document.body.appendChild(layer);
        },

        toast: function (message, type = 'default') {
            this.initUI();
            const toast = document.getElementById('fn-toast');
            if (!toast) return;
            toast.className = `fn-toast ${type}`;
            toast.textContent = message;
            setTimeout(() => toast.classList.add('show'), 10);
            setTimeout(() => toast.classList.remove('show'), 2200);
            setTimeout(() => toast.className = 'fn-toast hidden', 2600);
        },

        showDialog: function ({ title, message, inputPlaceholder, defaultValue = '', actions = [] }) {
            this.initUI();
            const backdrop = document.getElementById('fn-modal-backdrop');
            const card = document.getElementById('fn-modal-card');
            if (!backdrop || !card) return Promise.resolve(null);

            return new Promise(resolve => {
                const hasInput = typeof inputPlaceholder === 'string';
                const inputHTML = hasInput
                    ? `<input id="fn-modal-input" class="fn-modal-input" placeholder="${inputPlaceholder}" value="${defaultValue || ''}" />`
                    : '';

                card.innerHTML = `
                    <h3 class="fn-modal-title">${title || 'FinNexus'}</h3>
                    <p class="fn-modal-message">${message || ''}</p>
                    ${inputHTML}
                    <div class="fn-modal-actions" id="fn-modal-actions"></div>
                `;

                const actionsRoot = document.getElementById('fn-modal-actions');
                actions.forEach(action => {
                    const btn = document.createElement('button');
                    btn.className = `fn-modal-btn ${action.variant || 'secondary'}`;
                    btn.textContent = action.label;
                    btn.onclick = () => {
                        const input = document.getElementById('fn-modal-input');
                        const value = input ? input.value.trim() : null;
                        backdrop.classList.add('hidden');
                        resolve(action.onClick ? action.onClick(value) : action.value);
                    };
                    actionsRoot.appendChild(btn);
                });

                backdrop.classList.remove('hidden');
                if (hasInput) {
                    const input = document.getElementById('fn-modal-input');
                    input?.focus();
                }
            });
        },

        showAlert: function (message, title = 'Notice') {
            return this.showDialog({
                title,
                message,
                actions: [{ label: 'OK', variant: 'primary', value: true }]
            });
        },

        showConfirm: function (title, message, okLabel = 'Confirm', cancelLabel = 'Cancel') {
            return this.showDialog({
                title,
                message,
                actions: [
                    { label: cancelLabel, variant: 'secondary', value: false },
                    { label: okLabel, variant: 'primary', value: true }
                ]
            });
        },

        showPrompt: function ({ title, message, placeholder = '', defaultValue = '', confirmLabel = 'Save' }) {
            return this.showDialog({
                title,
                message,
                inputPlaceholder: placeholder,
                defaultValue,
                actions: [
                    { label: 'Cancel', variant: 'secondary', value: null },
                    {
                        label: confirmLabel,
                        variant: 'primary',
                        onClick: (value) => value || null
                    }
                ]
            });
        },

        choose: function ({ title, message, actions }) {
            return this.showDialog({ title, message, actions: actions || [] });
        },

        applyPageTransitions: function () {
            if (!document.body) return;
            document.body.classList.add('fn-page-enter');
            requestAnimationFrame(() => document.body.classList.add('fn-page-enter-active'));

            document.querySelectorAll('a[href]').forEach(link => {
                link.addEventListener('click', (event) => {
                    const href = link.getAttribute('href');
                    if (!href || href.startsWith('#') || link.target === '_blank') return;
                    event.preventDefault();
                    document.body.classList.add('fn-page-exit');
                    setTimeout(() => { window.location.href = href; }, 120);
                });
            });
        }
    };

    window.FinNexus = FinNexus;
    window.addEventListener('DOMContentLoaded', () => {
        FinNexus.init();
    });
})();
