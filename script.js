// ===== ESTADO GLOBAL =====
let currentUser = null;
let tickets = [];
let editingTicketId = null;
let respondingTicketId = null;

// ===== LOGIN SECRETO =====
const SECRET_ADMIN_USERNAME = 'admin';
const SECRET_ADMIN_PASSWORD = 'admin';

// ===== INICIALIZAÇÃO =====
document.addEventListener('DOMContentLoaded', () => {
    loadTickets();
    checkAuth();
    setupEventListeners();
});

// ===== AUTENTICAÇÃO =====
function checkAuth() {
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        // Garantir que a propriedade isAdmin está definida (para usuários antigos)
        if (currentUser.isAdmin === undefined) {
            currentUser.isAdmin = currentUser.username.toLowerCase() === SECRET_ADMIN_USERNAME.toLowerCase();
        }
        showMainScreen();
    } else {
        showLoginScreen();
    }
}

function showLoginScreen() {
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('mainScreen').classList.add('hidden');
}

function showMainScreen() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('mainScreen').classList.remove('hidden');
    updateUserInfo();
    updateNewTicketButton();
    renderTickets();
    updateStats();
}

// ===== EVENT LISTENERS =====
function setupEventListeners() {
    // Login
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);

    // Tickets
    document.getElementById('newTicketBtn').addEventListener('click', () => openTicketModal());
    document.getElementById('ticketForm').addEventListener('submit', handleTicketSubmit);
    document.getElementById('responseForm').addEventListener('submit', handleResponseSubmit);

    // Modals
    document.getElementById('closeModal').addEventListener('click', closeTicketModal);
    document.getElementById('closeResponseModal').addEventListener('click', closeResponseModal);
    document.getElementById('cancelBtn').addEventListener('click', closeTicketModal);
    document.getElementById('cancelResponseBtn').addEventListener('click', closeResponseModal);

    // Filtros
    document.getElementById('searchInput').addEventListener('input', filterTickets);
    document.getElementById('statusFilter').addEventListener('change', filterTickets);
    document.getElementById('categoryFilter').addEventListener('change', filterTickets);

    // Export
    document.getElementById('exportBtn').addEventListener('click', exportToJSON);

    // Fechar modal ao clicar no overlay
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                closeTicketModal();
                closeResponseModal();
            }
        });
    });
}

// ===== LOGIN =====
function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    if (username && password) {
        const isAdmin = username.toLowerCase() === SECRET_ADMIN_USERNAME.toLowerCase() && 
                       password === SECRET_ADMIN_PASSWORD;
        
        currentUser = {
            username: username,
            isAdmin: isAdmin,
            loginTime: new Date().toISOString()
        };
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        showMainScreen();
        document.getElementById('loginForm').reset();
    }
}

function isAdmin() {
    return currentUser && currentUser.isAdmin === true;
}

function handleLogout() {
    if (confirm('Deseja realmente sair?')) {
        localStorage.removeItem('currentUser');
        currentUser = null;
        showLoginScreen();
    }
}

function updateUserInfo() {
    if (currentUser) {
        const adminBadge = isAdmin() ? ' 👑' : '';
        document.getElementById('userInfo').textContent = `👤 ${currentUser.username}${adminBadge}`;
    }
}

function updateNewTicketButton() {
    const newTicketBtn = document.getElementById('newTicketBtn');
    const actionsBar = document.querySelector('.actions-bar');
    
    if (isAdmin()) {
        // Admin não vê o botão de nova reclamação
        if (newTicketBtn) {
            newTicketBtn.style.display = 'none';
        }
        // Se não houver outros botões, esconder a barra inteira
        if (actionsBar && actionsBar.children.length === 1) {
            actionsBar.style.display = 'none';
        }
    } else {
        // Usuário comum vê o botão
        if (newTicketBtn) {
            newTicketBtn.style.display = 'inline-flex';
        }
        if (actionsBar) {
            actionsBar.style.display = 'flex';
        }
    }
}

// ===== TICKETS =====
function loadTickets() {
    const saved = localStorage.getItem('tickets');
    if (saved) {
        tickets = JSON.parse(saved);
    } else {
        tickets = [];
    }
}

