const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = 5001;
const SECRET_KEY = 'bellut_ultra_secret_key';

app.use(cors());
app.use(bodyParser.json());


//baza danych
let uzytkownicy = [
    { 
        id: 1, 
        login: 'admin', 
        password: '123', 
        imie: 'Właściciel', 
        nazwisko: 'Banku', 
        saldo: 9989999.00, 
        numerKonta: '001' 
    }
];

let historiaTransakcji = [
    { id: 101, nadawcaId: 2, odbiorcaId: 1, kwota: 10000, tytul: 'test', data: new Date().toISOString() }
];

// autoryzacja
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ error: 'Brak tokena' });

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) return res.status(403).json({ error: 'Token nieprawidłowy' });
        req.user = user;
        next();
    });
};

// logowanie
app.post('/logowanie', (req, res) => {
    const { login, password } = req.body;
    const user = uzytkownicy.find(u => u.login === login && u.password === password);

    if (user) {
        const token = jwt.sign({ id: user.id, login: user.login }, SECRET_KEY, { expiresIn: '2h' });
        res.json({ token });
    } else {
        res.status(401).json({ error: 'Błędny login lub hasło' });
    }
});

// rejestracja
app.post('/rejestracja', (req, res) => {
    const { login, password, imie, nazwisko } = req.body;
    const nowyUzytkownik = {
        id: Date.now(),
        login,
        password,
        imie,
        nazwisko,
        saldo: 0,
        numerKonta: Math.floor(10000000 + Math.random() * 90000000).toString()
    };
    uzytkownicy.push(nowyUzytkownik);
    res.json({ message: 'Zarejestrowano' });
});

// dane profilu
app.get('/me', authenticateToken, (req, res) => {
    const user = uzytkownicy.find(u => u.id === req.user.id);
    if (!user) return res.status(404).json({ error: 'Nie znaleziono' });
    res.json(user);
});

// lista uzytkownikow dla admina
app.get('/uzytkownicy', authenticateToken, (req, res) => {
    // Prosta weryfikacja czy to admin
    const requester = uzytkownicy.find(u => u.id === req.user.id);
    if (requester.login !== 'admin') return res.status(403).json({ error: 'Brak uprawnień' });
    res.json(uzytkownicy);
});

// przelewwy i doladowania
app.post('/przelew', authenticateToken, (req, res) => {
    const { numerKontaOdbiorcy, kwota, tytul } = req.body;
    const nadawca = uzytkownicy.find(u => u.id === req.user.id);
    const odbiorca = uzytkownicy.find(u => u.numerKonta === numerKontaOdbiorcy);

    if (!odbiorca) return res.status(404).json({ error: 'Odbiorca nie istnieje' });
    
    // blokada zeby nie mogli zwykli uzytkownicy
    if (nadawca.saldo < kwota && nadawca.login !== 'admin') {
        return res.status(400).json({ error: 'Niewystarczające środki' });
    }

    // wykonywanie operacji
    if (nadawca.login === 'admin' && nadawca.id === odbiorca.id) {
        // doladowanie konta admina przez konto admina
        nadawca.saldo += parseFloat(kwota);
    } else {
        // przelew zwyklych uzytkownikow
        nadawca.saldo -= parseFloat(kwota);
        odbiorca.saldo += parseFloat(kwota);
    }

    historiaTransakcji.push({
        id: Date.now(),
        nadawcaId: nadawca.id,
        odbiorcaId: odbiorca.id,
        kwota,
        tytul,
        data: new Date().toISOString()
    });

    res.json({ message: 'Sukces' });
});

// historia transakcji
app.get('/historia', authenticateToken, (req, res) => {
    const mojeTaxy = historiaTransakcji.filter(t => t.nadawcaId === req.user.id || t.odbiorcaId === req.user.id);
    res.json(mojeTaxy);
});

// usuwanie uzytkownika z bazy
app.delete('/uzytkownicy/:id', authenticateToken, (req, res) => {
    const requester = uzytkownicy.find(u => u.id === req.user.id);
    if (requester.login !== 'admin') return res.status(403).json({ error: 'Tylko admin może usuwać' });

    const idDoUsuniecia = parseInt(req.params.id);
    
    // zeby admin nie mogl siebie usunac
    if (idDoUsuniecia === requester.id) {
        return res.status(400).json({ error: 'Nie możesz usunąć konta głównego admina' });
    }

    uzytkownicy = uzytkownicy.filter(u => u.id !== idDoUsuniecia);
    res.json({ message: 'Użytkownik został usunięty' });
});

// generowanie kodu blik
const generateBlik = () => Math.floor(100000 + Math.random() * 900000).toString();

app.get('/api/generate-blik', (req, res) => {
    const code = generateBlik();
    const expiresAt = Date.now() + 120000; // wazny 2 minuty

    res.json({ code, expiresAt });
});

app.listen(PORT, () => console.log(`Serwer banku Bellut działa na http://localhost:${PORT}`));