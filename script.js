// Font size adjustment
function adjustFontSize(size) {
    document.body.className = document.body.className.replace(/font-(small|medium|large)/, '');
    document.body.classList.add('font-' + size);
    
    // Store preference in localStorage
    localStorage.setItem('fontSize', size);
}

// Load saved font size preference
window.addEventListener('load', function() {
    const savedFontSize = localStorage.getItem('fontSize') || 'medium';
    adjustFontSize(savedFontSize);
});

// Language switcher
function switchLanguage() {
    alert('Hindi language support coming soon!');
}

// Services database
const servicesDatabase = [
    { name: 'PAN Card', category: 'Government Services', keywords: ['pan', 'card', 'income', 'tax', 'permanent', 'account', 'number'], description: 'Apply for new PAN card or make corrections' },
    { name: 'Aadhaar Card', category: 'Government Services', keywords: ['aadhaar', 'aadhar', 'uid', 'unique', 'identification', 'biometric'], description: 'New registration, updates, and corrections' },
    { name: 'Passport Services', category: 'Government Services', keywords: ['passport', 'travel', 'document', 'visa', 'international'], description: 'New passport application and renewals' },
    { name: 'Driving License', category: 'Government Services', keywords: ['driving', 'license', 'dl', 'vehicle', 'motor', 'transport'], description: 'Apply for new or renew driving license' },
    { name: 'Voter ID', category: 'Government Services', keywords: ['voter', 'id', 'election', 'voting', 'epic'], description: 'New voter registration and updates' },
    { name: 'Income Tax Return', category: 'Government Services', keywords: ['itr', 'income', 'tax', 'return', 'filing'], description: 'File your income tax returns' },
    { name: 'Money Transfer', category: 'Financial Services', keywords: ['money', 'transfer', 'send', 'remittance', 'banking'], description: 'Send money to bank accounts' },
    { name: 'Account Opening', category: 'Financial Services', keywords: ['account', 'opening', 'bank', 'savings', 'current'], description: 'Open new bank accounts' },
    { name: 'Insurance Services', category: 'Financial Services', keywords: ['insurance', 'policy', 'life', 'health', 'vehicle'], description: 'Various insurance services' },
    { name: 'Fixed Deposits', category: 'Financial Services', keywords: ['fd', 'fixed', 'deposit', 'investment', 'savings'], description: 'Fixed deposit investments' },
    { name: 'Loan Applications', category: 'Financial Services', keywords: ['loan', 'credit', 'personal', 'home', 'vehicle'], description: 'Apply for various types of loans' },
    { name: 'Digital Banking', category: 'Financial Services', keywords: ['digital', 'online', 'banking', 'mobile', 'internet'], description: 'Online banking services' },
    { name: 'Electricity Bill', category: 'Bill Payments & Recharge', keywords: ['electricity', 'bill', 'power', 'energy', 'ebill'], description: 'Pay electricity bills' },
    { name: 'Water Bill', category: 'Bill Payments & Recharge', keywords: ['water', 'bill', 'municipal', 'corporation'], description: 'Pay water bills' },
    { name: 'Gas Bill', category: 'Bill Payments & Recharge', keywords: ['gas', 'bill', 'lpg', 'cylinder', 'cooking'], description: 'Pay gas bills' },
    { name: 'Mobile Recharge', category: 'Bill Payments & Recharge', keywords: ['mobile', 'recharge', 'phone', 'prepaid', 'postpaid'], description: 'Mobile recharge and bill payments' },
    { name: 'DTH Recharge', category: 'Bill Payments & Recharge', keywords: ['dth', 'recharge', 'satellite', 'tv', 'television'], description: 'DTH recharge services' },
    { name: 'Broadband Bills', category: 'Bill Payments & Recharge', keywords: ['broadband', 'internet', 'wifi', 'connection'], description: 'Internet and broadband bill payments' },
    { name: 'Birth Certificate', category: 'Certificates', keywords: ['birth', 'certificate', 'newborn', 'registration'], description: 'Birth certificate applications' },
    { name: 'Death Certificate', category: 'Certificates', keywords: ['death', 'certificate', 'deceased', 'mortality'], description: 'Death certificate applications' },
    { name: 'Caste Certificate', category: 'Certificates', keywords: ['caste', 'certificate', 'community', 'reservation'], description: 'Caste certificate applications' },
    { name: 'Income Certificate', category: 'Certificates', keywords: ['income', 'certificate', 'salary', 'earnings'], description: 'Income certificate applications' },
    { name: 'PM-Kisan Scheme', category: 'Government Schemes', keywords: ['pmkisan', 'farmer', 'agriculture', 'subsidy', 'kisan'], description: 'PM-Kisan farmer support scheme' },
    { name: 'Pension Schemes', category: 'Government Schemes', keywords: ['pension', 'retirement', 'senior', 'citizen', 'old'], description: 'Various pension schemes' },
    { name: 'Train Tickets', category: 'Travel Services', keywords: ['train', 'ticket', 'railway', 'irctc', 'booking'], description: 'Train ticket booking' },
    { name: 'Bus Tickets', category: 'Travel Services', keywords: ['bus', 'ticket', 'travel', 'transport', 'booking'], description: 'Bus ticket booking' },
    { name: 'Flight Tickets', category: 'Travel Services', keywords: ['flight', 'ticket', 'air', 'travel', 'booking'], description: 'Flight ticket booking' }
];

