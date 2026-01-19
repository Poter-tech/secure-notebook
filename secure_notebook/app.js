const VAULT_VERSION = 1.0;
let vault = [];
let sessionKey = null;

// Cryptographic functions
function deriveKey(password, salt) {
    return CryptoJS.PBKDF2(password, salt, {
        keySize: 256/32,
        iterations: 100000
    });
}

function encryptData(data, key) {
    return CryptoJS.AES.encrypt(data, key).toString();
}

function decryptData(ciphertext, key) {
    return CryptoJS.AES.decrypt(ciphertext, key).toString(CryptoJS.enc.Utf8);
}

// Vault management
function initVault() {
    const masterPassword = document.getElementById('masterPassword').value;
    if (!masterPassword) return showError('Password required');
    if (masterPassword.length < 12) return showError('Password must be at least 12 characters');
    if (!/[A-Z]/.test(masterPassword)) return showError('Password needs uppercase letter');
    if (!/[a-z]/.test(masterPassword)) return showError('Password needs lowercase letter');
    if (!/[0-9]/.test(masterPassword)) return showError('Password needs number');
    if (!/[^A-Za-z0-9]/.test(masterPassword)) return showError('Password needs special character');
    
    const salt = CryptoJS.lib.WordArray.random(128/8);
    sessionKey = deriveKey(masterPassword, salt);
    
    localStorage.setItem('vaultMeta', JSON.stringify({
        version: VAULT_VERSION,
        salt: salt.toString()
    }));
    
    document.getElementById('passwordModal').style.display = 'none';
    document.getElementById('mainInterface').style.display = 'block';
}

function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    document.body.appendChild(errorDiv);
    setTimeout(() => errorDiv.remove(), 3000);
}

// Export/import functionality
function exportVault() {
    if (!sessionKey) return showError('Vault locked');
    const dataStr = JSON.stringify({
        vault: vault,
        meta: JSON.parse(localStorage.getItem('vaultMeta'))
    });
    const dataBlob = new Blob([dataStr], {type: 'application/json'});
    const url = window.URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vault_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function importVault(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            localStorage.setItem('vaultMeta', JSON.stringify(data.meta));
            localStorage.setItem('encryptedVault', JSON.stringify(data.vault));
            showError('Vault imported successfully. Please unlock.');
        } catch (err) {
            showError('Invalid vault file');
        }
    };
    reader.readAsText(file);
}

function saveEntry() {
    const title = document.getElementById('entryTitle').value.trim();
    const phone = document.getElementById('entryPhone').value.trim();
    
    if (!title) return showError('Title is required');
    if (!phone) return showError('Phone number is required');
    if (!/^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/.test(phone)) {
        return showError('Invalid phone number format');
    }

    const entry = {
        title: title,
        phone: phone,
        username: document.getElementById('entryUsername').value.trim(),
        password: document.getElementById('entryPassword').value,
        notes: document.getElementById('entryNotes').value.trim(),
        timestamp: new Date().toISOString()
    };
    
    const encryptedEntry = {
        title: encryptData(entry.title, sessionKey),
        phone: encryptData(entry.phone, sessionKey),
        username: encryptData(entry.username, sessionKey),
        password: encryptData(entry.password, sessionKey),
        notes: encryptData(entry.notes, sessionKey),
        timestamp: entry.timestamp
    };
    
    vault.push(encryptedEntry);
    localStorage.setItem('encryptedVault', JSON.stringify(vault));
    renderEntries();
    resetForm();
    showError('Entry saved successfully!', true);
}

function resetForm() {
    document.getElementById('entryForm').reset();
    document.getElementById('entryForm').style.display = 'none';
}

function showError(message, isSuccess = false) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.style.backgroundColor = isSuccess ? '#030' : '#300';
    errorDiv.style.borderColor = isSuccess ? '#0f0' : '#f00';
    errorDiv.style.color = isSuccess ? '#0f0' : '#f00';
    errorDiv.textContent = message;
}

function renderEntries() {
    const entriesList = document.getElementById('entriesList');
    entriesList.innerHTML = vault.map((entry, index) => `
        <div class="entry">
            <h3>${decryptData(entry.title, sessionKey)}</h3>
            <p>📱 ${decryptData(entry.phone, sessionKey)}</p>
            <p>👤 ${decryptData(entry.username, sessionKey)}</p>
            <p>🔑 ${'•'.repeat(decryptData(entry.password, sessionKey).length)}</p>
            <p>${decryptData(entry.notes, sessionKey)}</p>
        </div>
    `).join('');
}

function lockVault() {
    sessionKey = null;
    vault = [];
    document.getElementById('mainInterface').style.display = 'none';
    document.getElementById('passwordModal').style.display = 'flex';
}

function showAddForm() {
    document.getElementById('entryForm').style.display = 'block';
}

// Initialize vault if meta exists
window.onload = () => {
    if (localStorage.getItem('vaultMeta')) {
        document.getElementById('passwordModal').querySelector('h2').textContent = 'Enter Master Password';
        document.getElementById('masterPassword').placeholder = 'Master password';
        document.querySelector('#passwordModal button').textContent = 'Unlock Vault';
    }
};