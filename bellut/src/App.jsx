import React, { useState, useEffect } from 'react';
import api from './api';
import './App.css';
import blikLogo from '../src/assets/blikk.png';
import bankLogo from '../src/assets/logo.png'

//BELLUT v. 1.2
export default function App() {
    const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem('token'));
    const [activeTab, setActiveTab] = useState('home');

    const handleLogout = () => {
        console.log("Wylogowywanie");
        localStorage.clear();
        setIsLoggedIn(false);
    };

    return (
        <div className="rev-desktop-app">
            {isLoggedIn ? (
                <MainLayout 
                    activeTab={activeTab} 
                    setActiveTab={setActiveTab} 
                    onLogout={handleLogout} 
                />
            ) : (
                <AuthScreen onLogin={() => setIsLoggedIn(true)} />
            )}
        </div>
    );
}

function MainLayout({ activeTab, setActiveTab, onLogout }) {
    const [userData, setUserData] = useState(null);
    const [history, setHistory] = useState([]);
    const [allUsers, setAllUsers] = useState([]);
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [adminError, setAdminError] = useState(null);

    // kod i czas w bliu
    const [blikData, setBlikData] = useState({ code: '------', secondsLeft: 0 });

    // tworzenie kodu
    const getNewBlik = async () => {
        try {
            const response = await api.get('/api/generate-blik');
            setBlikData({ 
                code: response.data.code.toString(), 
                secondsLeft: 120 
            });
        } catch (e) {
            console.error("Błąd pobierania kodu blik", e);
            alert("Nie udało się połączyć z serwerem BLIKA.");
        }
    };

    // zbijanie sekund

    useEffect(() => {
        let timer;
        if (blikData.secondsLeft > 0) {
            timer = setInterval(() => {
                setBlikData(prev => ({ ...prev, secondsLeft: prev.secondsLeft - 1 }));
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [blikData.secondsLeft]);


    // sciaganie danych o pieniadzach
    const fetchData = async () => {
        try {
            // moje dane
            const u = await api.get('/me');
            setUserData(u.data);

            // historia przelewow
            try {
                const h = await api.get('/historia');
                setHistory(Array.isArray(h.data) ? h.data : []);
            } catch (e) {
                setHistory([]);
            }

            // panel admina uzytkownikow
            if (u.data.login === 'admin' || u.data.id === 1) {
                try {
                    const res = await api.get('/uzytkownicy');
                    if (res.data && Array.isArray(res.data)) {
                        setAllUsers(res.data);
                        setAdminError(null);
                    }
                } catch (e) {
                    setAdminError("Błąd serwera");
                    setAllUsers([]);
                }
            }
        } catch (e) {
            console.error("Błąd systemu", e);
            // jak token wygasnie to zalogowanie ponowne
            if (e.response?.status === 401) onLogout();
        } finally {
            setIsLoading(false);
        }
    };

    // odswiezanie danych przy zmianie zakladki i co 30 sekund
    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 30000);
        return () => clearInterval(interval);
    }, [activeTab]);

    // doladowanie konta komus z poziomu admina
    const handleAdminDeposit = async (targetUser) => {
        const amountStr = prompt(`Doładowywanie ${targetUser.imie} ${targetUser.nazwisko}\nKwota PLN:`);
        const amount = parseFloat(amountStr);
        if (amount && !isNaN(amount) && amount > 0) {
            try {
                await api.post('/przelew', {
                    numerKontaOdbiorcy: targetUser.numerKonta,
                    kwota: amount,
                    tytul: "DOŁADOWANIE SYSTEMOWE BELLUT"
                });
                alert("Środki zostały zaksięgowane");
                fetchData();
            } catch (e) {
                alert(`Błąd ${e.response?.data?.error || "Serwer odrzucił transakcję"}`);
            }
        }
    };

    // wywalanie usera z bazy danych
    const handleAdminDelete = async (user) => {
        if (window.confirm(`UWAGA: Czy na pewno usunąć użytkownika ${user.imie}?`)) {
            try {
                await api.delete(`/uzytkownicy/${user.id}`);
                alert("Konto usunięte.");
                fetchData();
            } catch (e) {
                alert("Błąd, serwer nie pozwala na usuwanie (coś z api sie staneło).");
            }
        }
    };

    // ekran ladowania i przycisk jak dane nie przechodza
    if (isLoading || !userData) {
        return (
            <div className="rev-loader-screen">
                <div className="loader-spinner"></div>
                <p>Weryfikacja</p>
                <button onClick={onLogout} className='rev-cancel-button'>
                    Anuluj ładowanie
                </button>
            </div>
        );
    }

    return (
        <div className="rev-admin-layout animate-fade">
            {/* boczny pasek z nawigacja */}
            <aside className="rev-sidebar">
                <div className="rev-brand">Bellut.</div>
                <nav className="rev-nav-list">
                    <button className={`rev-nav-btn ${activeTab === 'home' ? 'active' : ''}`} onClick={() => setActiveTab('home')}>
                        <span className="icon">🏛️</span> Twój Portfel
                    </button>
                    <button className={`rev-nav-btn ${activeTab === 'blik' ? 'active' : ''}`} onClick={() => setActiveTab('blik')}>
                        <span className='icon'>💶</span>BLIK
                    </button>
                    <button className={`rev-nav-btn ${activeTab === 'cards' ? 'active' : ''}`} onClick={() => setActiveTab('cards')}>
                        <span className="icon">💳</span> Twoje Karty
                    </button>
                    {(userData.login === 'admin' || userData.id === 1) && (
                        <button className={`rev-nav-btn ${activeTab === 'admin' ? 'active' : ''}`} onClick={() => setActiveTab('admin')}>
                            <span className="icon">🛡️</span> Zarządzanie
                        </button>
                    )}
                </nav>
                {/* info o zalogowanym na dole */}
                <div className="rev-sidebar-footer">
                    <div className="user-context">
                        <p>{userData.imie} {userData.nazwisko}</p>
                        <span className={userData.login === 'admin' ? 'role-admin' : 'role-user'}>
                            {userData.login === 'admin' ? 'DYREKTOR BANKU' : 'KLIENT PLATINUM'}
                        </span>
                    </div>
                    <button className="rev-logout-btn" onClick={onLogout}>Zakończ sesję</button>
                </div>
            </aside>

            {/* glowna czesc wyswietlania */}
            <main className="rev-viewport">
                <header className="rev-topbar">
                    <img src={bankLogo} alt='Logo banku' className='rev-bank-logo'></img>
                    <div className="rev-search-bar"> Szukaj operacji...</div>
                    <div className="rev-profile-pill">
                        <div className="rev-small-avatar">{userData.imie[0]}</div>
                        <span>Witaj, {userData.imie}</span>
                    </div>
                </header>

                <div className="rev-scroll-content">
                    {/* saldo i portfel */}
                    {activeTab === 'home' && (
                        <div className="rev-grid-container">
                            <div className="rev-col-left">
                                <section className="rev-hero-section">
                                    <span className="rev-section-label">Aktualne saldo</span>
                                    <h1 className="rev-main-balance">
                                        {(userData.saldo || 0).toLocaleString('pl-PL', { minimumFractionDigits: 2 })}
                                        <span>PLN</span>
                                    </h1>
                                    <div className="rev-account-pill" onClick={() => {
                                        navigator.clipboard.writeText(userData.numerKonta);
                                        alert("Skopiowano numer konta");
                                    }}>
                                        PL {userData.numerKonta?.match(/.{1,4}/g)?.join(' ') || 'BŁĄD KONTA'} 📋
                                    </div>
                                </section>

                                <div className="rev-action-bar">
                                    <button className="rev-btn-action primary" onClick={() => {
                                        if(userData.login === 'admin') handleAdminDeposit(userData);
                                        else alert("Doładowania są realizowane przez panel administracyjny.");
                                    }}>＋ Dodaj pieniądze</button>
                                    <button className="rev-btn-action" onClick={() => setIsTransferModalOpen(true)}>⇄ Wyślij przelew</button>
                                </div>

                                {/* historia */}
                                <section className="rev-transactions-list">
                                    <h3>Ostatnie zdarzenia</h3>
                                    <div className="rev-tx-table">
                                        {history.length === 0 ? (
                                            <div className="empty-msg">Brak historii transakcji dla tego rachunku.</div>
                                        ) : (
                                            [...history].reverse().slice(0, 10).map(t => (
                                                <div key={t.id} className="rev-tx-row animate-fade">
                                                    <div className="rev-tx-avatar">{t.tytul ? t.tytul[0] : 'B'}</div>
                                                    <div className="rev-tx-name-col">
                                                        <span className="name">{t.tytul}</span>
                                                        <span className="sub">{new Date(t.data).toLocaleDateString()} Zakończona</span>
                                                    </div>
                                                    <div className={`rev-tx-amt-col ${t.nadawcaId === userData.id ? '' : 'pos'}`}>
                                                        {t.nadawcaId === userData.id ? '-' : '+'}{(t.kwota || 0).toFixed(2)} zł
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </section>
                            </div>

                            {/* karta na ekranie glownym */}
                            <div className="rev-col-right">
                                <div className="rev-mac-virtual-card">
                                    <div className="card-top">Bellut. <span>VISA WORLD</span></div>
                                    <div className="card-number">•••• •••• •••• {userData.numerKonta?.slice(-4)}</div>
                                    <div className="card-bottom">
                                        <div className="card-holder">
                                            <small>WŁAŚCICIEL</small>
                                            <p>{userData.imie?.toUpperCase()} {userData.nazwisko?.toUpperCase()}</p>
                                        </div>
                                        <div className="card-expiry"><small>WAŻNA DO</small><p>01/29</p></div>
                                    </div>
                                </div>
                                <div className="premium-badge-box">
                                    <h4>Twoje korzyści Premium</h4>
                                    <ul>
                                        <li>Darmowe wypłaty ze wszystkich bankomatów</li>
                                        <li>Osobisty doradca bankowy 24/7</li>
                                        <li>Brak prowizji za przewalutowania</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* panel zarzadzania dla admina */}
                    {activeTab === 'admin' && (
                        <div className="rev-admin-view animate-fade">
                            <div className="admin-header">
                                <div>
                                    <h2>🛡️ Zarządzanie Bazą Klientów Bellut</h2>
                                    <p>Modyfikuj salda i zarządzaj dostępem użytkowników.</p>
                                </div>
                                <div className="admin-stats">Liczba rekordów: <strong>{allUsers.length}</strong></div>
                            </div>
                            {adminError && <div className="admin-error-pill">{adminError}</div>}
                            <div className="admin-user-grid">
                                {allUsers.filter(u => u.login !== 'admin').map(u => (
                                    <div key={u.id} className="admin-user-card">
                                        <div className="u-info">
                                            <div className="u-avatar-circle">{u.imie ? u.imie[0] : 'U'}</div>
                                            <div className="u-details">
                                                <strong>{u.imie} {u.nazwisko}</strong>
                                                <small>ID: {u.id} | {u.numerKonta}</small>
                                                <span className="u-saldo">{(u.saldo || 0).toFixed(2)} PLN</span>
                                            </div>
                                        </div>
                                        <div className="admin-actions">
                                            <button className="btn-dep" onClick={() => handleAdminDeposit(u)}>💸 Doładuj</button>
                                            <button className="btn-del" onClick={() => handleAdminDelete(u)}>Usuń</button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* karty */}
                    {activeTab === 'cards' && (
                    <div className='rev-card-sign-tab'><strong>TWOJE KARTY</strong>
                        <div className="rev-mac-virtual-card-tab">
                            <div className="card-top-tab">Bellut. <span>VISA WORLD</span></div>
                            <div className="card-number-tab">•••• •••• •••• {userData.numerKonta?.slice(-4)}</div>
                            <div className="card-bottom-tab">
                                <div className="card-holder-tab">
                                    <small>WŁAŚCICIEL</small>
                                    <p>{userData.imie?.toUpperCase()} {userData.nazwisko?.toUpperCase()}</p>
                                </div>
                                <div className="card-expiry-tab"><small>WAŻNA DO</small><p>01/29</p></div>
                            </div>
                        </div>
                    </div>
                    )}

                    {/* blik */}
                    {activeTab === 'blik' && (
                        <div className="rev-blik-code-container">
                            <div className="rev-blik-sign"><strong>BLIK</strong> </div>
                            <img src={blikLogo} alt="Logo Blika" className="rev-blik-logo-tab"/>
                            
                            <div className="rev-blik-code-display">
                                {/* dzielenie kodu na dwie czesci po 3 cyfry */}
                                {blikData.code !== '------' ? blikData.code.replace(/(\d{3})(\d{3})/, '$1 $2') : '------'}
                            </div>

                            <div className="rev-blik-timer">
                                {blikData.secondsLeft > 0 ? `Kod wygaśnie za: ${blikData.secondsLeft}s` : "Kod wygasł. Wygeneruj nowy."}
                            </div>

                            <button className="rev-btn-action" onClick={getNewBlik}>
                                Generuj nowy kod
                            </button>
                        </div>
                    )}
                </div>
            </main>

            {/* okno przelewu */}
            {isTransferModalOpen && <TransferModal onClose={() => setIsTransferModalOpen(false)} refreshData={fetchData} />}
        </div>
    );
}

// przelewy
function TransferModal({ onClose, refreshData }) {
    const [form, setForm] = useState({ nr: '', kwota: '', tytul: '' });
    const handleSend = async (e) => {
        e.preventDefault();
        try {
            await api.post('/przelew', {
                numerKontaOdbiorcy: form.nr,
                kwota: parseFloat(form.kwota),
                tytul: form.tytul
            });
            alert("Przelew przekazany do rozliczenia!");
            refreshData();
            onClose();
        } catch (err) {
            alert(err.response?.data?.error || "Odmowa, błędny rachunek lub brak środków.");
        }
    };

    return (
        <div className="rev-modal-overlay" onClick={onClose}>
            <div className="rev-modal-window" onClick={e => e.stopPropagation()}>
                <h2>Zlecenie Przelewu</h2>
                <form onSubmit={handleSend}>
                    <div className="rev-input-group">
                        <label>NUMER RACHUNKU DOCELOWEGO</label>
                        <input placeholder="PL..." onChange={e => setForm({...form, nr: e.target.value})} required />
                    </div>
                    <div className="rev-input-group">
                        <label>WARTOŚĆ (PLN)</label>
                        <input type="number" step="0.01" placeholder="0.00" onChange={e => setForm({...form, kwota: e.target.value})} required />
                    </div>
                    <div className="rev-input-group">
                        <label>TYTUŁ OPERACJI</label>
                        <input placeholder="Np. Faktura / Prezent" onChange={e => setForm({...form, tytul: e.target.value})} required />
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="btn-cancel" onClick={onClose}>Wróć</button>
                        <button type="submit" className="btn-confirm">Zatwierdź przelew</button>
                    </div>
                </form>
            </div>
        </div>
    );
}

// logowanie/rejestracja
function AuthScreen({ onLogin }) {
    const [isRegister, setIsRegister] = useState(false);
    const [form, setForm] = useState({ login: '', password: '', imie: '', nazwisko: '' });

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (isRegister) {
                await api.post('/rejestracja', form);
                alert("Konto Premium Bellut zostało utworzone!");
                setIsRegister(false);
            } else {
                const res = await api.post('/logowanie', { 
                    login: form.login, 
                    password: form.password 
                });
                // zapisanie tokena zeby nie logowac sie co chwile
                localStorage.setItem('token', res.data.token);
                onLogin();
            }
        } catch (err) {
            alert("Błąd: Sprawdź dane lub skontaktuj się z bankiem.");
        }
    };

    return (
        <div className="rev-auth-container">
            <div className="rev-auth-visual">
                <div className="rev-auth-brand">Bellut.</div>
                <p className="visual-text">Twoje centrum finansowe najwyższej klasy. Bezpieczeństwo, któremu możesz zaufać.</p>
                <div className="visual-footer">© 2026 Bellut Private Banking. Wszystkie prawa zastrzeżone.</div>
            </div>
            <div className="rev-auth-form-side">
                <div className="auth-form-wrapper animate-fade">
                    <h2 className="auth-title">{isRegister ? 'Otwórz rachunek' : 'Logowanie Premium'}</h2>
                    <form onSubmit={handleSubmit} className="auth-main-form">
                        {isRegister && (
                            <div className="form-row">
                                <input placeholder="Imię" onChange={e => setForm({...form, imie: e.target.value})} required />
                                <input placeholder="Nazwisko" onChange={e => setForm({...form, nazwisko: e.target.value})} required />
                            </div>
                        )}
                        <input placeholder="Login" onChange={e => setForm({...form, login: e.target.value})} required />
                        <input type="password" placeholder="Hasło" onChange={e => setForm({...form, password: e.target.value})} required />
                        <button type="submit" className="auth-submit-btn">
                            {isRegister ? 'Dołącz do elity' : 'Wejdź bezpiecznie'}
                        </button>
                    </form>
                    <button className="toggle-auth" onClick={() => setIsRegister(!isRegister)}>
                        {isRegister ? 'Masz już rachunek?' : 'Otwórz swój pierwszy rachunek'}
                    </button>
                </div>
            </div>
        </div>
    );
}