// Search functionality
function searchServices() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase().trim();
    
    if (!searchTerm) {
        showSearchError('Please enter a search term');
        return;
    }

    // Search through services database
    const matchedServices = servicesDatabase.filter(service => {
        return service.name.toLowerCase().includes(searchTerm) ||
               service.category.toLowerCase().includes(searchTerm) ||
               service.keywords.some(keyword => keyword.includes(searchTerm)) ||
               service.description.toLowerCase().includes(searchTerm);
    });

    if (matchedServices.length > 0) {
        displaySearchResults(matchedServices, searchTerm);
    } else {
        showSearchError(`No services found for "${searchTerm}". Please try different keywords.`);
    }
}

// Display search results
function displaySearchResults(results, searchTerm) {
    // Create search results modal
    const modal = document.createElement('div');
    modal.className = 'search-modal';
    modal.innerHTML = `
        <div class="search-modal-content">
            <div class="search-modal-header">
                <h2>Search Results for "${searchTerm}"</h2>
                <button class="close-modal" onclick="closeSearchModal()">&times;</button>
            </div>
            <div class="search-results">
                ${results.map(service => `
                    <div class="search-result-item" onclick="selectService('${service.name}')">
                        <h3>${service.name}</h3>
                        <p class="service-category">${service.category}</p>
                        <p class="service-description">${service.description}</p>
                    </div>
                `).join('')}
            </div>
            <div class="search-modal-footer">
                <p>Found ${results.length} service${results.length > 1 ? 's' : ''} matching your search</p>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Add event listener to close modal when clicking outside
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            closeSearchModal();
        }
    });
}

// Show search error
function showSearchError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'search-error';
    errorDiv.textContent = message;
    
    // Position error message near search bar
    const searchContainer = document.querySelector('.search-container');
    searchContainer.appendChild(errorDiv);
    
    // Remove error after 3 seconds
    setTimeout(() => {
        if (errorDiv.parentNode) {
            errorDiv.parentNode.removeChild(errorDiv);
        }
    }, 3000);
}

// Close search modal
function closeSearchModal() {
    const modal = document.querySelector('.search-modal');
    if (modal) {
        modal.remove();
    }
}

// Select a service from search results
function selectService(serviceName) {
    closeSearchModal();
    
    // Redirect to specific service pages
    if (serviceName.toLowerCase().includes('pan')) {
        window.location.href = 'pan-card.html';
    } else {
        alert(`You selected: ${serviceName}\n\nService page coming soon!`);
        // Here you would typically redirect to other specific service pages
        // window.location.href = `services/${serviceName.toLowerCase().replace(/\s+/g, '-')}.html`;
    }
}

// Auto-suggestions functionality
function showAutoSuggestions(searchTerm) {
    const suggestions = servicesDatabase
        .filter(service => {
            return service.name.toLowerCase().includes(searchTerm) ||
                   service.keywords.some(keyword => keyword.includes(searchTerm));
        })
        .slice(0, 5); // Limit to 5 suggestions

    if (suggestions.length === 0) {
        hideAutoSuggestions();
        return;
    }

    // Remove existing suggestions
    hideAutoSuggestions();

    // Create suggestions dropdown
    const suggestionsDiv = document.createElement('div');
    suggestionsDiv.className = 'search-suggestions';
    suggestionsDiv.innerHTML = suggestions.map(service => `
        <div class="suggestion-item" onclick="selectSuggestion('${service.name}')">
            <strong>${service.name}</strong>
            <span class="suggestion-category">${service.category}</span>
        </div>
    `).join('');

    const searchContainer = document.querySelector('.search-container');
    searchContainer.appendChild(suggestionsDiv);
}

function hideAutoSuggestions() {
    const suggestions = document.querySelector('.search-suggestions');
    if (suggestions) {
        suggestions.remove();
    }
}

function selectSuggestion(serviceName) {
    document.getElementById('searchInput').value = serviceName;
    hideAutoSuggestions();
    searchServices();
}

// Quick service navigation
function navigateToService(service) {
    switch(service) {
        case 'aadhaar':
            alert('Redirecting to Aadhaar Card services...');
            break;
        case 'pan':
            window.location.href = 'pan-card.html';
            break;
        case 'bills':
            alert('Redirecting to Bill Payment services...');
            break;
        case 'banking':
            alert('Redirecting to Banking services...');
            break;
        case 'certificates':
            alert('Redirecting to Certificate services...');
            break;
        case 'voter':
            alert('Redirecting to Voter ID services...');
            break;
        case 'travel':
            alert('Redirecting to Travel Booking services...');
            break;
        case 'schemes':
            alert('Redirecting to Government Schemes...');
            break;
        default:
            alert('Service page coming soon!');
    }
}

// Search on Enter key
document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    
    searchInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchServices();
        }
    });

    // Add auto-suggestions functionality
    searchInput.addEventListener('input', function(e) {
        const searchTerm = e.target.value.toLowerCase().trim();
        
        if (searchTerm.length >= 2) {
            showAutoSuggestions(searchTerm);
        } else {
            hideAutoSuggestions();
        }
    });

    // Hide suggestions when clicking outside
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.search-container')) {
            hideAutoSuggestions();
        }
    });

    // Smooth scrolling for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });

    // Add animation on scroll
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver(function(entries) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('fade-in');
            }
        });
    }, observerOptions);

    // Observe all elements with animation classes
    document.querySelectorAll('.fade-in, .slide-in').forEach(el => {
        observer.observe(el);
    });
});

// Add loading animation
window.addEventListener('load', function() {
    document.body.style.opacity = '1';
});

// Add initial opacity for smooth loading
document.body.style.opacity = '0';
document.body.style.transition = 'opacity 0.5s ease-in';