function saveTickets() {
    localStorage.setItem('tickets', JSON.stringify(tickets));
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function openTicketModal(ticketId = null) {
    editingTicketId = ticketId;
    const modal = document.getElementById('ticketModal');
    const form = document.getElementById('ticketForm');
    const title = document.getElementById('modalTitle');

    if (ticketId) {
        const ticket = tickets.find(t => t.id === ticketId);
        if (ticket) {
            title.textContent = 'Editar Reclamação';
            document.getElementById('ticketTitle').value = ticket.title;
            document.getElementById('ticketCategory').value = ticket.category;
            document.getElementById('ticketMessage').value = ticket.message;
        }
    } else {
        title.textContent = 'Nova Reclamação';
        form.reset();
    }

    modal.classList.remove('hidden');
}

function closeTicketModal() {
    document.getElementById('ticketModal').classList.add('hidden');
    document.getElementById('ticketForm').reset();
    editingTicketId = null;
}

function handleTicketSubmit(e) {
    e.preventDefault();
    const title = document.getElementById('ticketTitle').value.trim();
    const category = document.getElementById('ticketCategory').value;
    const message = document.getElementById('ticketMessage').value.trim();

    if (title && category && message) {
        if (editingTicketId) {
            // Editar ticket existente
            const ticket = tickets.find(t => t.id === editingTicketId);
            if (ticket) {
                ticket.title = title;
                ticket.category = category;
                ticket.message = message;
                ticket.updatedAt = new Date().toISOString();
            }
        } else {
            // Criar novo ticket
            const newTicket = {
                id: generateId(),
                title: title,
                category: category,
                message: message,
                status: 'aberto',
                response: null,
                createdBy: currentUser ? currentUser.username : 'Anônimo',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
            tickets.push(newTicket);
        }

        saveTickets();
        renderTickets();
        updateStats();
        closeTicketModal();
    }
}

function openResponseModal(ticketId) {
    // Verificar se é admin antes de abrir o modal
    if (!isAdmin()) {
        alert('Apenas administradores podem responder reclamações.');
        return;
    }
    
    respondingTicketId = ticketId;
    const ticket = tickets.find(t => t.id === ticketId);
    if (ticket) {
        document.getElementById('responseText').value = ticket.response || '';
        document.getElementById('responseModal').classList.remove('hidden');
    }
}

function closeResponseModal() {
    document.getElementById('responseModal').classList.add('hidden');
    document.getElementById('responseForm').reset();
    respondingTicketId = null;
}

function handleResponseSubmit(e) {
    e.preventDefault();
    
    // Verificar se é admin antes de permitir responder
    if (!isAdmin()) {
        alert('Apenas administradores podem responder reclamações.');
        closeResponseModal();
        return;
    }
    
    const responseText = document.getElementById('responseText').value.trim();

    if (responseText && respondingTicketId) {
        const ticket = tickets.find(t => t.id === respondingTicketId);
        if (ticket) {
            ticket.response = responseText;
            ticket.status = ticket.status === 'aberto' ? 'respondido' : ticket.status;
            ticket.updatedAt = new Date().toISOString();
            saveTickets();
            renderTickets();
            updateStats();
            closeResponseModal();
        }
    }
}

function deleteTicket(ticketId) {
    const ticket = tickets.find(t => t.id === ticketId);
    if (!ticket) return;
    
    // Verificar permissão: admin pode excluir qualquer ticket, usuário só pode excluir os próprios não respondidos
    const isOwner = currentUser && ticket.createdBy && ticket.createdBy === currentUser.username;
    const canDelete = isAdmin() || (isOwner && !ticket.response);
    
    if (!canDelete) {
        if (ticket.response) {
            alert('Apenas administradores podem excluir reclamações que já foram respondidas.');
        } else {
            alert('Você só pode excluir suas próprias reclamações.');
        }
        return;
    }
    
    if (confirm('Deseja realmente excluir esta reclamação?')) {
        tickets = tickets.filter(t => t.id !== ticketId);
        saveTickets();
        renderTickets();
        updateStats();
    }
}

function changeStatus(ticketId, newStatus) {
    // Verificar se é admin antes de permitir alterar status
    if (!isAdmin()) {
        return;
    }
    
    const ticket = tickets.find(t => t.id === ticketId);
    if (ticket) {
        ticket.status = newStatus;
        ticket.updatedAt = new Date().toISOString();
        saveTickets();
        renderTickets();
        updateStats();
    }
}

// ===== RENDERIZAÇÃO =====
function renderTickets() {
    const container = document.getElementById('ticketsContainer');
    const emptyState = document.getElementById('emptyState');
    
    const filtered = getFilteredTickets();

    if (filtered.length === 0) {
        container.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');
    container.innerHTML = filtered.map(ticket => createTicketHTML(ticket)).join('');
    
    // Adicionar event listeners aos botões
    filtered.forEach(ticket => {
        if (document.getElementById(`edit-${ticket.id}`)) {
            document.getElementById(`edit-${ticket.id}`).addEventListener('click', () => openTicketModal(ticket.id));
        }
        if (document.getElementById(`delete-${ticket.id}`)) {
            document.getElementById(`delete-${ticket.id}`).addEventListener('click', () => deleteTicket(ticket.id));
        }
        // Só adicionar listener de resposta se for admin
        if (isAdmin() && document.getElementById(`respond-${ticket.id}`)) {
            document.getElementById(`respond-${ticket.id}`).addEventListener('click', () => openResponseModal(ticket.id));
        }
        // Só adicionar listener de status se for admin
        if (isAdmin() && document.getElementById(`status-${ticket.id}`)) {
            document.getElementById(`status-${ticket.id}`).addEventListener('change', (e) => changeStatus(ticket.id, e.target.value));
        }
    });
}

function createTicketHTML(ticket) {
    const categoryLabels = {
        tecnico: 'Técnico',
        financeiro: 'Financeiro',
        atendimento: 'Atendimento',
        outros: 'Outros'
    };

    const statusLabels = {
        aberto: 'Aberto',
        respondido: 'Respondido',
        fechado: 'Fechado'
    };

    const date = new Date(ticket.createdAt).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });

    return `
        <div class="ticket-card">
            <div class="ticket-header">
                <h3 class="ticket-title">${escapeHtml(ticket.title)}</h3>
                <div class="ticket-meta">
                    <span class="chip status ${ticket.status}">${statusLabels[ticket.status]}</span>
                    <span class="chip category">${categoryLabels[ticket.category]}</span>
                </div>
            </div>
            <div class="ticket-body">
                <p class="ticket-message">${escapeHtml(ticket.message)}</p>
                ${ticket.response ? `
                    <div class="ticket-response">
                        <div class="ticket-response-label">Resposta do Admin</div>
                        <div class="ticket-response-text">${escapeHtml(ticket.response)}</div>
                    </div>
                ` : ''}
            </div>
            <div class="ticket-actions">
                ${isAdmin() ? `
                    <button class="btn-small primary" id="respond-${ticket.id}">
                        ${ticket.response ? '✏️ Editar Resposta' : '💬 Responder'}
                    </button>
                    <select class="btn-small" id="status-${ticket.id}" style="padding: 8px 12px; cursor: pointer;">
                        <option value="aberto" ${ticket.status === 'aberto' ? 'selected' : ''}>Aberto</option>
                        <option value="respondido" ${ticket.status === 'respondido' ? 'selected' : ''}>Respondido</option>
                        <option value="fechado" ${ticket.status === 'fechado' ? 'selected' : ''}>Fechado</option>
                    </select>
                ` : ''}
                <button class="btn-small" id="edit-${ticket.id}">✏️ Editar</button>
                ${(isAdmin() || (currentUser && ticket.createdBy && ticket.createdBy === currentUser.username && !ticket.response)) ? `
                    <button class="btn-small" id="delete-${ticket.id}">🗑️ Excluir</button>
                ` : ''}
            </div>
            <div style="margin-top: 12px; font-size: 12px; color: var(--text-secondary);">
                Criado em: ${date}
            </div>
        </div>
    `;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===== FILTROS =====
function getFilteredTickets() {
    const searchText = document.getElementById('searchInput').value.toLowerCase();
    const statusFilter = document.getElementById('statusFilter').value;
    const categoryFilter = document.getElementById('categoryFilter').value;

    return tickets.filter(ticket => {
        const matchesSearch = !searchText || 
            ticket.title.toLowerCase().includes(searchText) ||
            ticket.message.toLowerCase().includes(searchText) ||
            (ticket.response && ticket.response.toLowerCase().includes(searchText));
        
        const matchesStatus = !statusFilter || ticket.status === statusFilter;
        const matchesCategory = !categoryFilter || ticket.category === categoryFilter;

        return matchesSearch && matchesStatus && matchesCategory;
    });
}

function filterTickets() {
    renderTickets();
}

// ===== ESTATÍSTICAS =====
function updateStats() {
    const open = tickets.filter(t => t.status === 'aberto').length;
    const answered = tickets.filter(t => t.status === 'respondido').length;
    const closed = tickets.filter(t => t.status === 'fechado').length;

    document.getElementById('countOpen').textContent = open;
    document.getElementById('countAnswered').textContent = answered;
    document.getElementById('countClosed').textContent = closed;
}

// ===== EXPORTAÇÃO =====
function exportToJSON() {
    const data = {
        exportDate: new Date().toISOString(),
        totalTickets: tickets.length,
        tickets: tickets
    };

    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reclamacoes_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

