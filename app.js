// ============================================
// CONFIGURATION DE BASE
// Informations importantes pour l'application
// ============================================

const API_KEY = 'c073311a02b10d723544db8a'; // Clé pour l'API de taux de change
const API_URL = 'https://v6.exchangerate-api.com/v6/'; // Adresse de l'API

// Variable pour stocker l'historique des conversions
let historyData = [];

// ============================================
// FONCTIONS UTILITAIRES
// Petites fonctions qui nous aident
// ============================================

// Récupère un élément HTML par son ID ou sélecteur
function getElement(selector) {
    return document.querySelector(selector);
}

// Récupère plusieurs éléments HTML
function getAllElements(selector) {
    return document.querySelectorAll(selector);
}

// Formate un nombre avec des espaces (1000 → 1 000)
function formatNumber(number) {
    return parseFloat(number).toLocaleString('fr-FR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// Formate une date en texte lisible
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Calcule le temps écoulé depuis une date
function getTimeAgo(dateString) {
    const now = new Date();
    const past = new Date(dateString);
    const diffMs = now - past;
    
    const minutes = Math.floor(diffMs / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `Il y a ${days} jour${days > 1 ? 's' : ''}`;
    if (hours > 0) return `Il y a ${hours} heure${hours > 1 ? 's' : ''}`;
    if (minutes > 0) return `Il y a ${minutes} min`;
    return 'À l\'instant';
}

// ============================================
// GESTION DU STOCKAGE LOCAL
// Sauvegarde dans le navigateur
// ============================================

// Récupère l'historique sauvegardé
function loadHistory() {
    const saved = localStorage.getItem('conversion_history');
    if (saved) {
        historyData = JSON.parse(saved);
    }
}

// Sauvegarde l'historique
function saveHistory() {
    localStorage.setItem('conversion_history', JSON.stringify(historyData));
}

// ============================================
// AFFICHAGE DES NOTIFICATIONS
// Messages qui apparaissent en haut à droite
// ============================================

function showNotification(message, type = 'info') {
    const container = getElement('#toast-container');
    
    // Créer la notification
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    // Choisir l'icône selon le type
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    
    // Contenu HTML de la notification
    toast.innerHTML = `
        <span class="toast-icon">
            <i class="fas ${icon}"></i>
        </span>
        <div class="toast-message">${message}</div>
    `;
    
    // Ajouter au conteneur
    container.appendChild(toast);
    
    // Supprimer après 3 secondes
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// ============================================
// RÉCUPÉRATION DES TAUX DE CHANGE
// Appel à l'API pour obtenir les taux
// ============================================

async function getExchangeRates(fromCurrency) {
    try {
        // Construire l'URL complète
        const url = `${API_URL}${API_KEY}/latest/${fromCurrency}`;
        
        // Faire la requête
        const response = await fetch(url);
        
        // Vérifier si ça a marché
        if (!response.ok) {
            throw new Error('Erreur réseau');
        }
        
        // Récupérer les données
        const data = await response.json();
        
        // Retourner les taux
        return data.conversion_rates;
        
    } catch (error) {
        console.error('Erreur:', error);
        showNotification('Impossible de récupérer les taux. Vérifiez votre connexion.', 'error');
        return null;
    }
}

// ============================================
// CONVERSION DE DEVISES
// Fonction principale de conversion
// ============================================

async function convertCurrency() {
    // Récupérer les valeurs du formulaire
    const amount = parseFloat(getElement('#amount').value);
    const fromCurrency = getElement('#currency-from').value;
    const toCurrency = getElement('#currency-to').value;
    
    // Vérifier que le montant est valide
    if (isNaN(amount) || amount <= 0) {
        showNotification('Veuillez entrer un montant valide', 'error');
        return;
    }
    
    // Afficher le chargement
    getElement('#loading').classList.add('show');
    getElement('#result').classList.remove('show');
    getElement('#convert-btn').disabled = true;
    getElement('#convert-btn').innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span>Conversion...</span>';
    
    try {
        // Appeler l'API
        const rates = await getExchangeRates(fromCurrency);
        
        if (!rates) {
            throw new Error('Pas de taux disponibles');
        }
        
        // Calculer le résultat
        const rate = rates[toCurrency];
        const result = (amount * rate).toFixed(2);
        
        // Afficher le taux actuel
        getElement('#rate-display').style.display = 'block';
        getElement('#rate-value').textContent = `1 ${fromCurrency} = ${formatNumber(rate)} ${toCurrency}`;
        
        // Attendre un peu pour l'effet visuel
        setTimeout(() => {
            // Afficher le résultat
            getElement('#result').innerHTML = `
                <div style="font-size: 18px; margin-bottom: 10px;">
                    ${formatNumber(amount)} ${fromCurrency} =
                </div>
                <div style="font-size: 36px; margin: 10px 0; color: #1b5e20;">
                    <i class="fas fa-coins"></i> ${formatNumber(result)} ${toCurrency}
                </div>
                <div style="font-size: 14px; margin-top: 10px; opacity: 0.8;">
                    <i class="fas fa-chart-line"></i> Taux: ${formatNumber(rate)}
                </div>
            `;
            getElement('#result').classList.add('show');
            getElement('#loading').classList.remove('show');
            
            showNotification('Conversion réussie !', 'success');
            
            // Ajouter à l'historique
            addToHistory({
                amount: amount,
                from: fromCurrency,
                to: toCurrency,
                result: result,
                rate: rate,
                date: new Date().toISOString()
            });
        }, 500);
        
    } catch (error) {
        console.error('Erreur:', error);
        showNotification('Une erreur est survenue', 'error');
        getElement('#loading').classList.remove('show');
    } finally {
        // Réactiver le bouton
        getElement('#convert-btn').disabled = false;
        getElement('#convert-btn').innerHTML = '<i class="fas fa-magic"></i> <span>Convertir maintenant</span>';
    }
}

// ============================================
// ÉCHANGE DES DEVISES
// Inverse les devises source et cible
// ============================================

function swapCurrencies() {
    const from = getElement('#currency-from');
    const to = getElement('#currency-to');
    
    // Échanger les valeurs
    const temp = from.value;
    from.value = to.value;
    to.value = temp;
    
    // Cacher le résultat
    getElement('#rate-display').style.display = 'none';
    getElement('#result').classList.remove('show');
    
    showNotification('Devises échangées !', 'info');
}

// ============================================
// GESTION DE L'HISTORIQUE
// ============================================

// Ajouter une conversion à l'historique
function addToHistory(conversion) {
    // Ajouter un ID unique
    conversion.id = Date.now();
    
    // Ajouter au début du tableau
    historyData.unshift(conversion);
    
    // Limiter à 100 éléments
    if (historyData.length > 100) {
        historyData = historyData.slice(0, 100);
    }
    
    // Sauvegarder
    saveHistory();
    
    // Rafraîchir l'affichage
    displayHistory();
    updateStats();
}

// Afficher l'historique
function displayHistory(searchText = '') {
    const list = getElement('#history-list');
    
    // Filtrer si nécessaire
    let filtered = historyData;
    if (searchText) {
        filtered = historyData.filter(item => {
            const text = `${item.amount} ${item.from} ${item.to} ${item.result}`.toLowerCase();
            return text.includes(searchText.toLowerCase());
        });
    }
    
    // Si vide
    if (filtered.length === 0) {
        list.innerHTML = `<li class="empty-message">
            ${searchText ? 'Aucun résultat' : 'Aucune conversion pour le moment'}
        </li>`;
        return;
    }
    
    // Créer le HTML
    list.innerHTML = filtered.map(item => `
        <li class="history-item">
            <div class="history-details">
                <div class="history-date">
                    <i class="far fa-clock"></i>
                    ${formatDate(item.date)}
                </div>
                <div class="history-conversion">
                    ${formatNumber(item.amount)} ${item.from}
                    <i class="fas fa-arrow-right"></i>
                    ${formatNumber(item.result)} ${item.to}
                </div>
                <div class="history-rate">
                    <i class="fas fa-chart-line"></i>
                    Taux: ${formatNumber(item.rate)}
                </div>
            </div>
            <button class="btn btn-danger" onclick="deleteHistory(${item.id})">
                <i class="fas fa-trash"></i>
                <span>Supprimer</span>
            </button>
        </li>
    `).join('');
}

// Supprimer un élément
function deleteHistory(id) {
    if (confirm('Supprimer cette conversion ?')) {
        historyData = historyData.filter(item => item.id !== id);
        saveHistory();
        displayHistory();
        updateStats();
        showNotification('Conversion supprimée', 'info');
    }
}

// Tout effacer
function clearAllHistory() {
    if (historyData.length === 0) {
        showNotification('L\'historique est déjà vide', 'info');
        return;
    }
    
    if (confirm('Vraiment tout supprimer ?')) {
        historyData = [];
        saveHistory();
        displayHistory();
        updateStats();
        showNotification('Historique effacé', 'success');
    }
}

// Exporter en CSV
function exportToCSV() {
    if (historyData.length === 0) {
        showNotification('Rien à exporter', 'error');
        return;
    }
    
    // Créer le contenu CSV
    let csv = 'Date,Montant,Devise Source,Devise Cible,Résultat,Taux\n';
    
    historyData.forEach(item => {
        const date = formatDate(item.date);
        csv += `"${date}",${item.amount},${item.from},${item.to},${item.result},${item.rate}\n`;
    });
    
    // Créer le fichier et télécharger
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `historique_${Date.now()}.csv`;
    link.click();
    
    showNotification('Fichier téléchargé !', 'success');
}

// ============================================
// STATISTIQUES
// ============================================

function updateStats() {
    // Total
    getElement('#stat-total').textContent = historyData.length;
    
    if (historyData.length === 0) {
        getElement('#stat-favorite').textContent = '-';
        getElement('#stat-volume').textContent = '0';
        getElement('#stat-last').textContent = '-';
        return;
    }
    
    // Devise favorite
    const counts = {};
    historyData.forEach(item => {
        counts[item.from] = (counts[item.from] || 0) + 1;
    });
    
    const favorite = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    getElement('#stat-favorite').textContent = favorite;
    
    // Volume total
    const totalAmount = historyData
        .filter(item => item.from === favorite)
        .reduce((sum, item) => sum + parseFloat(item.amount), 0);
    
    getElement('#stat-volume').textContent = `${formatNumber(totalAmount)} ${favorite}`;
    
    // Dernière conversion
    getElement('#stat-last').textContent = getTimeAgo(historyData[0].date);
}

// ============================================
// NAVIGATION ENTRE LES PAGES
// ============================================

function goToPage(pageName) {
    // Cacher toutes les pages
    getAllElements('.page').forEach(page => {
        page.classList.remove('active');
    });
    
    // Afficher la page demandée
    getElement(`#page-${pageName}`).classList.add('active');
    
    // Mettre à jour les liens
    getAllElements('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('data-page') === pageName) {
            link.classList.add('active');
        }
    });
    
    // Fermer le menu mobile
    closeMobileMenu();
    
    // Actions spéciales
    if (pageName === 'statistiques') {
        updateStats();
    }
    
    // Scroll en haut
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================
// MENU MOBILE
// ============================================

function toggleMobileMenu() {
    getElement('#mobile-menu').classList.toggle('active');
    getElement('#overlay').classList.toggle('active');
    getElement('#menu-toggle').classList.toggle('active');
}

function closeMobileMenu() {
    getElement('#mobile-menu').classList.remove('active');
    getElement('#overlay').classList.remove('active');
    getElement('#menu-toggle').classList.remove('active');
}

// ============================================
// RECHERCHE DANS L'HISTORIQUE
// Avec un petit délai pour optimiser
// ============================================

let searchTimeout;
function searchHistory(text) {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        displayHistory(text);
    }, 300);
}

// ============================================
// INITIALISATION AU CHARGEMENT
// ============================================

function init() {
    console.log('🚀 Démarrage de l\'application');
    
    // Charger l'historique
    loadHistory();
    displayHistory();
    updateStats();
    
    // ========== ÉVÉNEMENTS DU FORMULAIRE ==========
    
    // Soumettre le formulaire
    getElement('#converter-form').addEventListener('submit', (e) => {
        e.preventDefault(); // Empêche le rechargement de la page
        convertCurrency();
    });
    
    // Bouton d'échange
    getElement('#swap-btn').addEventListener('click', swapCurrencies);
    
    // Changement de devise = cacher le résultat
    getElement('#currency-from').addEventListener('change', () => {
        getElement('#rate-display').style.display = 'none';
        getElement('#result').classList.remove('show');
    });
    
    getElement('#currency-to').addEventListener('change', () => {
        getElement('#rate-display').style.display = 'none';
        getElement('#result').classList.remove('show');
    });
    
    // ========== ÉVÉNEMENTS DE NAVIGATION ==========
    
    // Tous les liens de navigation
    getAllElements('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.getAttribute('data-page');
            goToPage(page);
        });
    });
    
    // Menu mobile
    getElement('#menu-toggle').addEventListener('click', toggleMobileMenu);
    getElement('#overlay').addEventListener('click', closeMobileMenu);
    
    // ========== ÉVÉNEMENTS DE L'HISTORIQUE ==========
    
    // Recherche
    getElement('#search-history').addEventListener('input', (e) => {
        searchHistory(e.target.value);
    });
    
    // Tout effacer
    getElement('#clear-all-btn').addEventListener('click', clearAllHistory);
    
    // Exporter
    getElement('#export-btn').addEventListener('click', exportToCSV);
    
    // ========== CACHE LA NAVBAR AU SCROLL ==========
    
    let lastScroll = 0;
    window.addEventListener('scroll', () => {
        const currentScroll = window.pageYOffset;
        const navbar = getElement('.navbar');
        
        if (currentScroll > lastScroll && currentScroll > 100) {
            // Scroll vers le bas
            navbar.style.transform = 'translateY(-100%)';
        } else {
            // Scroll vers le haut
            navbar.style.transform = 'translateY(0)';
        }
        
        lastScroll = currentScroll;
    });
    
    // Message de bienvenue
    setTimeout(() => {
        showNotification('Bienvenue sur OdiDevise+ !', 'success');
    }, 500);
    
    console.log('✅ Application prête !');
}

// ============================================
// DÉMARRER QUAND LA PAGE EST CHARGÉE
// ============================================

// Si la page est déjà chargée
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}