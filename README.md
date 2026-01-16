# Pi Network Token Creator

Un instrument complet pentru crearea de token-uri pe rețeaua Pi Network.

## 📋 Cerințe

- **Node.js** (versiunea 14 sau mai nouă)
- **2 portofele Pi Testnet** activate
- **Cheile private** ale ambelor portofele (accesibile din Pi Wallet settings)
- **Domeniu web** cu HTTPS pentru a găzdui fișierul pi.toml

## 🚀 Instalare și Configurare

### 1. Clonează sau descarcă acest proiect

### 2. Instalează dependențele
```bash
npm install
```

### 3. Configurează variabilele de mediu
```bash
cp .env.example .env
```

Editează fișierul `.env` și adaugă:
- `ISSUER_SECRET_KEY` - Cheia privată a portofelului emitent
- `DISTRIBUTOR_SECRET_KEY` - Cheia privată a portofelului distribuitor
- `TOKEN_CODE` - Codul tokenului (max 12 caractere, alfanumeric)
- `TOKEN_NAME` - Numele tokenului
- `TOKEN_DESCRIPTION` - Descrierea tokenului
- `TOKEN_AMOUNT` - Cantitatea de token-uri de creat (opțional, default: 1000000)
- `HOME_DOMAIN` - Domeniul tău (ex: yourdomain.com)

## 🏗️ Procesul de Creare

### Pasul 1: Pregătirea Portofelelor
1. Deschide Pi Wallet
2. Creează 2 portofele noi pe testnet
3. Activează ambele portofele pe Pi Testnet
4. Copiază cheile private din setările fiecărui portofel

### Pasul 2: Rulează Scriptul de Creare
```bash
npm start
```

Scriptul va:
1. ✅ Valida configurația
2. ✅ Crea trustline pentru distribuitor
3. ✅ Mint token-uri către distribuitor
4. ✅ Seta home domain (dacă e configurat)
5. ✅ Afișa soldurile finale

### Pasul 3: Configurare Web

#### 1. Editează fișierul `pi.toml`
Modifică valorile din `pi.toml` cu informațiile reale ale tokenului tău:
- `code` - Codul tokenului (trebuie să corespundă cu cel din .env)
- `issuer` - Cheia publică a emitentului
- `name` - Numele emitentului
- `desc` - Descrierea tokenului
- `image` - URL către imaginea tokenului (HTTPS)

#### 2. Găzduiește fișierul pi.toml
Plasează fișierul `pi.toml` la:
```
https://yourdomain.com/.well-known/pi.toml
```

Asigură-te că:
- Fișierul e accesibil public
- Serverul returnează `content-type: text/plain`
- URL-ul folosește HTTPS

#### 3. Pregătește imaginea tokenului
- Format: PNG sau JPG
- Dimensiune recomandată: 256x256 pixeli
- Accesibil via HTTPS

## 🔍 Verificare

Poți verifica starea tokenului:
```bash
# Verifică tokenul
curl "https://api.testnet.minepi.com/assets?asset_code=YOUR_TOKEN_CODE&asset_issuer=YOUR_ISSUER_PUBLIC_KEY"

# Verifică contul emitent
curl "https://api.testnet.minepi.com/accounts/YOUR_ISSUER_PUBLIC_KEY"
```

## ⚠️ Note Importante

1. **Securitate**: Nu împărți niciodată cheile private!
2. **Testnet**: Acest proiect funcționează doar pe Pi Testnet
3. **Validare**: Pi Server scanează periodic token-urile. Dacă validarea eșuează, token-ul poate fi delistat
4. **Caching**: Asigură-te că fișierele `pi.toml` și imaginea sunt corect cache-uite
5. **Token Code**: Maxim 12 caractere, case-sensitive, alfanumeric

## 🛠️ Depanare

### Erori comune:
- **"Missing required environment variables"** - Completează fișierul .env
- **"Token code must be 12 characters or less"** - Redu codul tokenului
- **"Transaction failed"** - Verifică dacă ai suficient PI pentru fee-uri
- **"Trustline failed"** - Asigură-te că distribuitorul nu are deja trustline pentru același token

### Verificări:
1. Portofelele sunt active pe testnet
2. Cheile private sunt corecte
3. Ai suficient PI pentru transaction fees
4. Domeniul e configurat corect cu HTTPS

## 📚 Resurse Utile

- [Pi Network Token Documentation](https://github.com/pi-apps/pi-platform-docs/blob/master/tokens.md)
- [Stellar SDK Documentation](https://stellar.github.io/js-stellar-sdk/)
- [Pi Network Developer Portal](https://developers.minepi.com/)

## 📞 Suport

Pentru întrebări sau probleme, consultă documentația oficială Pi Network sau comunitatea de dezvoltatori.
